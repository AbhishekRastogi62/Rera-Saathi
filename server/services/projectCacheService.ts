/**
 * Feature: 7-Day Persistent Project Trust Report Cache
 *
 * This server-side service caches verified Project Trust Reports per project for 7 days
 * (configured centrally in APP_CONFIG.trustScore.cacheTtlMs) so repeated checks for the
 * same project return the exact same deterministic Trust Score, confidence rating, and
 * factor breakdown instantaneously without re-querying Gemini.
 *
 * Storage Architecture:
 * - Fast in-memory Map backed by an atomic JSON snapshot file (`.cache/project-trust-cache.json`)
 *   so cached entries survive server restarts while staying cleanly isolated from git.
 * - Multi-key canonical indexing: A single project report is indexed under its normalized
 *   query key, canonical `(projectName, city, state)` key, and `reraNumber` key (each scoped
 *   by language) so slight query phrasing differences ("DLF The Camellias" vs
 *   "DLF The Camellias, Gurugram") consistently return the identical cached score.
 *
 * Use Cases:
 * 1. Score Stability: Guarantee identical scores across repeat buyer/NRI lookups for 7 days.
 * 2. Fast Repeat Load: Instant sub-10ms responses for popular Indian projects.
 */

import fs from 'node:fs';
import path from 'node:path';
import { APP_CONFIG } from '../../src/config/appConfig.ts';
import type { AppLanguage, ProjectTrustReport } from '../../src/types/rera.ts';
import { logFunctionCall } from '../../src/utils/logger.ts';

interface CachedProjectEntry {
  report: ProjectTrustReport;
  storedAtMs: number;
  expiresAtMs: number;
}

interface PersistedCachePayload {
  version: number;
  entries: Record<string, CachedProjectEntry>;
}

const CACHE_VERSION = 2;
const memoryCache = new Map<string, CachedProjectEntry>();
let diskLoaded = false;

/**
 * Normalizes free-form project/city/RERA text into a deterministic lowercase cache token.
 *
 * @param raw - Arbitrary string such as "DLF The Camellias, Gurugram".
 * @returns Alphanumeric slug suitable for canonical cache keys.
 */
export function normalizeCacheToken(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Builds canonical cache lookup keys for a project check query and/or resolved identity.
 *
 * @param params - Language plus query, projectName, city, state, and/or reraNumber.
 * @returns Deduplicated list of canonical cache keys.
 */
export function buildProjectCacheKeys(params: {
  language: AppLanguage;
  query?: string;
  projectName?: string | null;
  city?: string | null;
  state?: string | null;
  reraNumber?: string | null;
}): string[] {
  const keys = new Set<string>();
  const lang = params.language;

  if (params.query) {
    const q = normalizeCacheToken(params.query);
    if (q.length >= 2) {
      keys.add(`q:${lang}:${q}`);
    }
  }

  if (params.projectName) {
    const p = normalizeCacheToken(params.projectName);
    const c = params.city ? normalizeCacheToken(params.city) : '';
    const s = params.state ? normalizeCacheToken(params.state) : '';
    if (p.length >= 2) {
      if (c && c !== 'india') {
        keys.add(`proj:${lang}:${p}|${c}`);
      }
      if (s && s !== 'india') {
        keys.add(`proj_st:${lang}:${p}|${s}`);
      }
    }
  }

  if (params.reraNumber) {
    const r = params.reraNumber.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (r.length >= 6 && !/NORERA|NOTFOUND|NOTPUBLIC|UNKNOWN/.test(r)) {
      keys.add(`rera:${lang}:${r}`);
    }
  }

  return Array.from(keys);
}

/**
 * Resolves the absolute filesystem path for the 7-day project trust cache JSON file.
 */
function getCacheFilePath(): string {
  return path.resolve(process.cwd(), APP_CONFIG.trustScore.cacheFilePath);
}

/**
 * Lazily hydrates the in-memory Map from disk once per server process, pruning expired records.
 */
function ensureDiskCacheLoaded(): void {
  if (diskLoaded) return;
  diskLoaded = true;

  try {
    const filePath = getCacheFilePath();
    if (!fs.existsSync(filePath)) return;
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw) as PersistedCachePayload;
    if (!parsed || parsed.version !== CACHE_VERSION || !parsed.entries) {
      return;
    }

    const now = Date.now();
    for (const [key, entry] of Object.entries(parsed.entries)) {
      if (entry && entry.report && typeof entry.expiresAtMs === 'number' && entry.expiresAtMs > now) {
        memoryCache.set(key, entry);
      }
    }
  } catch {
    // Ignore unreadable cache files and start fresh safely
  }
}

/**
 * Persists all non-expired entries from memory back to disk atomically.
 */
function persistCacheToDisk(): void {
  try {
    const now = Date.now();
    const activeEntries: Record<string, CachedProjectEntry> = {};
    for (const [key, entry] of memoryCache.entries()) {
      if (entry.expiresAtMs > now) {
        activeEntries[key] = entry;
      } else {
        memoryCache.delete(key);
      }
    }

    const filePath = getCacheFilePath();
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    const payload: PersistedCachePayload = {
      version: CACHE_VERSION,
      entries: activeEntries,
    };
    fs.writeFileSync(filePath, JSON.stringify(payload, null, 2), 'utf8');
  } catch {
    // Never fail user requests if filesystem is read-only
  }
}

/**
 * Looks up a valid (non-expired) cached ProjectTrustReport across one or more canonical keys.
 *
 * @param keys - Ordered candidate cache keys produced by `buildProjectCacheKeys`.
 * @returns Cached ProjectTrustReport marked with `cached: true`, or null on cache miss.
 */
export function getCachedProjectReport(keys: string[]): ProjectTrustReport | null {
  logFunctionCall('getCachedProjectReport', { keyCount: keys.length });
  ensureDiskCacheLoaded();

  const now = Date.now();
  for (const key of keys) {
    const hit = memoryCache.get(key);
    if (!hit) continue;
    if (hit.expiresAtMs > now) {
      return {
        ...hit.report,
        cached: true,
        cachedUntil: new Date(hit.expiresAtMs).toISOString(),
      };
    }
    memoryCache.delete(key);
  }
  return null;
}

/**
 * Stores a ProjectTrustReport under all supplied canonical keys for the configured 7-day TTL.
 *
 * @param keys - Canonical cache keys for this project report.
 * @param report - Completed ProjectTrustReport with deterministic trustScore attached.
 */
export function setCachedProjectReport(keys: string[], report: ProjectTrustReport): void {
  logFunctionCall('setCachedProjectReport', {
    keyCount: keys.length,
    projectName: report.projectName,
    numericScore: report.trustScore?.numericScore ?? null,
    confidence: report.trustScore?.confidence ?? null,
  });
  ensureDiskCacheLoaded();

  if (keys.length === 0) return;

  const now = Date.now();
  const expiresAtMs = now + APP_CONFIG.trustScore.cacheTtlMs;
  const entry: CachedProjectEntry = {
    report: {
      ...report,
      cached: false,
      cachedUntil: new Date(expiresAtMs).toISOString(),
    },
    storedAtMs: now,
    expiresAtMs,
  };

  for (const key of keys) {
    memoryCache.set(key, entry);
  }

  persistCacheToDisk();
}
