/**
 * Feature: Centralized Structured Logger with Inline Data Stripping
 *
 * This module provides consistent INFO-level logging across both the Express backend
 * and the React frontend for all function calls and @google/genai interactions.
 * Before writing any log payload, all inline binary or base64 data (such as data URIs,
 * image/audio/video/document inline payloads, or oversized base64 blobs) is automatically
 * stripped and replaced with a compact size marker so logs remain readable and safe.
 *
 * Use Cases:
 * 1. Function Call Tracing: Record function name and sanitized arguments via
 *    logFunctionCall() across feature modules, parsers, validators, and handlers.
 * 2. GenAI Call Auditing: Record every @google/genai request and response via
 *    logGenAICall(), capturing model name, prompt/input, system instruction,
 *    generation config, and response outputs with inline binary data stripped.
 * 3. Safe Diagnostics: Prevent huge base64 strings or binary buffers from flooding
 *    console output while preserving full visibility into text prompts and configs.
 */

const DATA_URI_PATTERN = /^data:([a-zA-Z0-9/+.-]+);base64,([A-Za-z0-9+/=]+)$/;
const INLINE_MEDIA_TYPES = new Set(['image', 'audio', 'video', 'document']);
const MAX_INLINE_BASE64_GUESS_LEN = 256;
const BASE64_ONLY_PATTERN = /^[A-Za-z0-9+/=\r\n]+$/;

/**
 * Recursively clones a value and strips any inline base64 or binary data blobs.
 *
 * @param value - Any JavaScript value (primitive, array, plain object, or Error).
 * @param depth - Internal recursion guard to prevent circular reference hangs.
 * @returns A sanitized, JSON-safe representation with inline binary data replaced.
 */
export function stripInlineData(value: unknown, depth = 0): unknown {
  if (depth > 8) {
    return '[MAX_DEPTH_TRUNCATED]';
  }
  if (value === null || value === undefined) {
    return value;
  }
  if (typeof value === 'string') {
    const dataUriMatch = value.match(DATA_URI_PATTERN);
    if (dataUriMatch) {
      const mimeType = dataUriMatch[1];
      const payloadLength = dataUriMatch[2].length;
      return `[INLINE_DATA_STRIPPED mime=${mimeType} chars=${payloadLength}]`;
    }
    if (
      value.length >= MAX_INLINE_BASE64_GUESS_LEN &&
      !value.includes(' ') &&
      BASE64_ONLY_PATTERN.test(value)
    ) {
      return `[INLINE_BASE64_STRIPPED chars=${value.length}]`;
    }
    return value;
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return value;
  }
  if (value instanceof Error) {
    return {
      name: value.name,
      message: value.message,
    };
  }
  if (Array.isArray(value)) {
    return value.map((item) => stripInlineData(item, depth + 1));
  }
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const result: Record<string, unknown> = {};
    const isMediaBlock =
      typeof record.type === 'string' && INLINE_MEDIA_TYPES.has(record.type);

    for (const [key, entryVal] of Object.entries(record)) {
      if (
        (key === 'data' || key === 'inlineData' || key === 'inline_data') &&
        typeof entryVal === 'string'
      ) {
        const mimeLabel =
          typeof record.mime_type === 'string'
            ? record.mime_type
            : typeof record.mimeType === 'string'
              ? record.mimeType
              : isMediaBlock
                ? String(record.type)
                : 'binary';
        result[key] = `[INLINE_DATA_STRIPPED mime=${mimeLabel} chars=${entryVal.length}]`;
      } else if (
        (key === 'inlineData' || key === 'inline_data') &&
        entryVal &&
        typeof entryVal === 'object'
      ) {
        const nested = entryVal as Record<string, unknown>;
        const dataLen = typeof nested.data === 'string' ? nested.data.length : 0;
        result[key] = {
          ...stripInlineData(nested, depth + 1) as Record<string, unknown>,
          data: `[INLINE_DATA_STRIPPED chars=${dataLen}]`,
        };
      } else {
        result[key] = stripInlineData(entryVal, depth + 1);
      }
    }
    return result;
  }
  return String(value);
}

/**
 * Logs an application function call at INFO level along with its sanitized parameters.
 *
 * @param functionName - Fully qualified or readable name of the invoked function.
 * @param params - Optional map of parameter names to values passed to the function.
 */
export function logFunctionCall(
  functionName: string,
  params: Record<string, unknown> = {}
): void {
  const sanitized = stripInlineData(params);
  console.info(
    `[INFO][FN] ${functionName}`,
    JSON.stringify({
      timestamp: new Date().toISOString(),
      function: functionName,
      params: sanitized,
    })
  );
}

/**
 * Structured payload describing a single @google/genai model invocation and output.
 */
export interface GenAILogPayload {
  operation: string;
  model: string;
  prompt: unknown;
  systemInstruction?: string;
  config?: Record<string, unknown>;
  output?: unknown;
  error?: unknown;
  durationMs?: number;
}

/**
 * Logs a @google/genai interaction at INFO level with model, prompt, config, and output,
 * ensuring all inline binary/base64 payloads are stripped prior to serialization.
 *
 * @param payload - Detailed record of the GenAI request parameters and returned output.
 */
export function logGenAICall(payload: GenAILogPayload): void {
  const sanitizedPayload = stripInlineData(payload);
  console.info(
    `[INFO][GENAI] ${payload.operation} (${payload.model})`,
    JSON.stringify({
      timestamp: new Date().toISOString(),
      ...(sanitizedPayload as Record<string, unknown>),
    })
  );
}
