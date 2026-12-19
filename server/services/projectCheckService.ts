/**
 * Feature: All-India RERA Project Discovery, Fact Extraction & Deterministic Trust Score Service
 *
 * This backend service verifies any real-estate project, builder, or RERA registration
 * number anywhere in India without requiring the user to pick a state first, using a
 * strict two-layer Trust Score architecture:
 *
 * 1. 7-Day Cache Lookup: Returns identical cached reports for the same project within 7 days.
 * 2. Direct RERA Prefix Fast-Path & Stage 1 Discovery: Automatically detects the state RERA
 *    authority from RERA ID prefixes or Google Search city/state discovery (with multi-city
 *    disambiguation cards when a name exists in multiple cities).
 * 3. Stage 2 — FACT EXTRACTION ONLY (Gemini + Google Search Grounding):
 *    Gemini extracts strictly factual JSON fields (`rera_status`, `stage`, `oc_received`,
 *    `oc_date`, `promised_possession`, `delay_months`, `complaints_total`, `complaints_pending`,
 *    `developer_insolvency`, `compliance_filings_ok`, `sources: [{ fact, url, is_official }]`)
 *    preferring official sources (state RERA portal, developer's official site, court & NCLT
 *    records). Gemini NEVER decides or outputs a Trust Score or Safe/Check/Risky label.
 * 4. Pure Deterministic Scoring (TypeScript — Zero AI):
 *    `computeProjectTrustScore()` computes the exact 0–98 score, Confidence (`high`/`medium`/`low`),
 *    Safe/Check/Risky (or `"Not enough verified data"`), and per-factor "Why this score" breakdown.
 *
 * Use Cases:
 * 1. Ready Project with OC (e.g. "DLF The Camellias, Gurugram") -> High confidence, 90+ Safe.
 * 2. Under-Construction Project (e.g. "ATS Destinaire, Greater Noida West") -> Exact stage & delay points.
 * 3. Delayed / Troubled Project (e.g. "Jaypee Greens Wish Town, Noida") -> Delay, complaint & insolvency penalties.
 * 4. Multi-City Name Collision -> Tappable disambiguation cards before generating the report.
 */

import { APP_CONFIG } from '../../src/config/appConfig.ts';
import { buildLanguagePromptInstruction } from '../../src/config/languages.ts';
import type {
  AppLanguage,
  ComputedTrustScore,
  ExtractedProjectFacts,
  GroundedSource,
  ProjectCheckResponse,
  ProjectDisambiguationCandidate,
  ProjectTrustReport,
} from '../../src/types/rera.ts';
import { logFunctionCall } from '../../src/utils/logger.ts';
import {
  extractJsonFromModelText,
  parseProjectDiscoveryResponse,
} from '../../src/utils/reportParser.ts';
import {
  detectReraAuthorityFromNumber,
  ensureOfficialPortalSource,
  pickOfficialPortalUrl,
  resolveReraAuthorityForLocation,
  type ResolvedReraAuthority,
} from '../../src/utils/reraAuthorityResolver.ts';
import {
  computeProjectTrustScore,
  normalizeExtractedProjectFacts,
} from '../../src/utils/trustScoreEngine.ts';
import { runLoggedInteraction } from './geminiClient.ts';
import {
  buildProjectCacheKeys,
  getCachedProjectReport,
  setCachedProjectReport,
} from './projectCacheService.ts';

export interface SelectedProjectCandidateInput {
  projectName: string;
  builderName?: string;
  city: string;
  state: string;
}

export interface CheckIndiaProjectParams {
  query: string;
  language: AppLanguage;
  selectedCandidate?: SelectedProjectCandidateInput;
}

/**
 * Coerces an unknown JSON value into a non-empty string with fallback.
 */
function toNonEmptyString(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.trim() ? value.trim() : fallback;
}

/**
 * Coerces an unknown JSON field into a clean string array of non-empty items.
 */
function toStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter(Boolean);
}

/**
 * Merges Gemini grounding step citations with URLs found in extracted factual sources.
 */
function buildMergedReportSources(
  groundingSources: GroundedSource[],
  facts: ExtractedProjectFacts,
  authority: ResolvedReraAuthority,
  modelAuthorityUrl?: string
): { reraAuthorityUrl: string; sources: GroundedSource[] } {
  const byUrl = new Map<string, GroundedSource>();

  for (const src of groundingSources) {
    if (/^https?:\/\//i.test(src.url) && !byUrl.has(src.url)) {
      byUrl.set(src.url, src);
    }
  }

  for (const factSrc of facts.sources) {
    if (/^https?:\/\//i.test(factSrc.url) && !byUrl.has(factSrc.url)) {
      let hostLabel = factSrc.url;
      try {
        hostLabel = new URL(factSrc.url).hostname.replace(/^www\./, '');
      } catch {
        // keep url
      }
      byUrl.set(factSrc.url, {
        title: hostLabel,
        url: factSrc.url,
      });
    }
  }

  const merged = Array.from(byUrl.values()).slice(0, 10);
  const reraAuthorityUrl = pickOfficialPortalUrl(authority, merged, modelAuthorityUrl);
  const finalSources = ensureOfficialPortalSource(
    merged,
    authority.authorityName,
    reraAuthorityUrl
  );

  return { reraAuthorityUrl, sources: finalSources };
}

/**
 * Runs Stage 1 Google Search discovery to determine which Indian city and state a queried
 * real-estate project belongs to, detecting multi-city collisions when applicable.
 *
 * @param query - Raw project name or builder query entered by the buyer.
 * @returns Parsed discovery outcome indicating single match, multiple cities, or not found.
 */
async function discoverProjectCityAndState(query: string): Promise<{
  status: 'single' | 'multiple' | 'not_found';
  candidates: ProjectDisambiguationCandidate[];
}> {
  logFunctionCall('discoverProjectCityAndState', { query });

  const systemInstruction = [
    'You are an Indian real-estate location resolver using Google Search.',
    'Given a project name or builder query in India, find which Indian city and state the residential or commercial real-estate project is located in.',
    'Rules:',
    '1. ALWAYS use Google Search to check real Indian real-estate projects matching the query.',
    '2. If the query already specifies a city (e.g. "DLF The Camellias, Gurugram" or "Jaypee Greens Wish Town, Noida") OR clearly refers to ONE well-known project in a single metro area, return ONLY that single best match in `matches`.',
    '3. ONLY return multiple items in `matches` (up to 5) if genuinely different projects with the exact queried name exist in MORE THAN ONE distinct Indian city and no city was specified.',
    '4. If the query does not match any real Indian property project, return { "matches": [] }.',
    '5. Never invent a project, builder, city, or state.',
    'Return ONLY a valid JSON object with exact shape:',
    '{ "matches": [{ "projectName": string, "builderName": string, "city": string, "state": string }] }',
  ].join('\n');

  const prompt = `Find the Indian city, state, and builder for this real-estate project query: "${query}"`;

  const result = await runLoggedInteraction({
    operation: 'discoverProjectCityAndState',
    model: APP_CONFIG.ai.models.projectCheck,
    input: prompt,
    systemInstruction,
    thinkingLevel: APP_CONFIG.ai.thinkingLevels.projectCheck,
    useGoogleSearch: true,
  });

  return parseProjectDiscoveryResponse(result.outputText, query);
}

/**
 * Builds a clean, plain-language headline directly from the deterministic Trust Score result
 * (never invented by Gemini).
 */
function buildDeterministicHeadline(
  trustScore: ComputedTrustScore,
  facts: ExtractedProjectFacts,
  language: AppLanguage
): string {
  const isHi = language === 'hi';
  if (facts.rera_status === 'revoked') {
    return isHi
      ? 'RERA रजिस्ट्रेशन रद्द — भुगतान से पहले गंभीर सावधानी बरतें'
      : 'RERA registration revoked — high caution advised';
  }
  if (trustScore.confidence === 'low' || trustScore.numericScore === null) {
    return isHi
      ? 'पर्याप्त सत्यापित आधिकारिक डेटा उपलब्ध नहीं है — सीधे RERA पोर्टल जांचें'
      : 'Not enough verified official data — verify directly on the state RERA portal';
  }
  if (trustScore.label === 'Safe') {
    return isHi
      ? `विश्वसनीय स्कोर ${trustScore.numericScore}/100 · मजबूत आधिकारिक रिकॉर्ड`
      : `Trust Score ${trustScore.numericScore}/100 · Strong verified official record`;
  }
  if (trustScore.label === 'Check') {
    return isHi
      ? `स्कोर ${trustScore.numericScore}/100 · भुगतान से पहले मुख्य बिंदुओं की जांच करें`
      : `Trust Score ${trustScore.numericScore}/100 · Verify key details before paying`;
  }
  return isHi
    ? `कम स्कोर ${trustScore.numericScore}/100 · गंभीर देरी या जोखिम के संकेत`
    : `Trust Score ${trustScore.numericScore}/100 · Significant risk or delay flags found`;
}

/**
 * Builds readable status strings for the 2x2 summary cards directly from extracted facts.
 */
function formatReraStatusText(facts: ExtractedProjectFacts, language: AppLanguage): string {
  const isHi = language === 'hi';
  switch (facts.rera_status) {
    case 'active':
      return isHi ? 'सक्रिय (Active RERA)' : 'Active RERA Registration';
    case 'not_required_pre_rera':
      return isHi ? 'प्री-RERA पूर्ण प्रोजेक्ट (छूट)' : 'Pre-RERA Completed (Not Required)';
    case 'expired':
      return isHi ? 'समाप्त / लैप्स (Expired)' : 'Expired / Lapsed RERA';
    case 'revoked':
      return isHi ? 'रद्द (Revoked)' : 'Revoked RERA Registration';
    default:
      return isHi
        ? 'कोई RERA रजिस्ट्रेशन नहीं मिला'
        : 'No RERA registration found';
  }
}

/**
 * Formats the possession-vs-today card directly from extracted factual fields.
 */
function formatPossessionVsToday(facts: ExtractedProjectFacts, language: AppLanguage): string {
  const isHi = language === 'hi';
  if (facts.stage === 'ready_with_oc' || facts.oc_received === true) {
    if (facts.oc_date) {
      return isHi
        ? `तैयार · OC प्राप्त (${facts.oc_date})`
        : `Ready to move · OC received (${facts.oc_date})`;
    }
    return isHi ? 'तैयार · OC प्राप्त' : 'Ready to move · OC received';
  }
  if (facts.stage === 'under_construction') {
    if (facts.delay_months === null) {
      return isHi
        ? 'निर्माणाधीन · देरी की आधिकारिक पुष्टि नहीं'
        : 'Under construction · Delay unverified';
    }
    if (facts.delay_months <= 0) {
      return isHi ? 'निर्माणाधीन · समय पर (0 माह देरी)' : 'Under construction · On schedule (0 mo delay)';
    }
    return isHi
      ? `निर्माणाधीन · लगभग ${facts.delay_months} माह की देरी`
      : `Under construction · ~${facts.delay_months} months delayed`;
  }
  return isHi ? 'सार्वजनिक स्रोतों में उपलब्ध नहीं' : 'Not publicly available';
}

/**
 * Runs Stage 2 Google-Search-grounded FACT EXTRACTION ONLY (no AI scoring), then computes
 * the Trust Score deterministically in pure TypeScript.
 *
 * @param params - Query, language, target city/state, resolved authority, and optional hints.
 * @returns Complete ProjectTrustReport containing both `extractedFacts` and deterministic `trustScore`.
 */
async function extractFactsAndScoreProject(params: {
  query: string;
  language: AppLanguage;
  projectNameHint?: string;
  builderNameHint?: string;
  city: string;
  state: string;
  authority: ResolvedReraAuthority;
  directReraNumber?: string;
}): Promise<ProjectTrustReport> {
  logFunctionCall('extractFactsAndScoreProject', {
    query: params.query,
    city: params.city,
    state: params.state,
    authorityName: params.authority.authorityName,
    hasDirectReraNumber: Boolean(params.directReraNumber),
    language: params.language,
  });

  const todayIso = new Date().toISOString().slice(0, 10);
  const langRule = buildLanguagePromptInstruction(params.language);

  const authoritySearchDirective = params.authority.isDynamicFallback
    ? `Search Google for "${params.authority.stateName} RERA official portal", then inspect that official portal, the developer's official website, and official NCLT / IBBI / court records.`
    : `Search specifically on ${params.authority.authorityName} (${params.authority.portalUrl}, domain: ${params.authority.portalDomain}), the developer's official website, DTCP / local authority OC records, and official NCLT / IBBI / court / BSE / NSE records.`;

  const systemInstruction = [
    `You are a strict Indian real-estate FACT EXTRACTOR using Google Search for ${params.authority.authorityName} (${params.state}).`,
    `Today's date is ${todayIso}.`,
    'CRITICAL RULE: Extract ONLY verifiable facts. NEVER compute, decide, or output any numeric Trust Score or Safe/Check/Risky label.',
    authoritySearchDirective,
    'PREFER OFFICIAL SOURCES FOR EVERY ONE OF THE 5 FACT AREAS:',
    '1. legal_status: State RERA portal (e.g. haryanarera.gov.in, up-rera.in, maharera.mahaonline.gov.in) or official DTCP/authority pre-RERA completion record.',
    '2. completion: State RERA portal completion/possession schedule, DTCP / municipal Occupation Certificate (OC) record, or the developer\'s official project website / statutory investor filing.',
    '3. complaints: State RERA complaint / order portal, eCourts / Supreme Court / Consumer Forum official records.',
    '4. builder_record: NCLT (nclt.gov.in), IBBI (ibbi.gov.in), MCA, BSE/NSE listed-company filings, or developer\'s official corporate disclosure (verify whether the developer is or has been under NCLT CIRP insolvency).',
    '5. compliance: State RERA quarterly progress report (QPR) / compliance filings, or OC completion status on official portal/developer site.',
    'STRICT ANTI-HALLUCINATION RULES:',
    '- Use null when a fact is genuinely not found in public records. NEVER guess or invent a RERA number, OC date, delay_months, or complaint count.',
    '- However, when official records DO confirm a clean fact (for example, a listed blue-chip developer like DLF Limited or Godrej Properties has NO NCLT insolvency proceedings -> developer_insolvency: false; or a completed project with verified OC received -> stage: "ready_with_oc", oc_received: true, compliance_filings_ok: true; or official RERA portal shows 0 pending complaints -> complaints_pending: 0), report that verified boolean/number clearly with its official URL in `sources`.',
    '- For under-construction projects where the original promised possession date is already in the past relative to today (' +
      todayIso +
      '), calculate `delay_months` as the positive integer number of months delayed; if the promised possession is still in the future and construction is on schedule, set `delay_months: 0`.',
    '- For EVERY verified fact area, include at least one entry in `sources` with `"fact"` set to one of `"legal_status"`, `"completion"`, `"complaints"`, `"builder_record"`, or `"compliance"`, the exact `https://...` URL you found, and `"is_official": true` ONLY for official government/RERA/court/NCLT/IBBI/BSE/NSE/developer-official websites (and `false` for news or property portals like 99acres/magicbricks/housing).',
    langRule,
    'Return ONLY a single valid JSON object (no markdown commentary outside JSON) with these EXACT keys:',
    '{',
    '  "project_name": string | null,',
    '  "developer": string | null,',
    '  "state": string | null,',
    '  "detected_city": string | null,',
    '  "location_area": string | null,',
    '  "rera_number": string | null,',
    '  "rera_status": "active" | "expired" | "revoked" | "not_required_pre_rera" | "unknown",',
    '  "stage": "ready_with_oc" | "under_construction" | "unknown",',
    '  "oc_received": true | false | null,',
    '  "oc_date": string | null,',
    '  "promised_possession": string | null,',
    '  "delay_months": number | null,',
    '  "complaints_total": number | null,',
    '  "complaints_pending": number | null,',
    '  "developer_insolvency": true | false | null,',
    '  "compliance_filings_ok": true | false | null,',
    '  "sources": [{ "fact": "legal_status" | "completion" | "complaints" | "builder_record" | "compliance", "url": string, "is_official": boolean }],',
    '  "portal_public_data_limited": boolean,',
    '  "portal_data_note": string | null,',
    '  "rera_authority_url": string | null,',
    '  "summary": string,',
    '  "builder_track_record": string,',
    '  "complaints_highlights": string[],',
    '  "red_flags": string[],',
    '  "questions_for_builder": string[]',
    '}',
  ].join('\n');

  const targetDescription = [
    params.projectNameHint ? `Project: ${params.projectNameHint}` : `Query: ${params.query}`,
    params.builderNameHint ? `Builder: ${params.builderNameHint}` : '',
    params.directReraNumber ? `RERA Number: ${params.directReraNumber}` : '',
    params.city && params.city !== 'India' ? `City: ${params.city}` : '',
    params.state && params.state !== 'India' ? `State: ${params.state}` : '',
    `Official RERA Authority: ${params.authority.authorityName}${params.authority.portalUrl ? ` (${params.authority.portalUrl})` : ''}`,
  ]
    .filter(Boolean)
    .join(' | ');

  const prompt = `Search official RERA (${params.authority.authorityName}), developer official site, DTCP/OC, and court/NCLT records for: ${targetDescription}. Extract strict factual JSON ONLY (do not score).`;

  const result = await runLoggedInteraction({
    operation: 'extractProjectFacts',
    model: APP_CONFIG.ai.models.projectCheck,
    input: prompt,
    systemInstruction,
    thinkingLevel: APP_CONFIG.ai.thinkingLevels.projectCheck,
    useGoogleSearch: true,
  });

  const parsed = extractJsonFromModelText(result.outputText);
  if (!parsed) {
    // Fail instead of caching an empty report for 7 days.
    throw new Error(
      params.language === 'hi'
        ? 'प्रोजेक्ट की जानकारी पूरी नहीं मिल सकी। कृपया फिर कोशिश करें।'
        : 'Could not read the project details this time. Please try again.'
    );
  }
  const facts = normalizeExtractedProjectFacts(parsed, result.sources, {
    authorityDomain: params.authority.portalDomain,
  });

  // Backfill known city/state hints if model left them null
  if (!facts.state && params.state && params.state !== 'India') {
    facts.state = params.state;
  }
  if (!facts.project_name) {
    facts.project_name = params.projectNameHint || params.query;
  }
  if (!facts.developer && params.builderNameHint) {
    facts.developer = params.builderNameHint;
  }

  // Merge grounding sources & official authority URL
  const modelAuthorityUrl =
    typeof parsed.rera_authority_url === 'string' ? parsed.rera_authority_url.trim() : undefined;
  const { reraAuthorityUrl, sources: finalSources } = buildMergedReportSources(
    result.sources,
    facts,
    params.authority,
    modelAuthorityUrl
  );

  // PURE DETERMINISTIC TYPESCRIPT SCORING (ZERO AI)
  const trustScore = computeProjectTrustScore(facts, {
    authorityDomain: params.authority.portalDomain,
    fallbackSources: result.sources,
  });

  const detectedCity = toNonEmptyString(
    parsed.detected_city,
    params.city || params.authority.defaultCity || 'India'
  );
  const detectedState = facts.state || params.state || params.authority.stateName || 'India';

  const reraRegistrationFound =
    facts.rera_status === 'active' ||
    facts.rera_status === 'expired' ||
    facts.rera_status === 'not_required_pre_rera';

  const portalPublicDataLimited =
    typeof parsed.portal_public_data_limited === 'boolean'
      ? parsed.portal_public_data_limited
      : Boolean(params.authority.limitedPublicDataDefault && trustScore.confidence === 'low');

  const portalDataNote =
    typeof parsed.portal_data_note === 'string' && parsed.portal_data_note.trim()
      ? parsed.portal_data_note.trim()
      : portalPublicDataLimited
        ? params.language === 'hi'
          ? `${params.authority.authorityName} पोर्टल ऑनलाइन सीमित सार्वजनिक विवरण दिखाता है। कृपया आधिकारिक पोर्टल पर सीधे जांचें।`
          : `${params.authority.authorityName} publishes limited public data online. Verify directly on the official portal and ask the builder for the original certificate.`
        : undefined;

  const isHi = params.language === 'hi';
  const notFound = isHi
    ? 'सार्वजनिक स्रोतों में उपलब्ध नहीं'
    : 'Not publicly available';

  const locationFallback =
    detectedCity !== 'India' && detectedState !== 'India' && detectedCity !== detectedState
      ? `${detectedCity}, ${detectedState}`
      : detectedState;

  const parsedRedFlags = toStringArray(parsed.red_flags);
  const noReraFlag = isHi
    ? `${params.authority.authorityName} पर सक्रिय RERA रजिस्ट्रेशन की पुष्टि नहीं हो सकी। भुगतान से पहले मूल प्रमाणपत्र जांचें।`
    : `No active RERA registration confirmed on ${params.authority.authorityName}. Verify an official registration certificate before paying.`;

  const finalRedFlags =
    !reraRegistrationFound && !parsedRedFlags.some((f) => /no rera|not registered|revoked/i.test(f))
      ? [noReraFlag, ...parsedRedFlags]
      : parsedRedFlags;

  const parsedQuestions = toStringArray(parsed.questions_for_builder);
  const defaultQuestions = isHi
    ? [
        `कृपया आधिकारिक ${params.authority.authorityName} रजिस्ट्रेशन सर्टिफिकेट और ताज़ा तिमाही प्रगति रिपोर्ट दिखाएँ।`,
        'पज़ेशन में देरी होने पर RERA नियमों के अनुसार ब्याज कैसे दिया जाएगा?',
        'क्या इस टावर का नक्शा, OC/CC और भूमि स्वामित्व पूरी तरह क्लियर है?',
      ]
    : [
        `Can you share the official ${params.authority.authorityName} registration certificate and latest quarterly progress filing?`,
        'What exact delay-interest clause applies if possession slips past the RERA date?',
        'Is the land title clear and are tower-specific sanction plans and OC/CC approved without pending dues?',
      ];

  const finalReraNumber =
    facts.rera_number ||
    (facts.rera_status === 'not_required_pre_rera'
      ? isHi
        ? 'प्री-RERA प्रोजेक्ट (छूट)'
        : 'Pre-RERA (Exempt)'
      : facts.rera_status === 'active'
        ? isHi
          ? 'पंजीकृत (पोर्टल पर टावर-वार RERA नंबर जांचें)'
          : 'Registered (verify tower-wise ID on portal)'
        : facts.rera_status === 'expired'
          ? isHi
            ? 'पंजीकरण समाप्त (पोर्टल पर जांचें)'
            : 'Registration expired (verify on portal)'
          : facts.rera_status === 'revoked'
            ? isHi
              ? 'RERA पंजीकरण रद्द'
              : 'Registration revoked'
            : isHi
              ? 'कोई RERA रजिस्ट्रेशन नहीं मिला'
              : 'No RERA registration found');

  return {
    id: `proj-${Date.now()}`,
    query: params.query,
    projectName: facts.project_name || params.projectNameHint || params.query,
    builderName: facts.developer || params.builderNameHint || notFound,
    location: toNonEmptyString(parsed.location_area, locationFallback),
    detectedCity,
    detectedState,
    reraAuthorityName: params.authority.authorityName,
    reraAuthorityUrl,
    reraRegistrationFound,
    portalPublicDataLimited,
    portalDataNote,
    score: trustScore.riskScore,
    scoreHeadline: buildDeterministicHeadline(trustScore, facts, params.language),
    summary: toNonEmptyString(
      parsed.summary,
      `${facts.project_name || params.query} (${locationFallback}) checked against ${params.authority.authorityName} and public official records.`
    ),
    reraStatus: formatReraStatusText(facts, params.language),
    reraNumber: finalReraNumber,
    promisedPossession: facts.promised_possession || (facts.oc_date ? `Completed (OC: ${facts.oc_date})` : notFound),
    possessionStatusVsToday: formatPossessionVsToday(facts, params.language),
    builderTrackRecord: toNonEmptyString(
      parsed.builder_track_record,
      facts.developer_insolvency === true
        ? 'NCLT / insolvency proceedings recorded for the developer.'
        : facts.developer_insolvency === false
          ? 'No active NCLT insolvency proceedings found against the developer.'
          : notFound
    ),
    complaintsAndNews: toStringArray(parsed.complaints_highlights),
    redFlags: finalRedFlags,
    questionsForBuilder: parsedQuestions.length > 0 ? parsedQuestions : defaultQuestions,
    sources: finalSources,
    extractedFacts: facts,
    trustScore,
    cached: false,
    checkedAt: new Date().toISOString(),
  };
}

/**
 * Main entry point for all-India Check a Project. Checks the 7-day cache first, automatically
 * detects the state RERA authority via ID prefix or Stage 1 Google Search discovery, returns
 * tappable disambiguation cards when multiple cities match, or extracts facts + computes the
 * deterministic Trust Score and caches the result for 7 days.
 *
 * @param params - Query string, active language, and optional selected multi-city candidate.
 * @returns ProjectCheckResponse (either 'disambiguate' with candidates or 'report').
 */
export async function checkIndiaReraProject(
  params: CheckIndiaProjectParams
): Promise<ProjectCheckResponse> {
  const trimmedQuery = params.query.trim();
  logFunctionCall('checkIndiaReraProject', {
    query: trimmedQuery,
    language: params.language,
    hasSelectedCandidate: Boolean(params.selectedCandidate),
  });

  // 0. Check 7-day cache immediately for exact query or selected candidate
  const initialCacheKeys = buildProjectCacheKeys({
    language: params.language,
    query: params.selectedCandidate ? undefined : trimmedQuery,
    projectName: params.selectedCandidate?.projectName,
    city: params.selectedCandidate?.city,
    state: params.selectedCandidate?.state,
  });
  const initialHit = getCachedProjectReport(initialCacheKeys);
  if (initialHit) {
    return { status: 'report', report: initialHit };
  }

  /**
   * Helper to persist a newly computed report under all canonical 7-day cache keys.
   */
  const cacheAndReturn = (report: ProjectTrustReport): ProjectCheckResponse => {
    const allKeys = buildProjectCacheKeys({
      language: params.language,
      // A chosen city must not answer the original ambiguous query for later visitors.
      query: params.selectedCandidate ? undefined : trimmedQuery,
      projectName: report.projectName,
      city: report.detectedCity,
      state: report.detectedState,
      reraNumber: report.extractedFacts?.rera_number ?? report.reraNumber,
    });
    setCachedProjectReport(allKeys, report);
    return { status: 'report', report };
  };

  // Path A: User selected a specific city/builder card after multi-city disambiguation
  if (params.selectedCandidate) {
    const { projectName, builderName, city, state } = params.selectedCandidate;
    const authority = resolveReraAuthorityForLocation(state, city);
    const report = await extractFactsAndScoreProject({
      query: trimmedQuery,
      language: params.language,
      projectNameHint: projectName,
      builderNameHint: builderName,
      city,
      state,
      authority,
    });
    return cacheAndReturn(report);
  }

  // Path B: Query contains a recognizable state RERA registration number prefix
  const directMatch = detectReraAuthorityFromNumber(trimmedQuery);
  if (directMatch) {
    const reraKeys = buildProjectCacheKeys({
      language: params.language,
      query: trimmedQuery,
      reraNumber: directMatch.matchedNumber,
    });
    const reraHit = getCachedProjectReport(reraKeys);
    if (reraHit) {
      return { status: 'report', report: reraHit };
    }

    const report = await extractFactsAndScoreProject({
      query: trimmedQuery,
      language: params.language,
      city: directMatch.authority.defaultCity || directMatch.authority.stateName,
      state: directMatch.authority.stateName,
      authority: directMatch.authority,
      directReraNumber: directMatch.matchedNumber,
    });
    return cacheAndReturn(report);
  }

  // Path C: Stage 1 Google Search discovery for city & state (and multi-city collision check)
  const discovery = await discoverProjectCityAndState(trimmedQuery);

  if (discovery.status === 'multiple' && discovery.candidates.length > 1) {
    return {
      status: 'disambiguate',
      query: trimmedQuery,
      candidates: discovery.candidates,
    };
  }

  if (discovery.status === 'single' && discovery.candidates.length === 1) {
    const chosen = discovery.candidates[0];
    const resolvedKeys = buildProjectCacheKeys({
      language: params.language,
      query: trimmedQuery,
      projectName: chosen.projectName,
      city: chosen.city,
      state: chosen.state,
    });
    const resolvedHit = getCachedProjectReport(resolvedKeys);
    if (resolvedHit) {
      return { status: 'report', report: resolvedHit };
    }

    const authority = resolveReraAuthorityForLocation(chosen.state, chosen.city);
    const report = await extractFactsAndScoreProject({
      query: trimmedQuery,
      language: params.language,
      projectNameHint: chosen.projectName,
      builderNameHint:
        chosen.builderName !== 'Builder not specified' ? chosen.builderName : undefined,
      city: chosen.city,
      state: chosen.state,
      authority,
    });
    return cacheAndReturn(report);
  }

  // Path D: No Indian project city matched — run direct fact extraction so unregistered projects
  // cleanly return Low confidence / No RERA registration found without inventing details.
  const fallbackAuthority = resolveReraAuthorityForLocation('India', 'India');
  const report = await extractFactsAndScoreProject({
    query: trimmedQuery,
    language: params.language,
    city: 'India',
    state: 'India',
    authority: fallbackAuthority,
  });

  return cacheAndReturn(report);
}
