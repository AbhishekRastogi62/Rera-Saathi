/**
 * Feature: Dynamic Google Fonts Loader for Indian Regional Scripts
 *
 * Loads script-specific Google Fonts (`Noto Sans Gujarati`, `Noto Sans Tamil`,
 * `Noto Sans Telugu`, `Noto Sans Kannada`, `Noto Sans Malayalam`, `Noto Sans Bengali`,
 * `Noto Sans Gurmukhi`) on demand only when a buyer selects that language, keeping
 * initial page loads fast on Indian mobile networks while rendering crisp typography.
 *
 * Use Cases:
 * 1. Regional Script Polish: Ensures Tamil, Telugu, Gujarati, Kannada, Malayalam,
 *    Bengali, and Punjabi UI copy renders with crisp Google Noto Sans fonts.
 */

import { getLanguageConfig } from '../config/languages';
import type { AppLanguage } from '../types/rera';
import { logFunctionCall } from './logger';

const loadedFonts = new Set<string>();

/**
 * Ensures the matching Google Fonts stylesheet for the active language is injected
 * into `<head>` at most once.
 *
 * @param language - Selected AppLanguage code.
 */
export function ensureLanguageFontLoaded(language: AppLanguage): void {
  logFunctionCall('ensureLanguageFontLoaded', { language });
  if (typeof document === 'undefined') return;

  const cfg = getLanguageConfig(language);
  if (!cfg.googleFontUrl || loadedFonts.has(cfg.googleFontUrl)) {
    return;
  }

  loadedFonts.add(cfg.googleFontUrl);
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = cfg.googleFontUrl;
  link.setAttribute('data-saathi-font', cfg.code);
  document.head.appendChild(link);
}
