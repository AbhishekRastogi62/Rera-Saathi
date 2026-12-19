/**
 * Feature: All-India RERA Authority Resolution & Registration Prefix Detection
 *
 * This pure utility module resolves any Indian project query—whether typed as a RERA
 * registration number or discovered as a (city, state) pair via Google Search—to the
 * exact official state RERA authority and portal URL configured in `reraAuthorities.ts`.
 *
 * Use Cases:
 * 1. Direct RERA Number Routing: Immediately detects issuing authorities from standard
 *    prefixes such as UPRERAPRJ... (UP RERA), P5... (MahaRERA), RC/REP/HARERA/GGM/...
 *    (HRERA Gurugram), HRERA-PKL-... (HRERA Panchkula), PRM/KA/RERA/... (Karnataka RERA),
 *    DLRERA... (Delhi RERA), PR/GJ/... (GujRERA), RAJ/P/... (RERA Rajasthan), etc.
 * 2. Haryana Bench Split: Automatically routes Gurugram/Manesar/Sohna projects to HRERA
 *    Gurugram and all other Haryana cities (Faridabad, Sonipat, Panipat, Karnal, etc.)
 *    to HRERA Panchkula.
 * 3. Dynamic Other-State / UT Fallback: For states or union territories outside the
 *    explicit registry (e.g. Jharkhand, Assam, Uttarakhand, Chandigarh), returns a clean
 *    "[State] RERA" descriptor with a "[State] RERA official portal" search hint.
 * 4. Official Portal Citation Guarantee: Ensures every completed Trust Report includes
 *    the checked state's official RERA portal among its clickable source links.
 */

import {
  HARYANA_GURUGRAM_CITIES,
  RERA_AUTHORITIES,
  type ReraAuthorityConfig,
} from '../config/reraAuthorities.ts';
import type { GroundedSource } from '../types/rera.ts';
import { logFunctionCall } from './logger.ts';

export interface ResolvedReraAuthority {
  id: string;
  authorityName: string;
  stateName: string;
  defaultCity?: string;
  portalUrl: string;
  portalDomain: string;
  searchQueryHint: string;
  isDynamicFallback: boolean;
  limitedPublicDataDefault: boolean;
}

export interface DirectReraNumberMatch {
  matchedNumber: string;
  authority: ResolvedReraAuthority;
}

/**
 * Normalizes a state or city string for case-insensitive matching.
 *
 * @param value - Raw state or city string.
 * @returns Lowercased, whitespace-collapsed string.
 */
function normalizeGeoToken(value: string | undefined | null): string {
  return (value ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9\s.]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Checks whether a Haryana city/locality belongs to the HRERA Gurugram bench.
 *
 * @param city - City or locality name inside Haryana.
 * @returns True if handled by HRERA Gurugram; false for HRERA Panchkula.
 */
export function isGurugramBenchCity(city: string | undefined | null): boolean {
  const token = normalizeGeoToken(city);
  if (!token) return false;
  return HARYANA_GURUGRAM_CITIES.some((entry) => token.includes(entry));
}

/**
 * Converts a static ReraAuthorityConfig entry into a ResolvedReraAuthority object.
 *
 * @param cfg - Registry entry from RERA_AUTHORITIES.
 * @param defaultCity - Optional default city implied by bench scope.
 * @returns Normalized ResolvedReraAuthority.
 */
function toResolvedAuthority(
  cfg: ReraAuthorityConfig,
  defaultCity?: string
): ResolvedReraAuthority {
  return {
    id: cfg.id,
    authorityName: cfg.authorityName,
    stateName: cfg.stateName,
    defaultCity,
    portalUrl: cfg.portalUrl,
    portalDomain: cfg.portalDomain,
    searchQueryHint: cfg.searchQueryHint,
    isDynamicFallback: false,
    limitedPublicDataDefault: Boolean(cfg.limitedPublicDataDefault),
  };
}

/**
 * Inspects a raw user query to see if it contains a recognizable Indian RERA registration
 * number format whose prefix unambiguously identifies the state RERA authority.
 *
 * @param query - Raw user input (e.g. "UPRERAPRJ3216", "P51700001234", "RC/REP/HARERA/GGM/...").
 * @returns Matched registration number and resolved authority, or null if no prefix matches.
 */
export function detectReraAuthorityFromNumber(query: string): DirectReraNumberMatch | null {
  logFunctionCall('detectReraAuthorityFromNumber', { query });
  const trimmed = query.trim();
  if (!trimmed) return null;

  for (const authority of RERA_AUTHORITIES) {
    for (const pattern of authority.numberPatterns) {
      const match = trimmed.match(pattern);
      if (match) {
        const defaultCity = authority.id === 'hrera-gurugram' ? 'Gurugram' : undefined;
        return {
          matchedNumber: match[0].trim(),
          authority: toResolvedAuthority(authority, defaultCity),
        };
      }
    }
  }

  return null;
}

/**
 * Resolves any Indian state (and optional city) to its official RERA authority metadata.
 * Uses the centralized registry for major states (including HRERA Gurugram vs Panchkula)
 * and builds a dynamic "[State] RERA official portal" descriptor for any other state/UT.
 *
 * @param state - Indian state or union territory name (e.g. "Haryana", "Maharashtra", "Assam").
 * @param city - Optional city name used to select Gurugram vs Panchkula in Haryana.
 * @returns ResolvedReraAuthority containing official name, portal URL, and search hint.
 */
export function resolveReraAuthorityForLocation(
  state: string | undefined | null,
  city?: string | undefined | null
): ResolvedReraAuthority {
  logFunctionCall('resolveReraAuthorityForLocation', { state, city });

  const stateToken = normalizeGeoToken(state);
  const cityToken = normalizeGeoToken(city);

  // Special Haryana city-bench routing (HRERA Gurugram vs HRERA Panchkula)
  if (
    stateToken === 'haryana' ||
    stateToken === 'hr' ||
    (!stateToken && isGurugramBenchCity(cityToken))
  ) {
    const useGurugram = isGurugramBenchCity(cityToken);
    const targetId = useGurugram ? 'hrera-gurugram' : 'hrera-panchkula';
    const match = RERA_AUTHORITIES.find((item) => item.id === targetId)!;
    return toResolvedAuthority(match, useGurugram ? 'Gurugram' : undefined);
  }

  // Exact or alias match across centralized state registry
  if (stateToken) {
    const matched = RERA_AUTHORITIES.find(
      (item) =>
        item.id !== 'hrera-gurugram' &&
        item.id !== 'hrera-panchkula' &&
        (normalizeGeoToken(item.stateName) === stateToken ||
          item.stateAliases.some((alias) => normalizeGeoToken(alias) === stateToken))
    );
    if (matched) {
      return toResolvedAuthority(matched);
    }
  }

  // Dynamic fallback for any other Indian state or Union Territory
  const cleanState = (state ?? '').trim() || 'India';
  const authorityName = cleanState === 'India' ? 'State RERA Authority' : `${cleanState} RERA`;
  return {
    id: `dynamic-${normalizeGeoToken(cleanState).replace(/\s+/g, '-') || 'india'}`,
    authorityName,
    stateName: cleanState,
    portalUrl: '',
    portalDomain: '',
    searchQueryHint: `${cleanState} RERA official portal`,
    isDynamicFallback: true,
    limitedPublicDataDefault: false,
  };
}

/**
 * Picks the best official portal URL for a dynamically resolved state from grounded
 * search sources (preferring `.gov.in` or `rera` domains), falling back to a configured URL.
 *
 * @param authority - Resolved authority metadata.
 * @param sources - Grounded web sources returned by Google Search.
 * @param modelPortalUrl - Optional official portal URL reported by Gemini.
 * @returns Validated https:// official portal URL (or empty string if none exists).
 */
export function pickOfficialPortalUrl(
  authority: ResolvedReraAuthority,
  sources: GroundedSource[],
  modelPortalUrl?: string
): string {
  logFunctionCall('pickOfficialPortalUrl', {
    authorityName: authority.authorityName,
    sourceCount: sources.length,
  });

  if (authority.portalUrl) {
    return authority.portalUrl;
  }

  const isGovReraUrl = (url: string): boolean => {
    try {
      const host = new URL(url).hostname.toLowerCase();
      return (host.includes('rera') && host.endsWith('.gov.in')) || host.includes('rera.');
    } catch {
      return false;
    }
  };

  if (modelPortalUrl && /^https?:\/\//i.test(modelPortalUrl.trim()) && isGovReraUrl(modelPortalUrl)) {
    return modelPortalUrl.trim();
  }

  const matchedSource = sources.find((src) => isGovReraUrl(src.url));
  if (matchedSource) {
    return matchedSource.url;
  }

  if (modelPortalUrl && /^https?:\/\//i.test(modelPortalUrl.trim())) {
    return modelPortalUrl.trim();
  }

  return '';
}

/**
 * Ensures the checked state's official RERA authority portal is always linked as a source
 * in the Trust Report without creating duplicate links.
 *
 * @param sources - Deduplicated grounded web sources from search.
 * @param authorityName - Checked RERA authority name (e.g. "MahaRERA", "HRERA Gurugram").
 * @param portalUrl - Official portal URL to include if valid and not already present.
 * @returns Updated list of GroundedSource items with the official portal linked.
 */
export function ensureOfficialPortalSource(
  sources: GroundedSource[],
  authorityName: string,
  portalUrl: string
): GroundedSource[] {
  logFunctionCall('ensureOfficialPortalSource', {
    authorityName,
    hasPortalUrl: Boolean(portalUrl),
    existingCount: sources.length,
  });

  const cleanPortalUrl = portalUrl.trim();
  if (!/^https?:\/\//i.test(cleanPortalUrl)) {
    return sources;
  }

  let portalHost = '';
  try {
    portalHost = new URL(cleanPortalUrl).hostname.replace(/^www\./, '').toLowerCase();
  } catch {
    return sources;
  }

  const alreadyHasPortal = sources.some((src) => {
    try {
      const host = new URL(src.url).hostname.replace(/^www\./, '').toLowerCase();
      return host === portalHost;
    } catch {
      return false;
    }
  });

  if (alreadyHasPortal) {
    return sources;
  }

  const officialEntry: GroundedSource = {
    title: `${authorityName} Official Portal`,
    url: cleanPortalUrl,
  };

  return [officialEntry, ...sources].slice(0, 9);
}
