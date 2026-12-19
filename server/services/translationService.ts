/**
 * Feature: Google-Powered Multi-Language UI Translation Service
 *
 * This server-side service translates RERA Saathi's complete English UI dictionary
 * (`EN_BUNDLE`) into any of the 8 regional Indian languages (Marathi, Gujarati, Tamil,
 * Telugu, Kannada, Malayalam, Bengali, Punjabi) using Gemini Flash (`gemini-4-hydrogen`),
 * while returning English (`en`) and Hindi (`hi`) directly from native hand-crafted bundles.
 *
 * Performance & Caching:
 * - Translates each requested language at most once per server lifetime and persists
 *   results to `.cache/ui-translations-cache.json` so subsequent buyers/NRIs receive the
 *   full localized bundle in under 5ms.
 * - Deep-merges onto `EN_BUNDLE` so every UI key is guaranteed present and type-safe.
 *
 * Use Cases:
 * 1. NRI & Pan-India Buyers: Switch seamlessly to Marathi, Gujarati, Tamil, Telugu,
 *    Kannada, Malayalam, Bengali, or Punjabi across every screen.
 */

import fs from 'node:fs';
import path from 'node:path';
import { APP_CONFIG } from '../../src/config/appConfig.ts';
import { getLanguageConfig } from '../../src/config/languages.ts';
import {
  EN_BUNDLE,
  HI_BUNDLE,
  mergeTranslatedBundle,
  type TranslationBundle,
} from '../../src/i18n/translations.ts';
import type { AppLanguage } from '../../src/types/rera.ts';
import { logFunctionCall } from '../../src/utils/logger.ts';
import { extractJsonFromModelText } from '../../src/utils/reportParser.ts';
import { runLoggedInteraction } from './geminiClient.ts';

const BUNDLE_SCHEMA_VERSION = 2;
const bundleCache = new Map<AppLanguage, TranslationBundle>();
let diskLoaded = false;

interface PersistedTranslations {
  version: number;
  bundles: Partial<Record<AppLanguage, TranslationBundle>>;
}

/**
 * Resolves the absolute filesystem path for the persistent UI translation cache.
 */
function getTranslationCachePath(): string {
  return path.resolve(process.cwd(), APP_CONFIG.trustScore.translationCacheFilePath);
}

/**
 * Loads previously translated UI bundles from disk once per server startup.
 */
function ensureDiskLoaded(): void {
  if (diskLoaded) return;
  diskLoaded = true;
  try {
    const filePath = getTranslationCachePath();
    if (!fs.existsSync(filePath)) return;
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8')) as PersistedTranslations;
    if (!parsed || parsed.version !== BUNDLE_SCHEMA_VERSION || !parsed.bundles) return;
    for (const [lang, bundle] of Object.entries(parsed.bundles)) {
      if (bundle) {
        bundleCache.set(lang as AppLanguage, mergeTranslatedBundle(bundle));
      }
    }
  } catch {
    // Ignore cache read issues
  }
}

/**
 * Persists cached translated bundles to disk safely.
 */
function persistDiskCache(): void {
  try {
    const filePath = getTranslationCachePath();
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    const bundles: Partial<Record<AppLanguage, TranslationBundle>> = {};
    for (const [lang, bundle] of bundleCache.entries()) {
      bundles[lang] = bundle;
    }
    const payload: PersistedTranslations = {
      version: BUNDLE_SCHEMA_VERSION,
      bundles,
    };
    fs.writeFileSync(filePath, JSON.stringify(payload, null, 2), 'utf8');
  } catch {
    // Ignore read-only filesystem errors
  }
}

/**
 * Returns a complete localized TranslationBundle for any supported AppLanguage, using
 * cached translations when available or translating once via Gemini.
 *
 * @param language - Target AppLanguage code.
 * @returns Complete TranslationBundle in the target script.
 */
export async function getTranslatedUiBundle(language: AppLanguage): Promise<TranslationBundle> {
  logFunctionCall('getTranslatedUiBundle', { language });

  if (language === 'en') return EN_BUNDLE;
  if (language === 'hi') return HI_BUNDLE;

  ensureDiskLoaded();
  const cached = bundleCache.get(language);
  if (cached) {
    return cached;
  }

  const langMeta = getLanguageConfig(language);
  const systemInstruction = [
    `You are an expert Indian localization translator translating the UI copy of "RERA Saathi" (an Indian real-estate safety web app for families and NRIs) from English into natural, warm, everyday ${langMeta.englishName} (${langMeta.nativeName} script).`,
    'Rules:',
    '1. Return ONLY a single valid JSON object matching the EXACT same keys and array lengths as the input JSON.',
    '2. Keep proper nouns and regulatory acronyms recognizable (e.g. "RERA", "UP RERA", "OC", "PDF", "GPS", "DLF The Camellias, Gurugram", "Gaur City 2, Greater Noida West", "Lodha Palava, Thane", "ATS Destinaire, Greater Noida West").',
    '3. Keep short button/tab labels crisp so they never overflow mobile navigation bars.',
    '4. Translate all disclaimers accurately and clearly.',
  ].join('\n');

  const result = await runLoggedInteraction({
    operation: 'translateUiBundle',
    model: APP_CONFIG.ai.models.translation,
    input: `Translate all string values in this JSON into ${langMeta.englishName} (${langMeta.nativeName}):\n${JSON.stringify(EN_BUNDLE)}`,
    systemInstruction,
    thinkingLevel: APP_CONFIG.ai.thinkingLevels.translation,
  });

  const parsed = extractJsonFromModelText(result.outputText);
  if (!parsed) {
    // Fail so the English fallback is not cached as a finished translation.
    throw new Error('Translation is unavailable right now. Please try again.');
  }
  const merged = mergeTranslatedBundle(parsed);
  bundleCache.set(language, merged);
  persistDiskCache();

  return merged;
}
