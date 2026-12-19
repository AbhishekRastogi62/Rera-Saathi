/**
 * Feature: Shared Server-Side Gemini Clients (Interactions API + Live API v1beta)
 *
 * This module owns both server-side @google/genai client singletons:
 * 1. `ai`: Standard Interactions API client for Gemini Flash reasoning, Google Search
 *    grounding, and multimodal Vision analysis of photos and PDFs.
 * 2. `liveAi`: Dedicated module-scope `v1beta` client required for Gemini Live API
 *    (`BidiGenerateContent`) real-time bidirectional voice sessions.
 *
 * Every Gemini call routes through `runLoggedInteraction()`, which sets `store: false`,
 * retries transient 429/5xx failures with exponential backoff, extracts `url_citation`
 * grounding sources, and logs full request parameters and outputs at INFO level with
 * all inline binary/base64 payloads automatically stripped.
 *
 * Use Cases:
 * 1. Search-Grounded Verification: Run `gemini-4-hydrogen` with `{ type: "google_search" }`
 *    for UP RERA project checks, plot safety checks, and typed Saathi questions.
 * 2. Multimodal Agreement Vision: Send image or PDF content blocks safely to Gemini
 *    without ever logging raw base64 bytes.
 * 3. Live Voice Bridge: Expose the dedicated `v1beta` `liveAi` client for `gemini-4-live`.
 */

import { GoogleGenAI } from '@google/genai';
import { APP_CONFIG } from '../../src/config/appConfig.ts';
import type { GroundedSource } from '../../src/types/rera.ts';
import { logFunctionCall, logGenAICall } from '../../src/utils/logger.ts';
import { resolveGroundingLinks } from './groundingLinks.ts';
import { allowGeminiCall } from './usageLimits.ts';
import { extractGroundedSources } from '../../src/utils/reportParser.ts';

let cachedAi: GoogleGenAI | null = null;
let cachedLiveAi: GoogleGenAI | null = null;

/**
 * Validates that GEMINI_API_KEY is present in process.env and returns it.
 *
 * @returns Non-empty Gemini API key from environment secrets.
 * @throws Error if GEMINI_API_KEY is missing or still a placeholder.
 */
function requireGeminiApiKey(): string {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please verify your key in Settings > Secrets.'
    );
  }
  return apiKey;
}

/**
 * True when the server should call Gemini through Vertex AI (billed to the Google Cloud
 * project, authenticated by the Cloud Run service account) instead of an API key.
 */
function isVertexEnabled(): boolean {
  return process.env.GEMINI_USE_VERTEX === 'true';
}

/**
 * Builds the client credentials: Vertex AI project and region, or the Gemini API key.
 *
 * @param location - Vertex AI region to use when Vertex AI is enabled.
 */
function getAuthOptions(location: string) {
  if (!isVertexEnabled()) return { apiKey: requireGeminiApiKey() };
  const project = process.env.GOOGLE_CLOUD_PROJECT;
  if (!project) {
    throw new Error('GOOGLE_CLOUD_PROJECT is required when GEMINI_USE_VERTEX=true.');
  }
  return { vertexai: true, project, location };
}

/**
 * Returns the Live voice model available on the active Gemini backend.
 */
export function getLiveVoiceModel(): string {
  return isVertexEnabled()
    ? APP_CONFIG.ai.models.liveVoiceVertex
    : APP_CONFIG.ai.models.liveVoice;
}

/**
 * Returns the shared module-scope GoogleGenAI client for Interactions API calls.
 *
 * @returns Configured GoogleGenAI instance.
 */
export function getGeminiClient(): GoogleGenAI {
  logFunctionCall('getGeminiClient', { cached: Boolean(cachedAi) });
  if (!cachedAi) {
    cachedAi = new GoogleGenAI({
      ...getAuthOptions(APP_CONFIG.ai.vertex.location),
      httpOptions: {
        headers: {
          'User-Agent': APP_CONFIG.ai.userAgent,
        },
      },
    });
  }
  return cachedAi;
}

/**
 * Returns the dedicated module-scope `v1beta` GoogleGenAI client required for Gemini Live API.
 *
 * @returns Configured v1beta GoogleGenAI instance for `live.connect()`.
 */
export function getGeminiLiveClient(): GoogleGenAI {
  logFunctionCall('getGeminiLiveClient', { cached: Boolean(cachedLiveAi) });
  if (!cachedLiveAi) {
    cachedLiveAi = new GoogleGenAI({
      ...getAuthOptions(APP_CONFIG.ai.vertex.liveLocation),
      ...(isVertexEnabled() ? {} : { apiVersion: APP_CONFIG.ai.live.apiVersion }),
      httpOptions: {
        headers: {
          'User-Agent': APP_CONFIG.ai.userAgent,
        },
      },
    });
  }
  return cachedLiveAi;
}

/**
 * Parameters accepted by `runLoggedInteraction()` for stateless Gemini calls.
 */
export interface LoggedInteractionParams {
  operation: string;
  model: string;
  input: string | Array<Record<string, unknown>>;
  systemInstruction?: string;
  thinkingLevel?: 'low' | 'medium' | 'high';
  useGoogleSearch?: boolean;
  jsonSchema?: Record<string, unknown>;
}

/**
 * Return structure from `runLoggedInteraction()` including grounded citation URLs.
 */
export interface LoggedInteractionResult {
  outputText: string;
  sources: GroundedSource[];
  interactionId?: string;
}

/**
 * Sleeps asynchronously between exponential backoff retries.
 *
 * @param ms - Milliseconds to pause.
 * @returns Promise resolving after the requested delay.
 */
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Checks whether an upstream Gemini error is transient and safe to retry.
 *
 * @param error - Unknown error caught during SDK execution.
 * @returns True if transient rate limit or 5xx error.
 */
function isRetryableError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /\b(429|500|502|503|504|ECONNRESET|ETIMEDOUT|UNAVAILABLE)\b/i.test(message);
}

/**
 * Converts raw Gemini SDK errors into clear, helpful messages for home buyers.
 *
 * @param error - Unknown error caught from the SDK.
 * @returns Human-friendly error string.
 */
export function formatGeminiError(error: unknown): string {
  logFunctionCall('formatGeminiError', {
    message: error instanceof Error ? error.message : String(error),
  });
  const message = error instanceof Error ? error.message : String(error);
  if (/API_KEY_INVALID|PERMISSION_DENIED|403|401/i.test(message)) {
    return 'Unable to connect to Gemini right now. Please check GEMINI_API_KEY in Settings > Secrets.';
  }
  if (/RESOURCE_EXHAUSTED|429/i.test(message)) {
    return 'Service is temporarily busy due to high demand. Please wait a moment and try again.';
  }
  // Provider errors start with an HTTP status or contain JSON; never show those to visitors.
  if (!message || /^\s*(\d{3}\b|[{[])|"error"\s*:/.test(message)) {
    return 'Something went wrong while checking with Gemini. Please try again.';
  }
  return message;
}

/**
 * Executes a stateless `ai.interactions.create()` call (`store: false`), extracts any
 * Google Search `url_citation` sources, retries transient errors, and logs full details
 * at INFO level with inline media stripped.
 *
 * @param params - Model, prompt/multimodal input, system instruction, tools, and schema options.
 * @returns Object containing `outputText` and deduplicated `sources`.
 */
export async function runLoggedInteraction(
  params: LoggedInteractionParams
): Promise<LoggedInteractionResult> {
  logFunctionCall('runLoggedInteraction', {
    operation: params.operation,
    model: params.model,
    useGoogleSearch: Boolean(params.useGoogleSearch),
    hasJsonSchema: Boolean(params.jsonSchema),
    thinkingLevel: params.thinkingLevel,
  });

  if (!allowGeminiCall()) {
    throw new Error("Today's free usage limit has been reached. Please try again tomorrow.");
  }

  const ai = getGeminiClient();
  const startedAt = Date.now();

  const requestPayload: Record<string, unknown> = {
    model: params.model,
    input: params.input,
    store: false,
  };

  if (params.systemInstruction) {
    requestPayload.system_instruction = params.systemInstruction;
  }

  if (params.thinkingLevel) {
    requestPayload.generation_config = {
      thinking_level: params.thinkingLevel,
    };
  }

  if (params.useGoogleSearch) {
    requestPayload.tools = [{ type: 'google_search' }];
  }

  if (params.jsonSchema && !params.useGoogleSearch) {
    requestPayload.response_format = {
      type: 'text',
      mime_type: 'application/json',
      schema: params.jsonSchema,
    };
  }

  let lastError: unknown = null;

  for (let attempt = 0; attempt <= APP_CONFIG.ai.maxRetries; attempt += 1) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const interaction = await ai.interactions.create(requestPayload as any);
      const { outputText, sources } = await resolveGroundingLinks(
        interaction.output_text?.trim() ?? '',
        extractGroundedSources(interaction.steps)
      );
      const durationMs = Date.now() - startedAt;

      logGenAICall({
        operation: params.operation,
        model: params.model,
        prompt: params.input,
        systemInstruction: params.systemInstruction,
        config: {
          store: false,
          tools: requestPayload.tools,
          generation_config: requestPayload.generation_config,
          response_format: requestPayload.response_format,
        },
        output: {
          id: interaction.id,
          status: interaction.status,
          sourceCount: sources.length,
          sources,
          output_text: outputText,
        },
        durationMs,
      });

      if (!outputText) {
        throw new Error('Gemini returned an empty response. Please try again.');
      }

      return {
        outputText,
        sources,
        interactionId: interaction.id,
      };
    } catch (error) {
      lastError = error;
      if (attempt < APP_CONFIG.ai.maxRetries && isRetryableError(error)) {
        const delayMs = APP_CONFIG.ai.retryBaseDelayMs * Math.pow(2, attempt);
        await sleep(delayMs);
        continue;
      }

      logGenAICall({
        operation: params.operation,
        model: params.model,
        prompt: params.input,
        systemInstruction: params.systemInstruction,
        config: {
          store: false,
          tools: requestPayload.tools,
          generation_config: requestPayload.generation_config,
          response_format: requestPayload.response_format,
        },
        error: error instanceof Error ? error.message : String(error),
        durationMs: Date.now() - startedAt,
      });

      throw new Error(formatGeminiError(error));
    }
  }

  throw new Error(formatGeminiError(lastError));
}
