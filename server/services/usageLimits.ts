/**
 * Feature: In-Memory Usage Limits
 *
 * Protects the Google Cloud balance behind this public app. Limits are kept in memory, so
 * they are exact only while a single server instance is running, and reset on restart.
 *
 * Use Cases:
 * 1. Stop one visitor from sending unlimited AI requests.
 * 2. Cap the total number of Gemini calls and voice sessions per day.
 */

import { APP_CONFIG } from '../../src/config/appConfig.ts';

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const MAX_TRACKED_KEYS = 5000;

interface UsageWindow {
  count: number;
  resetAt: number;
}

const windows = new Map<string, UsageWindow>();

/**
 * Counts one use against a fixed window and reports whether it is still within the limit.
 */
export function consumeLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  if (windows.size > MAX_TRACKED_KEYS) {
    for (const [k, w] of windows) if (w.resetAt <= now) windows.delete(k);
  }
  const current = windows.get(key);
  if (!current || current.resetAt <= now) {
    windows.set(key, { count: 1, resetAt: now + windowMs });
    return limit > 0;
  }
  if (current.count >= limit) return false;
  current.count += 1;
  return true;
}

/** True when this visitor may send another AI request this hour. */
export function allowVisitorRequest(ip: string): boolean {
  return consumeLimit(`req:${ip}`, APP_CONFIG.limits.requestsPerVisitorPerHour, HOUR_MS);
}

/** True when the app may make another Gemini call today. */
export function allowGeminiCall(): boolean {
  return consumeLimit('gemini:day', APP_CONFIG.limits.geminiCallsPerDay, DAY_MS);
}

/** True when this visitor may open another voice session. */
export function allowVoiceSession(ip: string): boolean {
  return (
    consumeLimit(`voice:${ip}`, APP_CONFIG.limits.voiceSessionsPerVisitorPerHour, HOUR_MS) &&
    consumeLimit('voice:day', APP_CONFIG.limits.voiceSessionsPerDay, DAY_MS)
  );
}
