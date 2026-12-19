/**
 * Feature: Frontend REST API Client for RERA Saathi
 *
 * This module encapsulates all browser-to-server HTTP calls for RERA Saathi so UI
 * screens never touch raw fetch boilerplate or Gemini SDK imports directly. Every
 * call logs its invocation via logFunctionCall (with inline base64 data automatically
 * stripped) and throws clear, user-friendly Error objects when a request fails.
 *
 * Use Cases:
 * 1. Project Check: POST /api/project/check -> ProjectTrustReport
 * 2. Agreement Vision: POST /api/agreement/analyze -> AgreementAnalysisResult
 * 3. Plot Check: POST /api/plot/check -> PlotRiskReport
 * 4. Saathi Text Q&A: POST /api/saathi/chat -> Grounded reply + source citations
 */

import type { TranslationBundle } from '../i18n/translations';
import { APP_CONFIG } from '../config/appConfig';
import type {
  AgreementAnalysisResult,
  AppLanguage,
  GroundedSource,
  PlotRiskReport,
  ProjectCheckResponse,
  ProjectDisambiguationCandidate,
} from '../types/rera';
import { logFunctionCall } from '../utils/logger';

/**
 * Helper to POST JSON to a backend API route and extract structured errors cleanly.
 *
 * @param url - Relative `/api/...` route.
 * @param payload - JSON-serializable body.
 * @returns Parsed response JSON typed as T.
 */
async function postJson<T>(url: string, payload: Record<string, unknown>): Promise<T> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const data = (await response.json().catch(() => ({}))) as { error?: string } & T;
  if (!response.ok) {
    throw new Error(
      data?.error || `Request failed (HTTP ${response.status}). Please try again.`
    );
  }
  return data;
}

/**
 * Requests an all-India Google-Search-grounded RERA project check from the backend.
 * Returns either a multi-city disambiguation list or the full ProjectTrustReport.
 *
 * @param query - Project name, builder name, or Indian RERA registration number.
 * @param language - Output language code.
 * @param selectedCandidate - Optional chosen city/builder card from a prior disambiguation step.
 * @returns ProjectCheckResponse containing either candidates or the hydrated Trust Report.
 */
export async function requestProjectCheck(
  query: string,
  language: AppLanguage,
  selectedCandidate?: ProjectDisambiguationCandidate
): Promise<ProjectCheckResponse> {
  logFunctionCall('requestProjectCheck', {
    query,
    language,
    selectedCity: selectedCandidate?.city,
    selectedState: selectedCandidate?.state,
  });
  return postJson<ProjectCheckResponse>(APP_CONFIG.apiRoutes.projectCheck, {
    query,
    language,
    selectedCandidate,
  });
}

/**
 * Sends a base64 photo or PDF of a builder-buyer agreement for Gemini Vision analysis.
 *
 * @param params - Base64 payload, MIME type, filename, and output language.
 * @returns Structured AgreementAnalysisResult.
 */
export async function requestAgreementAnalysis(params: {
  base64Data: string;
  mimeType: string;
  fileName: string;
  language: AppLanguage;
}): Promise<AgreementAnalysisResult> {
  logFunctionCall('requestAgreementAnalysis', {
    fileName: params.fileName,
    mimeType: params.mimeType,
    data: params.base64Data,
    language: params.language,
  });
  const data = await postJson<{ analysis: AgreementAnalysisResult }>(
    APP_CONFIG.apiRoutes.agreementAnalyze,
    params
  );
  return data.analysis;
}

/**
 * Requests a grounded non-RERA plot safety report using address, GPS, and optional photo.
 *
 * @param params - Plot location inputs and active display language.
 * @returns Hydrated PlotRiskReport.
 */
export async function requestPlotCheck(params: {
  address?: string;
  coordinates?: { latitude: number; longitude: number };
  photoBase64?: string;
  photoMimeType?: string;
  language: AppLanguage;
}): Promise<PlotRiskReport> {
  logFunctionCall('requestPlotCheck', {
    address: params.address,
    coordinates: params.coordinates,
    hasPhoto: Boolean(params.photoBase64),
    data: params.photoBase64,
    language: params.language,
  });
  const data = await postJson<{ report: PlotRiskReport }>(
    APP_CONFIG.apiRoutes.plotCheck,
    params
  );
  return data.report;
}

/**
 * Sends a typed question in Talk to Saathi and returns a grounded reply with sources.
 *
 * @param params - User question, recent message history, and display language.
 * @returns Reply string and clickable grounded web sources.
 */
export async function requestSaathiTextReply(params: {
  question: string;
  history: Array<{ role: 'user' | 'saathi'; text: string }>;
  language: AppLanguage;
}): Promise<{ reply: string; sources: GroundedSource[] }> {
  logFunctionCall('requestSaathiTextReply', {
    question: params.question,
    historyCount: params.history.length,
    language: params.language,
  });
  return postJson<{ reply: string; sources: GroundedSource[] }>(
    APP_CONFIG.apiRoutes.saathiChat,
    params
  );
}

/**
 * Fetches a Google/Gemini-translated UI TranslationBundle for any supported Indian regional language.
 *
 * @param language - Target regional AppLanguage code.
 * @returns Complete TranslationBundle in the requested language.
 */
export async function requestUiTranslation(language: AppLanguage): Promise<TranslationBundle> {
  logFunctionCall('requestUiTranslation', { language });
  const data = await postJson<{ language: AppLanguage; bundle: TranslationBundle }>(
    APP_CONFIG.apiRoutes.translateUi,
    { language }
  );
  return data.bundle;
}
