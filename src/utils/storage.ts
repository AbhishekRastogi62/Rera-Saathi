/**
 * Feature: Client-Side Preference & Recent Check Persistence
 *
 * This module wraps browser localStorage safely for remembering the user's chosen
 * display language (Hindi or English) and keeping a lightweight list of recent project
 * and plot checks on their phone for quick recall.
 *
 * Use Cases:
 * 1. Language Persistence: Keep the user's Hindi/English preference across page reloads.
 * 2. Recent Checks History: Store up to 6 recent check summaries so families can quickly
 *    remember which UP RERA projects or plots they already inspected.
 */

import { APP_CONFIG } from '../config/appConfig';
import { normalizeAppLanguage } from '../config/languages';
import { mergeTranslatedBundle, type TranslationBundle } from '../i18n/translations';
import type { AppLanguage, RecentCheckSummary } from '../types/rera';
import { logFunctionCall } from './logger';

/**
 * Reads the persisted UI language from localStorage, defaulting to English ('en').
 *
 * @returns Persisted AppLanguage.
 */
export function loadSavedLanguage(): AppLanguage {
  logFunctionCall('loadSavedLanguage', {});
  try {
    const saved = window.localStorage.getItem(APP_CONFIG.app.languageStorageKey);
    return normalizeAppLanguage(saved);
  } catch {
    return 'en';
  }
}

/**
 * Saves the active UI language to localStorage.
 *
 * @param language - Language selected by the user.
 */
export function saveLanguagePreference(language: AppLanguage): void {
  logFunctionCall('saveLanguagePreference', { language });
  try {
    window.localStorage.setItem(APP_CONFIG.app.languageStorageKey, language);
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

/**
 * Loads a cached translated UI bundle from localStorage for instant regional language switching.
 *
 * @param language - Regional AppLanguage code.
 * @returns Hydrated TranslationBundle or null if not yet cached.
 */
export function loadCachedUiBundle(language: AppLanguage): TranslationBundle | null {
  logFunctionCall('loadCachedUiBundle', { language });
  if (language === 'en' || language === 'hi') return null;
  try {
    const raw = window.localStorage.getItem(`${APP_CONFIG.app.uiBundleCachePrefix}${language}`);
    if (!raw) return null;
    return mergeTranslatedBundle(JSON.parse(raw));
  } catch {
    return null;
  }
}

/**
 * Persists a translated UI bundle in localStorage so subsequent visits load instantaneously.
 *
 * @param language - Regional AppLanguage code.
 * @param bundle - Complete translated TranslationBundle.
 */
export function saveCachedUiBundle(language: AppLanguage, bundle: TranslationBundle): void {
  logFunctionCall('saveCachedUiBundle', { language });
  if (language === 'en' || language === 'hi') return;
  try {
    window.localStorage.setItem(
      `${APP_CONFIG.app.uiBundleCachePrefix}${language}`,
      JSON.stringify(bundle)
    );
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Loads recent project and plot check summaries stored on this device.
 *
 * @returns Array of RecentCheckSummary entries (most recent first).
 */
export function loadRecentChecks(): RecentCheckSummary[] {
  logFunctionCall('loadRecentChecks', {});
  try {
    const raw = window.localStorage.getItem(APP_CONFIG.app.recentChecksStorageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as RecentCheckSummary[]).slice(0, 6) : [];
  } catch {
    return [];
  }
}

/**
 * Appends a new project or plot check summary to localStorage, keeping the 6 newest items.
 *
 * @param entry - Summary of the completed check.
 * @returns Updated list of recent checks.
 */
export function saveRecentCheck(entry: RecentCheckSummary): RecentCheckSummary[] {
  logFunctionCall('saveRecentCheck', { kind: entry.kind, title: entry.title, score: entry.score });
  const existing = loadRecentChecks().filter(
    (item) => !(item.kind === entry.kind && item.title.toLowerCase() === entry.title.toLowerCase())
  );
  const updated = [entry, ...existing].slice(0, 6);
  try {
    window.localStorage.setItem(
      APP_CONFIG.app.recentChecksStorageKey,
      JSON.stringify(updated)
    );
  } catch {
    // Ignore storage write failures
  }
  return updated;
}
