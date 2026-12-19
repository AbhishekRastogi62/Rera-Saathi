/**
 * Feature: Pure Deterministic Project Trust Score Engine (Zero AI Scoring)
 *
 * This module computes RERA Saathi's 0–98 Project Trust Score strictly in pure,
 * unit-tested TypeScript from structured factual JSON extracted by Gemini Search
 * grounding. Gemini NEVER decides or influences the numeric score, confidence tier,
 * or Safe / Check / Risky label.
 *
 * Scoring Weights (Total 100, null factors omitted & rescaled to 100, capped at 98):
 * 1. Legal status (25): active or not_required_pre_rera = 25, expired = 8, revoked = 0.
 * 2. Completion (25): ready_with_oc = 25; under construction: on time (<=0 mo) = 18,
 *    delay < 6 mo = 12, 6 to 24 mo = 6, > 24 mo = 0.
 * 3. Complaints (20): 0 = 20, all resolved = 16, 1–5 pending = 10, > 5 pending = 0.
 * 4. Builder record (15): no insolvency = 15, insolvency = 0.
 * 5. Compliance (15): ok or ready_with_oc = 15, not ok = 5.
 *
 * Confidence & Display Rules:
 * - High: >= 4 of the 5 factors backed by verified official sources.
 * - Medium: 2 or 3 of the 5 factors backed by verified official sources.
 * - Low: 0 or 1 factors backed by official sources -> numericScore is strictly null
 *   (rendered as "—") with label "Not enough verified data" and an explicit list of
 *   missing / unverified facts.
 * - Labels (when High or Medium): >= 85 Safe, 60–84 Check, < 60 Risky.
 *
 * Use Cases:
 * 1. Deterministic Trust Scoring: Guarantee identical scores for identical facts.
 * 2. Official Source Auditing: Independently verify whether a source URL is an official
 *    RERA/government/court/NCLT/official-developer source vs a third-party aggregator.
 * 3. Transparent "Why this score" Breakdown: Emit per-factor points, details, and source links.
 */

import { APP_CONFIG } from '../config/appConfig.ts';
import type {
  ComputedTrustScore,
  ExtractedFactSource,
  ExtractedProjectFacts,
  GroundedSource,
  ProjectCompletionStageFact,
  ReraRegistrationStatusFact,
  RiskScore,
  TrustScoreConfidence,
  TrustScoreFactorBreakdown,
  TrustScoreFactorId,
  TrustScoreLabel,
} from '../types/rera.ts';
import { logFunctionCall } from './logger.ts';

/** Third-party real-estate aggregators, news portals, and forums that can NEVER be official. */
const THIRD_PARTY_DOMAINS = [
  'magicbricks.com',
  '99acres.com',
  'housing.com',
  'nobroker.in',
  'squareyards.com',
  'commonfloor.com',
  'proptiger.com',
  'makaan.com',
  'roofandfloor.com',
  'quikr.com',
  'olx.in',
  'indiaproperty.com',
  'rerafiling.com',
  'wikipedia.org',
  'reddit.com',
  'quora.com',
  'youtube.com',
  'facebook.com',
  'instagram.com',
  'linkedin.com',
  'x.com',
  'twitter.com',
  'moneycontrol.com',
  'economictimes.indiatimes.com',
  'indiatimes.com',
  'hindustantimes.com',
  'livemint.com',
  'ndtv.com',
  'indianexpress.com',
  'business-standard.com',
  'financialexpress.com',
  'cnbctv18.com',
  'news18.com',
  'thehindu.com',
  'businesstoday.in',
  'zeebiz.com',
  'barandbench.com',
  'livelaw.in',
  'realtyplusmag.com',
  'rprealtyplus.com',
  'constructionweekonline.in',
  'homznspace.com',
  'propstory.com',
  'propsoch.com',
  'ghar.tv',
  'investoxpert.com',
  'luxuryresidences.in',
  'justdial.com',
  'sulekha.com',
  'zaubacorp.com',
  'tofler.in',
  'mouthshut.com',
  'trustpilot.com',
  'indiankanoon.org',
];

/** Official Indian RERA, statutory, urban-authority, court, NCLT, IBBI, and exchange domains. */
const OFFICIAL_PUBLIC_DOMAINS = [
  'up-rera.in',
  'haryanarera.gov.in',
  'tcpharyana.gov.in',
  'nclt.gov.in',
  'nclat.nic.in',
  'ibbi.gov.in',
  'ecourts.gov.in',
  'sci.gov.in',
  'mca.gov.in',
  'sebi.gov.in',
  'bseindia.com',
  'nseindia.com',
  'noidaauthorityonline.in',
  'greaternoidaauthority.in',
  'gnida.in',
  'yamunaexpresswayauthority.com',
  'ldaonline.co.in',
  'dda.gov.in',
  'maharera.mahaonline.gov.in',
  'maharera.maharashtra.gov.in',
  'rera.karnataka.gov.in',
  'rera.delhi.gov.in',
  'rera.wb.gov.in',
  'rera.tn.gov.in',
  'rera.telangana.gov.in',
  'rera.ap.gov.in',
  'gujrera.gujarat.gov.in',
  'rera.rajasthan.gov.in',
  'rera.mp.gov.in',
  'rera.punjab.gov.in',
  'rera.kerala.gov.in',
  'rera.goa.gov.in',
  'rera.odisha.gov.in',
  'rera.bihar.gov.in',
  'upbhulekh.gov.in',
];

/** Verified official corporate websites of major Indian real-estate developers. */
const KNOWN_DEVELOPER_DOMAINS = [
  'dlf.in',
  'dlfhomes.co.in',
  'godrejproperties.com',
  'lodhagroup.in',
  'macrotechdevelopers.com',
  'm3mindia.com',
  'gaursonsindia.com',
  'atsgreens.com',
  'sobha.com',
  'prestigeconstructions.com',
  'brigadegroup.com',
  'oberoirealty.com',
  'tatarealty.in',
  'tatahousing.in',
  'mahindralifespaces.com',
  'puravankara.com',
  'shapoorjipallonji.com',
  'hiranandani.com',
  'jaypeegreens.com',
  'jalindia.com',
  'supertechlimited.com',
  'mahagunindia.com',
  'acegroupindia.com',
  'eldecogroup.com',
  'kalpataru.com',
  'rustomjee.com',
  'piramalrealty.com',
  'birlaestates.com',
  'adanirealty.com',
  'emaar-india.com',
  'emaarindia.com',
  'centralpark.in',
  'experion.co',
  'signatureglobal.in',
  'smartworlddevelopers.com',
  'maxestates.in',
  'anantrajlimited.com',
  'omaxe.com',
  'bptp.com',
  'vatikagroup.com',
  'unitechgroup.com',
  'nbccindia.in',
  'amrapali.in',
  'surakshagroup.com',
  'jaypeeinfratech.com',
];

const GENERIC_DEVELOPER_WORDS = new Set([
  'limited',
  'ltd',
  'pvt',
  'private',
  'india',
  'real',
  'estate',
  'estates',
  'realty',
  'developers',
  'developer',
  'builders',
  'builder',
  'infra',
  'infratech',
  'infrastructure',
  'group',
  'homes',
  'housing',
  'properties',
  'property',
  'projects',
  'constructions',
  'construction',
  'ventures',
  'associates',
  'enterprises',
  'buildtech',
  'promoters',
]);

/**
 * Extracts a clean lowercase hostname without leading "www." from a URL or domain string.
 *
 * @param rawUrl - Full URL or domain string.
 * @returns Normalized hostname or empty string if unparseable.
 */
function extractHostname(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  try {
    const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    return new URL(withProto).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return '';
  }
}

/**
 * Checks whether a hostname matches a domain exactly or is a subdomain of it.
 *
 * @param host - Normalized lowercase hostname.
 * @param domain - Target domain suffix.
 * @returns True if exact match or subdomain match.
 */
function hostMatchesDomain(host: string, domain: string): boolean {
  const cleanDomain = domain.toLowerCase().replace(/^www\./, '');
  return host === cleanDomain || host.endsWith(`.${cleanDomain}`);
}

/**
 * Independently classifies whether a source URL belongs to an official authority, court,
 * NCLT, IBBI, stock exchange, or official developer domain versus a third-party site.
 *
 * @param url - Source URL string.
 * @param modelIsOfficial - Hint from Gemini extraction (never trusted blindly for aggregators).
 * @param options - Optional developer name, state RERA authority domain, or citation title.
 * @returns True only when the source is genuinely official.
 */
export function classifySourceOfficiality(
  url: string,
  modelIsOfficial: boolean,
  options?: {
    developerName?: string | null;
    authorityDomain?: string | null;
    sourceTitle?: string | null;
  }
): boolean {
  if (!url || !/^https?:\/\//i.test(url.trim())) {
    return false;
  }

  let host = extractHostname(url);
  if (!host) return false;

  // Handle Gemini Search grounding redirect links where the real domain is in the title
  if (
    host === 'vertexaisearch.cloud.google.com' &&
    options?.sourceTitle &&
    /[a-z0-9-]+\.[a-z]{2,}/i.test(options.sourceTitle)
  ) {
    const titleHost = extractHostname(options.sourceTitle);
    if (titleHost) {
      host = titleHost;
    }
  }

  // Hard-reject known third-party property portals, news sites, and aggregators
  if (THIRD_PARTY_DOMAINS.some((domain) => hostMatchesDomain(host, domain))) {
    return false;
  }

  // Government, judicial, RERA, and statutory domains are always official
  if (host.endsWith('.gov.in') || host.endsWith('.nic.in') || host.endsWith('.gov')) {
    return true;
  }

  if (OFFICIAL_PUBLIC_DOMAINS.some((domain) => hostMatchesDomain(host, domain))) {
    return true;
  }

  if (options?.authorityDomain && hostMatchesDomain(host, options.authorityDomain)) {
    return true;
  }

  if (KNOWN_DEVELOPER_DOMAINS.some((domain) => hostMatchesDomain(host, domain))) {
    return true;
  }

  // If the developer's distinctive name matches the hostname directly, treat as official developer site
  if (options?.developerName) {
    const tokens = options.developerName
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((token) => token.length >= 3 && !GENERIC_DEVELOPER_WORDS.has(token));

    const hostRoot = host.split('.')[0] ?? '';
    // Every other part of the name must be a generic company word, so a broker site such as
    // dlfinfo.com is not mistaken for the developer's own site.
    const isDeveloperHost = tokens.some((token) => {
      if (!hostRoot.includes(token)) return false;
      let rest = hostRoot;
      for (const word of [...tokens, ...GENERIC_DEVELOPER_WORDS, 'india']) {
        if (word.length >= 3) rest = rest.replace(word, '');
      }
      return rest.replace(/-/g, '') === '';
    });
    if (isDeveloperHost) {
      return true;
    }
  }

  // An unresolved Google redirect link falls through here: its real website is unknown.
  return false;
}

/**
 * Safely coerces an unknown JSON value into a trimmed non-empty string or null.
 */
function toNullableString(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (
    !trimmed ||
    /^(null|none|n\/a|na|unknown|not available|not found|not publicly available)$/i.test(trimmed)
  ) {
    return null;
  }
  return trimmed;
}

/**
 * Safely coerces an unknown JSON value into a strict boolean or null.
 */
function toNullableBoolean(value: unknown): boolean | null {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const lower = value.trim().toLowerCase();
    if (lower === 'true' || lower === 'yes') return true;
    if (lower === 'false' || lower === 'no') return false;
  }
  return null;
}

/**
 * Safely coerces an unknown JSON value into a finite number or null.
 */
function toNullableNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === 'string' && value.trim()) {
    const parsed = Number(value.trim());
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }
  return null;
}

/**
 * Normalizes `rera_status` strictly into the allowed union values.
 */
function normalizeReraStatus(value: unknown): ReraRegistrationStatusFact {
  if (typeof value !== 'string') return 'unknown';
  const normalized = value.trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (
    normalized === 'active' ||
    normalized === 'expired' ||
    normalized === 'revoked' ||
    normalized === 'not_required_pre_rera' ||
    normalized === 'unknown'
  ) {
    return normalized;
  }
  if (normalized === 'registered' || normalized === 'valid' || normalized === 'ongoing') {
    return 'active';
  }
  if (normalized === 'lapsed') {
    return 'expired';
  }
  if (normalized === 'cancelled' || normalized === 'canceled' || normalized === 'deregistered') {
    return 'revoked';
  }
  if (normalized.includes('pre_rera') || normalized.includes('not_required')) {
    return 'not_required_pre_rera';
  }
  return 'unknown';
}

/**
 * Normalizes `stage` strictly into the allowed union values.
 */
function normalizeStage(value: unknown, ocReceived: boolean | null): ProjectCompletionStageFact {
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase().replace(/[\s-]+/g, '_');
    if (
      normalized === 'ready_with_oc' ||
      normalized === 'under_construction' ||
      normalized === 'unknown'
    ) {
      return normalized;
    }
    if (normalized.includes('ready') && (ocReceived === true || normalized.includes('oc'))) {
      return 'ready_with_oc';
    }
    if (normalized.includes('construction') || normalized.includes('ongoing')) {
      return 'under_construction';
    }
  }
  if (ocReceived === true) {
    return 'ready_with_oc';
  }
  return 'unknown';
}

/**
 * Normalizes raw Gemini JSON fact-extraction output into a strict ExtractedProjectFacts object.
 * Missing or unverifiable values remain strictly `null` or `'unknown'` — never guessed.
 *
 * @param raw - Parsed JSON object returned by Gemini fact extraction.
 * @param groundingSources - Grounded URL citations collected from Gemini Search steps.
 * @param options - Optional state RERA authority domain for officiality verification.
 * @returns Clean, validated ExtractedProjectFacts object.
 */
export function normalizeExtractedProjectFacts(
  raw: Record<string, unknown>,
  groundingSources: GroundedSource[] = [],
  options?: { authorityDomain?: string | null }
): ExtractedProjectFacts {
  logFunctionCall('normalizeExtractedProjectFacts', {
    hasProjectName: Boolean(raw.project_name),
    sourceCount: Array.isArray(raw.sources) ? raw.sources.length : 0,
    groundingSourceCount: groundingSources.length,
  });

  const projectName = toNullableString(raw.project_name);
  const developer = toNullableString(raw.developer);
  const state = toNullableString(raw.state);
  const reraNumber = toNullableString(raw.rera_number);
  const reraStatus = normalizeReraStatus(raw.rera_status);
  const ocReceived = toNullableBoolean(raw.oc_received);
  const stage = normalizeStage(raw.stage, ocReceived);
  const ocDate = toNullableString(raw.oc_date);
  const promisedPossession = toNullableString(raw.promised_possession);
  const delayMonthsRaw = toNullableNumber(raw.delay_months);
  const delayMonths = delayMonthsRaw !== null ? Math.round(delayMonthsRaw) : null;

  const complaintsTotalRaw = toNullableNumber(raw.complaints_total);
  const complaintsTotal =
    complaintsTotalRaw !== null && complaintsTotalRaw >= 0 ? Math.round(complaintsTotalRaw) : null;

  const complaintsPendingRaw = toNullableNumber(raw.complaints_pending);
  const complaintsPending =
    complaintsPendingRaw !== null && complaintsPendingRaw >= 0
      ? Math.round(complaintsPendingRaw)
      : null;

  const developerInsolvency = toNullableBoolean(raw.developer_insolvency);
  const complianceFilingsOk = toNullableBoolean(raw.compliance_filings_ok);

  const groundingTitleByUrl = new Map<string, string>();
  for (const src of groundingSources) {
    if (src.url) {
      groundingTitleByUrl.set(src.url, src.title);
    }
  }

  const rawSources = Array.isArray(raw.sources) ? raw.sources : [];
  const normalizedSources: ExtractedFactSource[] = [];
  const seenKey = new Set<string>();

  for (const item of rawSources) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const fact = typeof rec.fact === 'string' ? rec.fact.trim() : '';
    const url = typeof rec.url === 'string' ? rec.url.trim() : '';
    if (!fact || !url || !/^https?:\/\//i.test(url)) continue;

    const dedupeKey = `${fact.toLowerCase()}::${url}`;
    if (seenKey.has(dedupeKey)) continue;
    seenKey.add(dedupeKey);

    const modelFlag = Boolean(rec.is_official);
    const titleHint = groundingTitleByUrl.get(url) ?? null;
    const isOfficial = classifySourceOfficiality(url, modelFlag, {
      developerName: developer,
      authorityDomain: options?.authorityDomain,
      sourceTitle: titleHint,
    });

    normalizedSources.push({
      fact,
      url,
      is_official: isOfficial,
    });
  }

  return {
    project_name: projectName,
    developer,
    state,
    rera_number: reraNumber,
    rera_status: reraStatus,
    stage,
    oc_received: ocReceived,
    oc_date: ocDate,
    promised_possession: promisedPossession,
    delay_months: delayMonths,
    complaints_total: complaintsTotal,
    complaints_pending: complaintsPending,
    developer_insolvency: developerInsolvency,
    compliance_filings_ok: complianceFilingsOk,
    sources: normalizedSources,
  };
}

/** Keywords mapping each extracted `sources[].fact` description to one of the 5 scoring factors. */
const FACTOR_KEYWORDS: Record<TrustScoreFactorId, RegExp> = {
  legal_status: /legal|rera_status|rera_number|rera|registration|pre_rera|revoked|expired/i,
  completion: /completion|stage|oc_received|oc_date|occupation|possession|delay|ready|handover/i,
  complaints: /complaint|order|grievance|case|litigation|dispute|recovery/i,
  builder_record: /builder|developer|insolvency|nclt|ibbi|cirp|bankrupt|promoter/i,
  compliance: /compliance|qpr|quarterly|filing|audit|oc_received|occupation|completion/i,
};

/**
 * Selects the strongest source citation for a given scoring factor, preferring official sources
 * first and falling back to third-party sources if no official source matched that factor.
 *
 * @param factorId - One of the 5 Trust Score factors.
 * @param sources - Normalized extracted fact sources.
 * @param fallbackSources - Grounded Search citations used only if factor-specific URLs are absent.
 * @param options - Developer name & state RERA authority domain for officiality checks.
 * @returns Best matching source metadata and officiality boolean.
 */
function selectSourceForFactor(
  factorId: TrustScoreFactorId,
  sources: ExtractedFactSource[],
  fallbackSources: GroundedSource[],
  options?: {
    developerName?: string | null;
    authorityDomain?: string | null;
    stageIsReadyWithOc?: boolean;
  }
): {
  sourceUrl?: string;
  sourceTitle?: string;
  isOfficial: boolean;
} {
  const matcher = FACTOR_KEYWORDS[factorId];
  const matched = sources.filter(
    (s) => s.fact.toLowerCase() === factorId || matcher.test(s.fact)
  );

  // Compliance inherits official completion/OC source when stage is ready_with_oc
  const candidates =
    matched.length > 0
      ? matched
      : factorId === 'compliance' && options?.stageIsReadyWithOc
        ? sources.filter(
            (s) =>
              s.fact.toLowerCase() === 'completion' || FACTOR_KEYWORDS.completion.test(s.fact)
          )
        : [];

  const titleByUrl = new Map<string, string>();
  for (const src of fallbackSources) {
    if (src.url && src.title) {
      titleByUrl.set(src.url, src.title);
    }
  }

  const officialMatch = candidates.find((c) => c.is_official);
  if (officialMatch) {
    return {
      sourceUrl: officialMatch.url,
      sourceTitle: titleByUrl.get(officialMatch.url) || formatReadableDomain(officialMatch.url),
      isOfficial: true,
    };
  }

  const firstMatch = candidates[0];
  if (firstMatch) {
    return {
      sourceUrl: firstMatch.url,
      sourceTitle: titleByUrl.get(firstMatch.url) || formatReadableDomain(firstMatch.url),
      isOfficial: firstMatch.is_official,
    };
  }

  // Check if any grounded source URL explicitly belongs to the right official category
  if (fallbackSources.length > 0) {
    for (const src of fallbackSources) {
      const isOff = classifySourceOfficiality(src.url, false, {
        developerName: options?.developerName,
        authorityDomain: options?.authorityDomain,
        sourceTitle: src.title,
      });
      const host = extractHostname(src.url);
      const titleLower = (src.title || '').toLowerCase();
      const matchesOfficialDomain =
        (factorId === 'legal_status' &&
          (host.includes('rera') || titleLower.includes('rera'))) ||
        (factorId === 'builder_record' &&
          (host.includes('nclt') ||
            host.includes('ibbi') ||
            host.includes('bse') ||
            host.includes('nse') ||
            titleLower.includes('nclt') ||
            titleLower.includes('ibbi'))) ||
        (factorId === 'complaints' &&
          (host.includes('rera') || host.includes('ecourts') || titleLower.includes('rera'))) ||
        (factorId === 'completion' &&
          (host.includes('rera') ||
            host.includes('tcp') ||
            isOff ||
            titleLower.includes('rera'))) ||
        (factorId === 'compliance' &&
          (host.includes('rera') ||
            titleLower.includes('rera') ||
            (Boolean(options?.stageIsReadyWithOc) && isOff)));

      if (isOff && matchesOfficialDomain) {
        return {
          sourceUrl: src.url,
          sourceTitle: src.title || formatReadableDomain(src.url),
          isOfficial: true,
        };
      }
    }
  }

  return { isOfficial: false };
}

/**
 * Formats a URL into a clean readable hostname label when no page title is provided.
 *
 * @param url - Full HTTP(S) URL.
 * @returns Readable domain name (e.g., "haryanarera.gov.in").
 */
function formatReadableDomain(url: string): string {
  const host = extractHostname(url);
  return host || url;
}

/**
 * Computes the deterministic 0–98 Project Trust Score, Confidence tier, Safe/Check/Risky
 * (or "Not enough verified data") label, and transparent 5-factor breakdown strictly in
 * TypeScript with zero AI judgment.
 *
 * @param facts - Strict ExtractedProjectFacts produced by Gemini Search fact extraction.
 * @param options - Optional authority domain and grounded sources for officiality lookup.
 * @returns ComputedTrustScore with deterministic numeric score, confidence, and breakdown.
 */
export function computeProjectTrustScore(
  facts: ExtractedProjectFacts,
  options?: {
    authorityDomain?: string | null;
    fallbackSources?: GroundedSource[];
  }
): ComputedTrustScore {
  logFunctionCall('computeProjectTrustScore', {
    projectName: facts.project_name,
    reraStatus: facts.rera_status,
    stage: facts.stage,
    delayMonths: facts.delay_months,
    complaintsTotal: facts.complaints_total,
    complaintsPending: facts.complaints_pending,
    developerInsolvency: facts.developer_insolvency,
    complianceFilingsOk: facts.compliance_filings_ok,
    sourceCount: facts.sources.length,
  });

  const weights = APP_CONFIG.trustScore.weights;
  const fallbackSources = options?.fallbackSources ?? [];

  // Re-verify officiality on every source defensively in case facts were constructed directly
  const verifiedSources: ExtractedFactSource[] = facts.sources.map((src) => ({
    ...src,
    is_official: classifySourceOfficiality(src.url, src.is_official, {
      developerName: facts.developer,
      authorityDomain: options?.authorityDomain,
    }),
  }));

  const isReadyWithOc = facts.stage === 'ready_with_oc' || facts.oc_received === true;

  // 1. Legal status (25 pts)
  let legalPoints: number | null = null;
  let legalDetail = 'RERA registration status not found in verified records.';
  if (facts.rera_status === 'active') {
    legalPoints = weights.legalStatus;
    legalDetail = facts.rera_number
      ? `Active RERA registration (${facts.rera_number})`
      : 'Active RERA registration verified';
  } else if (facts.rera_status === 'not_required_pre_rera') {
    legalPoints = weights.legalStatus;
    legalDetail = 'Pre-RERA completed project (RERA registration not required)';
  } else if (facts.rera_status === 'expired') {
    legalPoints = 8;
    legalDetail = facts.rera_number
      ? `RERA registration expired / lapsed (${facts.rera_number})`
      : 'RERA registration expired / lapsed';
  } else if (facts.rera_status === 'revoked') {
    legalPoints = 0;
    legalDetail = 'RERA registration revoked or cancelled';
  }
  const legalSource = selectSourceForFactor('legal_status', verifiedSources, fallbackSources, {
    developerName: facts.developer,
    authorityDomain: options?.authorityDomain,
  });

  // 2. Completion (25 pts)
  let completionPoints: number | null = null;
  let completionDetail = 'Completion stage or delay timeline not found.';
  if (isReadyWithOc) {
    completionPoints = weights.completion;
    completionDetail = facts.oc_date
      ? `Ready with Occupation Certificate (OC received: ${facts.oc_date})`
      : 'Ready to move with Occupation Certificate (OC received)';
  } else if (facts.stage === 'under_construction' && facts.delay_months !== null) {
    if (facts.delay_months <= 0) {
      completionPoints = 18;
      completionDetail = facts.promised_possession
        ? `Under construction · On schedule (promised: ${facts.promised_possession})`
        : 'Under construction · On schedule';
    } else if (facts.delay_months < 6) {
      completionPoints = 12;
      completionDetail = `Under construction · Delayed by ${facts.delay_months} month${facts.delay_months === 1 ? '' : 's'} (under 6 months)`;
    } else if (facts.delay_months <= 24) {
      completionPoints = 6;
      completionDetail = `Under construction · Delayed by ${facts.delay_months} months (6–24 months)`;
    } else {
      completionPoints = 0;
      completionDetail = `Under construction · Severely delayed by ${facts.delay_months} months (over 24 months)`;
    }
  }
  const completionSource = selectSourceForFactor('completion', verifiedSources, fallbackSources, {
    developerName: facts.developer,
    authorityDomain: options?.authorityDomain,
    stageIsReadyWithOc: isReadyWithOc,
  });

  // 3. Complaints (20 pts)
  let complaintsPoints: number | null = null;
  let complaintsDetail = 'Official RERA complaint counts not publicly available.';
  if (facts.complaints_total === 0) {
    complaintsPoints = weights.complaints;
    complaintsDetail = '0 complaints found on official RERA records';
  } else if (
    facts.complaints_pending === 0 &&
    facts.complaints_total !== null &&
    facts.complaints_total > 0
  ) {
    complaintsPoints = 16;
    complaintsDetail = `${facts.complaints_total} past complaint${facts.complaints_total === 1 ? '' : 's'} — all resolved (0 pending)`;
  } else if (facts.complaints_pending === 0 && facts.complaints_total === null) {
    complaintsPoints = 16;
    complaintsDetail = 'All recorded complaints resolved (0 pending)';
  } else if (
    facts.complaints_pending !== null &&
    facts.complaints_pending >= 1 &&
    facts.complaints_pending <= 5
  ) {
    complaintsPoints = 10;
    complaintsDetail =
      facts.complaints_total !== null
        ? `${facts.complaints_pending} pending out of ${facts.complaints_total} total complaints`
        : `${facts.complaints_pending} pending RERA complaint${facts.complaints_pending === 1 ? '' : 's'}`;
  } else if (facts.complaints_pending !== null && facts.complaints_pending > 5) {
    complaintsPoints = 0;
    complaintsDetail =
      facts.complaints_total !== null
        ? `${facts.complaints_pending} pending out of ${facts.complaints_total} total complaints (> 5 pending)`
        : `${facts.complaints_pending} pending RERA complaints (> 5 pending)`;
  }
  const complaintsSource = selectSourceForFactor('complaints', verifiedSources, fallbackSources, {
    developerName: facts.developer,
    authorityDomain: options?.authorityDomain,
  });

  // 4. Builder record (15 pts)
  let builderPoints: number | null = null;
  let builderDetail = 'Developer NCLT / insolvency record not verified.';
  if (facts.developer_insolvency === false) {
    builderPoints = weights.builderRecord;
    builderDetail = facts.developer
      ? `No insolvency or NCLT CIRP proceedings against ${facts.developer}`
      : 'No developer insolvency or NCLT proceedings found';
  } else if (facts.developer_insolvency === true) {
    builderPoints = 0;
    builderDetail = facts.developer
      ? `Active or historical NCLT insolvency proceedings involving ${facts.developer}`
      : 'Developer insolvency / NCLT proceedings found';
  }
  const builderSource = selectSourceForFactor('builder_record', verifiedSources, fallbackSources, {
    developerName: facts.developer,
    authorityDomain: options?.authorityDomain,
  });

  // 5. Compliance (15 pts)
  let compliancePoints: number | null = null;
  let complianceDetail = 'Quarterly RERA compliance filings not found.';
  if (facts.compliance_filings_ok === true || isReadyWithOc) {
    compliancePoints = weights.compliance;
    complianceDetail = isReadyWithOc
      ? 'Completed with OC (ongoing quarterly RERA filings no longer pending)'
      : 'Quarterly RERA progress & compliance filings are up to date';
  } else if (facts.compliance_filings_ok === false) {
    compliancePoints = 5;
    complianceDetail = 'Gaps or delays noted in RERA quarterly compliance filings';
  }
  const complianceSource = selectSourceForFactor('compliance', verifiedSources, fallbackSources, {
    developerName: facts.developer,
    authorityDomain: options?.authorityDomain,
    stageIsReadyWithOc: isReadyWithOc,
  });

  const factors: TrustScoreFactorBreakdown[] = [
    {
      id: 'legal_status',
      label: 'Legal status',
      earnedPoints: legalPoints,
      maxPoints: weights.legalStatus,
      included: legalPoints !== null,
      detail: legalDetail,
      sourceUrl: legalSource.sourceUrl,
      sourceTitle: legalSource.sourceTitle,
      isOfficial: legalSource.isOfficial,
    },
    {
      id: 'completion',
      label: 'Completion',
      earnedPoints: completionPoints,
      maxPoints: weights.completion,
      included: completionPoints !== null,
      detail: completionDetail,
      sourceUrl: completionSource.sourceUrl,
      sourceTitle: completionSource.sourceTitle,
      isOfficial: completionSource.isOfficial,
    },
    {
      id: 'complaints',
      label: 'Complaints',
      earnedPoints: complaintsPoints,
      maxPoints: weights.complaints,
      included: complaintsPoints !== null,
      detail: complaintsDetail,
      sourceUrl: complaintsSource.sourceUrl,
      sourceTitle: complaintsSource.sourceTitle,
      isOfficial: complaintsSource.isOfficial,
    },
    {
      id: 'builder_record',
      label: 'Builder record',
      earnedPoints: builderPoints,
      maxPoints: weights.builderRecord,
      included: builderPoints !== null,
      detail: builderDetail,
      sourceUrl: builderSource.sourceUrl,
      sourceTitle: builderSource.sourceTitle,
      isOfficial: builderSource.isOfficial,
    },
    {
      id: 'compliance',
      label: 'Compliance',
      earnedPoints: compliancePoints,
      maxPoints: weights.compliance,
      included: compliancePoints !== null,
      detail: complianceDetail,
      sourceUrl: complianceSource.sourceUrl,
      sourceTitle: complianceSource.sourceTitle,
      isOfficial: complianceSource.isOfficial,
    },
  ];

  // Omit null factors and rescale remaining earned points to 100, capped at 98
  const includedFactors = factors.filter((f) => f.included && f.earnedPoints !== null);
  const availableMax = includedFactors.reduce((sum, f) => sum + f.maxPoints, 0);
  const totalEarned = includedFactors.reduce((sum, f) => sum + (f.earnedPoints ?? 0), 0);

  const rawScaledScore =
    availableMax > 0 ? Math.round((totalEarned / availableMax) * 100) : null;
  // A project whose registration is unconfirmed or revoked must never be labelled Safe.
  const registrationConfirmed = legalPoints !== null && facts.rera_status !== 'revoked';
  const maxScore = registrationConfirmed
    ? APP_CONFIG.trustScore.maxScoreCap
    : APP_CONFIG.trustScore.safeMinScore - 1;
  const cappedScore = rawScaledScore !== null ? Math.min(maxScore, rawScaledScore) : null;

  // Confidence: count how many of the 5 factors have verified official sources
  const officialFactorCount = factors.filter((f) => f.included && f.isOfficial).length;
  let confidence: TrustScoreConfidence = 'low';
  if (
    availableMax > 0 &&
    officialFactorCount >= APP_CONFIG.trustScore.highConfidenceMinOfficialFactors
  ) {
    confidence = 'high';
  } else if (
    availableMax > 0 &&
    officialFactorCount >= APP_CONFIG.trustScore.mediumConfidenceMinOfficialFactors
  ) {
    confidence = 'medium';
  }

  // List every factor that is missing or lacks an official verified source
  const missingFactors: string[] = [];
  for (const factor of factors) {
    if (!factor.included) {
      missingFactors.push(`${factor.label} (data not found)`);
    } else if (!factor.isOfficial) {
      missingFactors.push(`${factor.label} (no official portal or developer source)`);
    }
  }

  let numericScore: number | null = cappedScore;
  let label: TrustScoreLabel = 'Not enough verified data';
  let riskScore: RiskScore = 'amber';

  if (confidence === 'low' || cappedScore === null) {
    numericScore = null;
    label = 'Not enough verified data';
    riskScore =
      facts.rera_status === 'revoked' || facts.developer_insolvency === true
        ? 'red'
        : 'amber';
  } else if (cappedScore >= APP_CONFIG.trustScore.safeMinScore) {
    label = 'Safe';
    riskScore = 'green';
  } else if (cappedScore >= APP_CONFIG.trustScore.checkMinScore) {
    label = 'Check';
    riskScore = 'amber';
  } else {
    label = 'Risky';
    riskScore = 'red';
  }

  return {
    numericScore,
    rawScaledScore,
    label,
    riskScore,
    confidence,
    officialFactorCount,
    includedFactorCount: includedFactors.length,
    missingFactors,
    factors,
  };
}
