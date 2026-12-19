/**
 * Feature: Centralized Multi-Language Registry for RERA Saathi
 *
 * This module defines all 10 supported Indian and English languages for RERA Saathi
 * so Indian families and NRIs worldwide can read reports, inspect agreements, check
 * plots, and talk to Saathi comfortably in their preferred language.
 *
 * Use Cases:
 * 1. Global Language Selector: Power the compact language menu in TopBar and Profile.
 * 2. Dynamic Google Fonts Script Loading: Provide exact Google Fonts family names for
 *    each Indian script (Devanagari, Gujarati, Tamil, Telugu, Kannada, Malayalam, Bengali,
 *    Gurmukhi) loaded lazily only when needed.
 * 3. Gemini Language Directives & Web Speech Locales: Supply natural language names for
 *    Gemini prompts and BCP-47 speech recognition codes (e.g. hi-IN, ta-IN, mr-IN).
 */

import type { AppLanguage } from '../types/rera.ts';

export interface LanguageConfig {
  code: AppLanguage;
  nativeName: string;
  englishName: string;
  shortLabel: string;
  speechLocale: string;
  googleFontFamily?: string;
  googleFontUrl?: string;
  isBundledNatively: boolean;
}

export const SUPPORTED_LANGUAGES: readonly LanguageConfig[] = [
  {
    code: 'en',
    nativeName: 'English',
    englishName: 'English',
    shortLabel: 'EN',
    speechLocale: 'en-IN',
    isBundledNatively: true,
  },
  {
    code: 'hi',
    nativeName: 'हिंदी',
    englishName: 'Hindi',
    shortLabel: 'हिं',
    speechLocale: 'hi-IN',
    googleFontFamily: 'Noto Sans Devanagari',
    isBundledNatively: true,
  },
  {
    code: 'mr',
    nativeName: 'मराठी',
    englishName: 'Marathi',
    shortLabel: 'मरा',
    speechLocale: 'mr-IN',
    googleFontFamily: 'Noto Sans Devanagari',
    isBundledNatively: false,
  },
  {
    code: 'gu',
    nativeName: 'ગુજરાતી',
    englishName: 'Gujarati',
    shortLabel: 'ગુજ',
    speechLocale: 'gu-IN',
    googleFontFamily: 'Noto Sans Gujarati',
    googleFontUrl:
      'https://fonts.googleapis.com/css2?family=Noto+Sans+Gujarati:wght@400;500;600;700&display=swap',
    isBundledNatively: false,
  },
  {
    code: 'ta',
    nativeName: 'தமிழ்',
    englishName: 'Tamil',
    shortLabel: 'தமி',
    speechLocale: 'ta-IN',
    googleFontFamily: 'Noto Sans Tamil',
    googleFontUrl:
      'https://fonts.googleapis.com/css2?family=Noto+Sans+Tamil:wght@400;500;600;700&display=swap',
    isBundledNatively: false,
  },
  {
    code: 'te',
    nativeName: 'తెలుగు',
    englishName: 'Telugu',
    shortLabel: 'తెలు',
    speechLocale: 'te-IN',
    googleFontFamily: 'Noto Sans Telugu',
    googleFontUrl:
      'https://fonts.googleapis.com/css2?family=Noto+Sans+Telugu:wght@400;500;600;700&display=swap',
    isBundledNatively: false,
  },
  {
    code: 'kn',
    nativeName: 'ಕನ್ನಡ',
    englishName: 'Kannada',
    shortLabel: 'ಕನ್ನ',
    speechLocale: 'kn-IN',
    googleFontFamily: 'Noto Sans Kannada',
    googleFontUrl:
      'https://fonts.googleapis.com/css2?family=Noto+Sans+Kannada:wght@400;500;600;700&display=swap',
    isBundledNatively: false,
  },
  {
    code: 'ml',
    nativeName: 'മലയാളം',
    englishName: 'Malayalam',
    shortLabel: 'മല',
    speechLocale: 'ml-IN',
    googleFontFamily: 'Noto Sans Malayalam',
    googleFontUrl:
      'https://fonts.googleapis.com/css2?family=Noto+Sans+Malayalam:wght@400;500;600;700&display=swap',
    isBundledNatively: false,
  },
  {
    code: 'bn',
    nativeName: 'বাংলা',
    englishName: 'Bengali',
    shortLabel: 'বাং',
    speechLocale: 'bn-IN',
    googleFontFamily: 'Noto Sans Bengali',
    googleFontUrl:
      'https://fonts.googleapis.com/css2?family=Noto+Sans+Bengali:wght@400;500;600;700&display=swap',
    isBundledNatively: false,
  },
  {
    code: 'pa',
    nativeName: 'ਪੰਜਾਬੀ',
    englishName: 'Punjabi',
    shortLabel: 'ਪੰ',
    speechLocale: 'pa-IN',
    googleFontFamily: 'Noto Sans Gurmukhi',
    googleFontUrl:
      'https://fonts.googleapis.com/css2?family=Noto+Sans+Gurmukhi:wght@400;500;600;700&display=swap',
    isBundledNatively: false,
  },
] as const;

const LANGUAGE_MAP = new Map<AppLanguage, LanguageConfig>(
  SUPPORTED_LANGUAGES.map((entry) => [entry.code, entry])
);

/**
 * Validates and normalizes an unknown input string into a supported AppLanguage code,
 * falling back safely to 'en'.
 *
 * @param value - Incoming language value from localStorage, query string, or API body.
 * @returns Validated AppLanguage code.
 */
export function normalizeAppLanguage(value: unknown): AppLanguage {
  if (typeof value === 'string') {
    const lower = value.trim().toLowerCase() as AppLanguage;
    if (LANGUAGE_MAP.has(lower)) {
      return lower;
    }
  }
  return 'en';
}

/**
 * Retrieves full metadata for a supported language code.
 *
 * @param language - Validated AppLanguage code.
 * @returns LanguageConfig record (defaults to English).
 */
export function getLanguageConfig(language: AppLanguage): LanguageConfig {
  return LANGUAGE_MAP.get(language) ?? SUPPORTED_LANGUAGES[0];
}

/**
 * Builds a clear, consistent Gemini output-language instruction for any supported language.
 *
 * @param language - Target AppLanguage selected by the home buyer.
 * @returns Concise instruction sentence telling Gemini which script and tone to use.
 */
export function buildLanguagePromptInstruction(language: AppLanguage): string {
  const cfg = getLanguageConfig(language);
  if (cfg.code === 'en') {
    return 'Write all human-readable explanations in clear, warm, plain English suitable for first-time Indian home buyers and NRIs.';
  }
  if (cfg.code === 'hi') {
    return 'Write all human-readable explanations in simple, warm, everyday Hindi (Devanagari script; standard property terms like RERA, OC, possession, MahaRERA, HRERA allowed naturally).';
  }
  return `Write all human-readable explanations in natural, warm, easy-to-understand ${cfg.englishName} (${cfg.nativeName} script; standard property terms like RERA, OC, possession, NCLT, and official portal names may stay clear and recognizable).`;
}
