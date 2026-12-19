/**
 * Feature: Multimodal Builder-Buyer Agreement & Brochure Vision Analyzer
 *
 * This backend service uses Gemini Flash multimodal vision (`gemini-4-hydrogen`) to read
 * uploaded photos (JPG, PNG, WebP) or PDF files of Indian builder-buyer agreements,
 * allotment letters, payment plans, or marketing brochures. It explains the document in
 * simple Hindi or English and highlights risky one-sided clauses (delay penalties, hidden
 * charges, unfair cancellation/forfeiture terms, carpet-area changes, or arbitrary escalation).
 *
 * Use Cases:
 * 1. Photo Upload from Phone Camera: Families photograph printed pages of a builder draft.
 * 2. PDF Upload: NRIs or buyers upload digital allotment letters or builder brochures.
 * 3. Risk Spotter: Return a structured list of high/medium risk clauses with practical
 *    negotiation questions anchored to UP RERA model agreement standards.
 */

import { APP_CONFIG } from '../../src/config/appConfig.ts';
import { buildLanguagePromptInstruction } from '../../src/config/languages.ts';
import type { AgreementAnalysisResult, AppLanguage } from '../../src/types/rera.ts';
import { logFunctionCall } from '../../src/utils/logger.ts';
import { extractJsonFromModelText, parseAgreementResponse } from '../../src/utils/reportParser.ts';
import { runLoggedInteraction } from './geminiClient.ts';

const AGREEMENT_SCHEMA: Record<string, unknown> = {
  type: 'object',
  properties: {
    documentType: { type: 'string' },
    overallRisk: { type: 'string', enum: ['green', 'amber', 'red'] },
    simpleSummary: { type: 'string' },
    keyTerms: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          label: { type: 'string' },
          value: { type: 'string' },
        },
        required: ['label', 'value'],
      },
    },
    riskyClauses: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          severity: { type: 'string', enum: ['high', 'medium'] },
          clauseReference: { type: 'string' },
          explanation: { type: 'string' },
          buyerAdvice: { type: 'string' },
        },
        required: ['title', 'severity', 'explanation', 'buyerAdvice'],
      },
    },
    missingProtections: {
      type: 'array',
      items: { type: 'string' },
    },
  },
  required: ['documentType', 'overallRisk', 'simpleSummary', 'keyTerms', 'riskyClauses', 'missingProtections'],
};

/**
 * Analyzes an uploaded builder-buyer agreement photo or PDF using Gemini Vision.
 *
 * @param params - Base64 file bytes, IANA MIME type, filename, and output language.
 * @returns Structured AgreementAnalysisResult in the selected Indian language or English.
 */
export async function analyzeAgreementDocument(params: {
  base64Data: string;
  mimeType: string;
  fileName: string;
  language: AppLanguage;
}): Promise<AgreementAnalysisResult> {
  logFunctionCall('analyzeAgreementDocument', {
    fileName: params.fileName,
    mimeType: params.mimeType,
    data: params.base64Data,
    language: params.language,
  });

  const isPdf = params.mimeType === 'application/pdf';
  const langRule = buildLanguagePromptInstruction(params.language);

  const systemInstruction = [
    'You are RERA Saathi, a consumer-protection document reader for Indian home buyers (especially under UP RERA rules).',
    'Read the attached photo or PDF of a builder-buyer agreement, allotment letter, payment schedule, or property brochure carefully.',
    'Identify and highlight risky or one-sided clauses including: (1) weak or asymmetric delay penalty (RERA mandates equal interest for builder delay and buyer delay), (2) hidden or open-ended charges (club, maintenance, EDC/IDC escalation, holding charges, meter/GST extras), (3) harsh cancellation / earnest money forfeiture above 10%, (4) super-area vs carpet-area ambiguity, (5) unilateral layout/plan change rights or vague force-majeure extensions.',
    'If the image is blurry or only a partial page/brochure, clearly state what was readable and note which missing protections the buyer must still check in the full agreement.',
    langRule,
  ].join('\n');

  const mediaBlock = isPdf
    ? {
        type: 'document',
        mime_type: 'application/pdf',
        data: params.base64Data,
      }
    : {
        type: 'image',
        mime_type: params.mimeType,
        data: params.base64Data,
      };

  const result = await runLoggedInteraction({
    operation: 'analyzeAgreementDocument',
    model: APP_CONFIG.ai.models.agreementVision,
    input: [
      mediaBlock,
      {
        type: 'text',
        text: `Explain this uploaded property document ("${params.fileName}") simply and list all risky clauses, hidden charges, delay penalties, and cancellation terms.`,
      },
    ],
    systemInstruction,
    thinkingLevel: APP_CONFIG.ai.thinkingLevels.agreementVision,
    jsonSchema: AGREEMENT_SCHEMA,
  });

  if (!extractJsonFromModelText(result.outputText)) {
    throw new Error(
      params.language === 'hi'
        ? 'रिपोर्ट पूरी नहीं बन सकी। कृपया फिर कोशिश करें।'
        : 'Could not complete the report this time. Please try again.'
    );
  }

  return parseAgreementResponse(result.outputText, params.language);
}
