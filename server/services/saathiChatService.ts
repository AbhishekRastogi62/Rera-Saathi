/**
 * Feature: Grounded Text Chat Service for Talk to Saathi
 *
 * This backend service handles typed questions inside the "Talk to Saathi" screen
 * (and serves as a seamless fallback whenever a user declines microphone access or
 * prefers typing). It uses Gemini Flash (`gemini-4-hydrogen`) with Google Search
 * grounding so answers about specific UP RERA projects (like "Kya Gaur City 2 ka
 * RERA approval hai?") are factual, warm, bilingual (Hindi, Hinglish, or English),
 * and backed by clickable source links.
 *
 * Use Cases:
 * 1. Typed Questions in Hindi / Hinglish / English: Match the user's natural language
 *    tone warmly while giving concise, practical home-buyer guidance.
 * 2. Live Web Facts: Ground answers about UP RERA approvals, rules, and builder news
 *    with `google_search` citations.
 */

import { stripMarkdown } from '../../src/utils/plainText.ts';
import { APP_CONFIG } from '../../src/config/appConfig.ts';
import { getLanguageConfig } from '../../src/config/languages.ts';
import type { AppLanguage, GroundedSource } from '../../src/types/rera.ts';
import { logFunctionCall } from '../../src/utils/logger.ts';
import { runLoggedInteraction } from './geminiClient.ts';

/**
 * Answers a typed user question in "Talk to Saathi" using Gemini Flash with Google Search grounding.
 *
 * @param params - User question, recent conversation history, and active UI language.
 * @returns Concise reply text and verified web citation sources.
 */
export async function answerSaathiTextQuestion(params: {
  question: string;
  history?: Array<{ role: 'user' | 'saathi'; text: string }>;
  language: AppLanguage;
}): Promise<{ reply: string; sources: GroundedSource[] }> {
  logFunctionCall('answerSaathiTextQuestion', {
    questionLength: params.question.length,
    historyCount: params.history?.length ?? 0,
    language: params.language,
  });

  const todayIso = new Date().toISOString().slice(0, 10);
  const langMeta = getLanguageConfig(params.language);
  const systemInstruction = [
    'You are "Saathi" from RERA Saathi, a warm, trustworthy, knowledgeable guide helping Indian families, first-time home buyers, and NRIs check property safety across India (state RERA portals and land records).',
    `Today's date is ${todayIso}.`,
    `Match the user’s language naturally: if they write in Hindi, Hinglish, English, or ${langMeta.englishName}, reply warmly in that language. Default to simple ${langMeta.englishName} (${langMeta.nativeName}) if unclear.`,
    'Use Google Search whenever asked about a specific project, builder, RERA registration, or locality. Keep answers concise (3–6 short sentences or 3 crisp bullets) so they are effortless to read on a phone screen.',
    "Always remind the user to verify directly on their state's official RERA portal before paying money.",
  ].join('\n');

  const recentHistory = (params.history ?? [])
    .slice(-6)
    .filter((m) => typeof m?.text === 'string' && m.text.trim())
    .map((m) => `${m.role === 'user' ? 'Buyer' : 'Saathi'}: ${m.text.slice(0, 2000)}`)
    .join('\n');

  const input = recentHistory
    ? `Recent conversation:\n${recentHistory}\n\nNew buyer question: ${params.question.trim()}`
    : params.question.trim();

  const result = await runLoggedInteraction({
    operation: 'answerSaathiTextQuestion',
    model: APP_CONFIG.ai.models.saathiTextChat,
    input,
    systemInstruction,
    thinkingLevel: APP_CONFIG.ai.thinkingLevels.saathiTextChat,
    useGoogleSearch: true,
  });

  return {
    reply: stripMarkdown(result.outputText),
    sources: result.sources,
  };
}
