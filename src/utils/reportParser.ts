/**
 * Feature: Grounded Gemini Response & Citation Parser
 *
 * This pure utility module parses structured JSON outputs returned by Gemini
 * Interactions API calls (including Google Search grounded responses and Vision
 * document analyses), extracts deduplicated web citations from `url_citation`
 * annotations on `model_output` steps, normalizes risk scores (`green` | `amber` | `red`),
 * and builds the default Uttar Pradesh plot verification checklist (UP Bhulekh,
 * approved building map, mutation record, and land-use conversion).
 *
 * Use Cases:
 * 1. Grounded Project Trust Reports: Convert raw model text + interaction steps into
 *    a typed ProjectTrustReport with guaranteed clickable source links.
 * 2. Grounded Plot Risk Reports: Convert raw model text + interaction steps into a
 *    typed PlotRiskReport enriched with UP Bhulekh and local-authority document checks.
 * 3. Agreement Vision Parsing: Safely parse multimodal document analysis responses
 *    highlighting risky clauses and key terms.
 */

import { APP_CONFIG } from '../config/appConfig.ts';
import type {
  AgreementAnalysisResult,
  AppLanguage,
  GroundedSource,
  PlotDocumentCheckItem,
  PlotRiskReport,
  ProjectDisambiguationCandidate,
  ProjectTrustReport,
  RiskScore,
} from '../types/rera.ts';
import { logFunctionCall } from './logger.ts';
import {
  ensureOfficialPortalSource,
  pickOfficialPortalUrl,
  resolveReraAuthorityForLocation,
  type ResolvedReraAuthority,
} from './reraAuthorityResolver.ts';

/**
 * Normalizes an arbitrary rating string returned by an LLM into a valid RiskScore.
 *
 * @param raw - Raw score string such as "GREEN", "Amber", "high risk", etc.
 * @returns Strictly typed 'green' | 'amber' | 'red' score.
 */
export function normalizeRiskScore(raw: unknown): RiskScore {
  logFunctionCall('normalizeRiskScore', { raw });
  const text = String(raw ?? '').trim().toLowerCase();
  if (text === 'green' || text.includes('low risk') || text.includes('safe')) {
    return 'green';
  }
  if (text === 'red' || text.includes('high') || text.includes('danger') || text.includes('unsafe')) {
    return 'red';
  }
  return 'amber';
}

/**
 * Extracts a JSON object from raw model output that may include markdown code fences
 * or conversational preamble/postscript text.
 *
 * @param rawText - Raw string from `interaction.output_text`.
 * @returns Parsed plain object or null if no valid JSON object could be recovered.
 */
export function extractJsonFromModelText(rawText: string): Record<string, unknown> | null {
  logFunctionCall('extractJsonFromModelText', { textLength: rawText.length });
  const trimmed = rawText.trim();
  if (!trimmed) return null;

  try {
    const direct = JSON.parse(trimmed);
    if (direct && typeof direct === 'object' && !Array.isArray(direct)) {
      return direct as Record<string, unknown>;
    }
  } catch {
    // Fall through to fenced / brace extraction
  }

  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch) {
    try {
      const parsed = JSON.parse(fenceMatch[1].trim());
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      // Fall through to outermost brace scan
    }
  }

  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    try {
      const candidate = trimmed.slice(firstBrace, lastBrace + 1);
      const parsed = JSON.parse(candidate);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      return null;
    }
  }

  return null;
}

/**
 * Extracts deduplicated web source citations from Gemini Interactions API `steps`
 * (covering both `model_output` `url_citation` annotations and `google_search_result`
 * steps) so every grounded answer displays verifiable clickable links.
 *
 * @param steps - Optional `interaction.steps` array returned by `ai.interactions.create()`.
 * @returns Deduplicated array of GroundedSource items with clean titles and http(s) URLs.
 */
export function extractGroundedSources(steps: unknown): GroundedSource[] {
  logFunctionCall('extractGroundedSources', {
    stepCount: Array.isArray(steps) ? steps.length : 0,
  });

  if (!Array.isArray(steps)) {
    return [];
  }

  const byUrl = new Map<string, GroundedSource>();

  const addCandidate = (rawUrl: unknown, rawTitle: unknown) => {
    if (typeof rawUrl !== 'string') return;
    const url = rawUrl.trim();
    if (!/^https?:\/\//i.test(url) || byUrl.has(url)) return;
    let fallbackHost = url;
    try {
      fallbackHost = new URL(url).hostname.replace(/^www\./, '');
    } catch {
      // keep url
    }
    byUrl.set(url, {
      url,
      title:
        typeof rawTitle === 'string' && rawTitle.trim()
          ? rawTitle.trim()
          : fallbackHost,
    });
  };

  for (const step of steps) {
    if (!step || typeof step !== 'object') continue;
    const typedStep = step as Record<string, unknown>;

    if (typedStep.type === 'google_search_result' && Array.isArray(typedStep.result)) {
      for (const entry of typedStep.result) {
        if (!entry || typeof entry !== 'object') continue;
        const typedEntry = entry as Record<string, unknown>;
        addCandidate(typedEntry.url, typedEntry.title);
      }
    }

    if (typedStep.type === 'model_output' && Array.isArray(typedStep.content)) {
      for (const block of typedStep.content) {
        if (!block || typeof block !== 'object') continue;
        const typedBlock = block as Record<string, unknown>;
        if (typedBlock.type === 'text' && Array.isArray(typedBlock.annotations)) {
          for (const ann of typedBlock.annotations) {
            if (!ann || typeof ann !== 'object') continue;
            const typedAnn = ann as Record<string, unknown>;
            if (typedAnn.type === 'url_citation') {
              addCandidate(typedAnn.url, typedAnn.title);
            }
          }
        }
      }
    }
  }

  return Array.from(byUrl.values());
}

/**
 * Merges grounding step citations with any validated http(s) source entries returned inside JSON.
 *
 * @param primary - Citations extracted directly from Gemini interaction steps.
 * @param rawFallback - Optional `sources` field from parsed JSON payload.
 * @returns Deduplicated GroundedSource array capped to the top 8 sources.
 */
function mergeGroundedSources(
  primary: GroundedSource[],
  rawFallback: unknown
): GroundedSource[] {
  const byUrl = new Map<string, GroundedSource>();
  for (const src of primary) {
    if (/^https?:\/\//i.test(src.url) && !byUrl.has(src.url)) {
      byUrl.set(src.url, src);
    }
  }
  if (Array.isArray(rawFallback)) {
    for (const item of rawFallback) {
      if (!item || typeof item !== 'object') continue;
      const rec = item as Record<string, unknown>;
      const url = typeof rec.url === 'string' ? rec.url.trim() : '';
      if (/^https?:\/\//i.test(url) && !byUrl.has(url)) {
        const title =
          typeof rec.title === 'string' && rec.title.trim() ? rec.title.trim() : url;
        byUrl.set(url, { title, url });
      }
    }
  }
  return Array.from(byUrl.values()).slice(0, 8);
}

/**
 * Returns the localized mandatory verification checklist for non-RERA UP plots and houses.
 *
 * @param language - Active display language ('en' or 'hi').
 * @returns Ordered list of PlotDocumentCheckItem entries covering UP Bhulekh, building map, and mutation.
 */
export function buildDefaultPlotChecklist(language: AppLanguage): PlotDocumentCheckItem[] {
  logFunctionCall('buildDefaultPlotChecklist', { language });
  if (language === 'hi') {
    return [
      {
        id: 'bhulekh-khatauni-khasra',
        title: 'UP भूलेख पर खतौनी और खसरा जांचें',
        description:
          'विक्रेता के नाम, ज़मीन के क्षेत्रफल और किसी लोन/बंधक (encumbrance) की पुष्टि ऑनलाइन खतौनी से करें।',
        whereToCheck: 'UP Bhulekh पोर्टल (upbhulekh.gov.in)',
        portalUrl: APP_CONFIG.portals.upBhulekhUrl,
      },
      {
        id: 'approved-building-map',
        title: 'स्वीकृत नक्शा / लेआउट प्लान (Approved Map)',
        description:
          'जांचें कि कॉलोनी का लेआउट या मकान का नक्शा स्थानीय विकास प्राधिकरण (LDA, GDA, नोएडा/ग्रेटर नोएडा या नगर निगम) से पास है।',
        whereToCheck: 'स्थानीय विकास प्राधिकरण / नगर निगम कार्यालय',
      },
      {
        id: 'mutation-dakhil-kharij',
        title: 'दाखिल-खारिज (Mutation) और 12-30 साल की NEC',
        description:
          'सुनिश्चित करें कि पिछले विक्रेता के नाम दाखिल-खारिज पूरा है और उप-निबंधक (Sub-Registrar) से नॉन-एन्कम्ब्रेंस सर्टिफिकेट (NEC) लें।',
        whereToCheck: 'तहसील / सब-रजिस्ट्रार कार्यालय',
      },
      {
        id: 'land-use-section-80',
        title: 'भूमि उपयोग परिवर्तन (धारा 80 / 143) जांचें',
        description:
          'यदि ज़मीन पहले कृषि भूमि थी, तो आवासीय उपयोग के लिए धारा 80 (UP Revenue Code) का आदेश और मास्टर प्लान ज़ोन देखें।',
        whereToCheck: 'SDM कार्यालय / मास्टर प्लान विभाग',
      },
    ];
  }

  return [
    {
      id: 'bhulekh-khatauni-khasra',
      title: 'Khatauni & Khasra on UP Bhulekh',
      description:
        'Verify the seller’s legal ownership, exact plot area, and any existing bank lien or court stay directly on the official UP land records portal.',
      whereToCheck: 'UP Bhulekh Portal (upbhulekh.gov.in)',
      portalUrl: APP_CONFIG.portals.upBhulekhUrl,
    },
    {
      id: 'approved-building-map',
      title: 'Approved Building Map & Sanctioned Layout',
      description:
        'Ask for the stamped layout sanction / map approval from the local authority (LDA, GDA, Noida/GNIDA, YEIDA, or Nagar Nigam).',
      whereToCheck: 'Local Development Authority / Municipal Office',
    },
    {
      id: 'mutation-dakhil-kharij',
      title: 'Mutation Record (Dakhil-Kharij) & 12–30 Year NEC',
      description:
        'Confirm mutation is updated in the seller’s name and obtain a Non-Encumbrance Certificate (NEC) from the Sub-Registrar office.',
      whereToCheck: 'Tehsil / Sub-Registrar Office',
    },
    {
      id: 'land-use-section-80',
      title: 'Land-Use Conversion (Section 80 / 143) Order',
      description:
        'If the land was formerly agricultural, confirm official non-agricultural conversion under Section 80 of the UP Revenue Code.',
      whereToCheck: 'SDM Office / Town & Country Planning',
    },
  ];
}

/**
 * Coerces an unknown JSON field into a clean string array of non-empty items.
 *
 * @param value - Unknown field value from parsed model JSON.
 * @returns Clean array of trimmed strings.
 */
function toStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter(Boolean);
}

/**
 * Safely converts a raw string value with a guaranteed non-empty fallback.
 *
 * @param value - Unknown JSON value.
 * @param fallback - Fallback string if missing or blank.
 * @returns Clean string.
 */
function toNonEmptyString(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.trim() ? value.trim() : fallback;
}

/**
 * Structured outcome of Stage 1 city/state project discovery.
 */
export interface ParsedProjectDiscovery {
  status: 'single' | 'multiple' | 'not_found';
  candidates: ProjectDisambiguationCandidate[];
}

/**
 * Parses Stage 1 Google-Search-grounded discovery output to detect whether a searched
 * project exists in a single Indian city, multiple Indian cities (requiring buyer choice),
 * or could not be matched to any known Indian project.
 *
 * @param rawText - Raw model JSON output from Stage 1 discovery.
 * @param query - Original search string typed or spoken by the user.
 * @returns ParsedProjectDiscovery with normalized candidates and resolved state RERA authorities.
 */
export function parseProjectDiscoveryResponse(
  rawText: string,
  query: string
): ParsedProjectDiscovery {
  logFunctionCall('parseProjectDiscoveryResponse', { query, textLength: rawText.length });

  const parsed = extractJsonFromModelText(rawText) ?? {};
  const rawMatches = Array.isArray(parsed.matches) ? parsed.matches : [];
  const deduped = new Map<string, ProjectDisambiguationCandidate>();

  for (let idx = 0; idx < rawMatches.length; idx += 1) {
    const entry = rawMatches[idx];
    if (!entry || typeof entry !== 'object') continue;
    const rec = entry as Record<string, unknown>;
    const city = toNonEmptyString(rec.city, '');
    const state = toNonEmptyString(rec.state, '');
    if (!city && !state) continue;

    const projectName = toNonEmptyString(rec.projectName, query);
    const builderName = toNonEmptyString(rec.builderName, 'Builder not specified');
    const authority = resolveReraAuthorityForLocation(state, city);
    const key = `${projectName.toLowerCase()}|${city.toLowerCase()}|${state.toLowerCase()}`;

    if (!deduped.has(key)) {
      deduped.set(key, {
        id: `cand-${idx}-${key.replace(/[^a-z0-9]+/g, '-').slice(0, 32)}`,
        projectName,
        builderName,
        city: city || authority.defaultCity || state,
        state: state || authority.stateName,
        reraAuthorityName: authority.authorityName,
        reraAuthorityUrl: authority.portalUrl || undefined,
      });
    }
  }

  const candidates = Array.from(deduped.values()).slice(0, 6);
  if (candidates.length === 0) {
    return { status: 'not_found', candidates: [] };
  }

  const distinctCities = new Set(candidates.map((c) => c.city.trim().toLowerCase()));
  if (candidates.length > 1 && distinctCities.size > 1) {
    return { status: 'multiple', candidates };
  }

  return { status: 'single', candidates: [candidates[0]] };
}

/**
 * Optional resolved location & state RERA authority context passed into Stage 2 parsing.
 */
export interface ProjectAuthorityContext {
  city?: string;
  state?: string;
  authority?: ResolvedReraAuthority;
}

/**
 * Checks whether a raw RERA registration status or number explicitly indicates no registration found.
 *
 * @param reraStatus - Parsed RERA status string.
 * @param reraNumber - Parsed RERA number string.
 * @returns True if the text indicates no registration was found.
 */
function looksLikeNoReraFound(reraStatus: string, reraNumber: string): boolean {
  const combined = `${reraStatus} ${reraNumber}`.toLowerCase();
  return (
    combined.includes('no rera registration found') ||
    combined.includes('not registered') ||
    combined.includes('unregistered') ||
    combined.includes('no registration found') ||
    combined.includes('नहीं मिला') ||
    combined.includes('पंजीकृत नहीं')
  );
}

/**
 * Parses Gemini's grounded all-India project-check response into a strongly typed
 * ProjectTrustReport, enforcing strict Red + "No RERA registration found" handling,
 * honest limited-portal-data notices, and guaranteed official portal source links.
 *
 * @param rawText - Text returned by `interaction.output_text`.
 * @param sources - Extracted web sources from `interaction.steps`.
 * @param query - Original user search query (project name, builder, or RERA number).
 * @param language - Requested display language ('en' or 'hi').
 * @param context - Optional resolved city, state, and RERA authority metadata from Stage 1/prefix.
 * @returns Complete ProjectTrustReport ready to display and export as PDF.
 */
export function parseProjectReportResponse(
  rawText: string,
  sources: GroundedSource[],
  query: string,
  language: AppLanguage,
  context?: ProjectAuthorityContext
): ProjectTrustReport {
  logFunctionCall('parseProjectReportResponse', {
    query,
    sourceCount: sources.length,
    language,
    authorityName: context?.authority?.authorityName,
  });

  const parsed = extractJsonFromModelText(rawText) ?? {};
  const notFound =
    language === 'hi'
      ? 'सार्वजनिक स्रोतों में उपलब्ध नहीं'
      : 'Not publicly available in verified sources';
  const noReraLabel =
    language === 'hi'
      ? 'कोई RERA रजिस्ट्रेशन नहीं मिला (No RERA registration found)'
      : 'No RERA registration found';

  const detectedCity = toNonEmptyString(
    parsed.detectedCity,
    context?.city || context?.authority?.defaultCity || 'India'
  );
  const detectedState = toNonEmptyString(
    parsed.detectedState,
    context?.state || context?.authority?.stateName || 'India'
  );
  const resolvedAuthority =
    context?.authority ?? resolveReraAuthorityForLocation(detectedState, detectedCity);

  const reraAuthorityName = toNonEmptyString(
    parsed.reraAuthorityName,
    resolvedAuthority.authorityName
  );

  const mergedSources = mergeGroundedSources(sources, parsed.sources);
  const modelPortalUrl =
    typeof parsed.reraAuthorityUrl === 'string' ? parsed.reraAuthorityUrl.trim() : undefined;
  const reraAuthorityUrl = pickOfficialPortalUrl(resolvedAuthority, mergedSources, modelPortalUrl);
  const finalSources = ensureOfficialPortalSource(mergedSources, reraAuthorityName, reraAuthorityUrl);

  const rawReraStatus = toNonEmptyString(parsed.reraStatus, '');
  const rawReraNumber = toNonEmptyString(parsed.reraNumber, '');
  const explicitFlag = parsed.reraRegistrationFound;
  const reraRegistrationFound =
    typeof explicitFlag === 'boolean'
      ? explicitFlag
      : !looksLikeNoReraFound(rawReraStatus, rawReraNumber) &&
        Boolean(rawReraNumber && rawReraNumber !== 'N/A' && rawReraNumber !== 'None');

  const portalPublicDataLimited =
    typeof parsed.portalPublicDataLimited === 'boolean'
      ? parsed.portalPublicDataLimited
      : Boolean(resolvedAuthority.limitedPublicDataDefault && !reraRegistrationFound);

  const portalDataNote =
    typeof parsed.portalDataNote === 'string' && parsed.portalDataNote.trim()
      ? parsed.portalDataNote.trim()
      : portalPublicDataLimited
        ? language === 'hi'
          ? `${reraAuthorityName} पोर्टल ऑनलाइन सीमित सार्वजनिक विवरण दिखाता है। कृपया आधिकारिक पोर्टल पर सीधे जांचें और बिल्डर से मूल RERA प्रमाणपत्र माँगें।`
          : `${reraAuthorityName} publishes limited project details publicly online. Verify directly on the official portal and ask the builder for the original registration certificate.`
        : undefined;

  const baseScore = normalizeRiskScore(parsed.score);
  const finalScore: RiskScore = reraRegistrationFound ? baseScore : 'red';

  const finalReraStatus = reraRegistrationFound ? rawReraStatus || notFound : noReraLabel;
  const finalReraNumber = reraRegistrationFound ? rawReraNumber || notFound : noReraLabel;
  const finalScoreHeadline = reraRegistrationFound
    ? toNonEmptyString(
        parsed.scoreHeadline,
        language === 'hi' ? 'विवरण ध्यान से सत्यापित करें' : 'Verify key details before booking'
      )
    : language === 'hi'
      ? 'No RERA registration found — भुगतान से पहले गंभीर सावधानी बरतें'
      : 'No RERA registration found — do not pay before verifying';

  const parsedRedFlags = toStringArray(parsed.redFlags);
  const noReraWarningFlag =
    language === 'hi'
      ? `${reraAuthorityName} या किसी भी राज्य के RERA पोर्टल पर इस प्रोजेक्ट का रजिस्ट्रेशन नहीं मिला। बिना वैध RERA नंबर के कोई बुकिंग राशि न दें।`
      : `No RERA registration found on ${reraAuthorityName} or public Indian RERA portals. Do not pay any booking or token amount without verifying an active RERA certificate.`;
  const finalRedFlags =
    !reraRegistrationFound && !parsedRedFlags.some((f) => f.toLowerCase().includes('no rera'))
      ? [noReraWarningFlag, ...parsedRedFlags]
      : parsedRedFlags;

  const parsedQuestions = toStringArray(parsed.questionsForBuilder);
  const defaultQuestions =
    language === 'hi'
      ? [
          `कृपया आधिकारिक ${reraAuthorityName} रजिस्ट्रेशन सर्टिफिकेट और नवीनतम तिमाही प्रगति रिपोर्ट दिखाएँ।`,
          'पज़ेशन में देरी होने पर राज्य के RERA नियमों के अनुसार ब्याज कैसे दिया जाएगा?',
          'क्या इस टावर का नक्शा, OC/CC और भूमि स्वामित्व पूरी तरह क्लियर है?',
        ]
      : [
          `Can you share the official ${reraAuthorityName} registration certificate and latest quarterly progress filing?`,
          'What exact delay-interest clause applies if possession slips past the RERA date?',
          'Is the land title clear and are tower-specific sanction plans approved without pending authority dues?',
        ];

  const locationFallback =
    detectedCity !== 'India' && detectedState !== 'India' && detectedCity !== detectedState
      ? `${detectedCity}, ${detectedState}`
      : detectedState;

  return {
    id: `proj-${Date.now()}`,
    query,
    projectName: toNonEmptyString(parsed.projectName, query),
    builderName: toNonEmptyString(parsed.builderName, notFound),
    location: toNonEmptyString(parsed.location, locationFallback),
    detectedCity,
    detectedState,
    reraAuthorityName,
    reraAuthorityUrl,
    reraRegistrationFound,
    portalPublicDataLimited,
    portalDataNote,
    score: finalScore,
    scoreHeadline: finalScoreHeadline,
    summary: toNonEmptyString(
      parsed.summary,
      rawText.replace(/```json|```/gi, '').trim().slice(0, 600) || notFound
    ),
    reraStatus: finalReraStatus,
    reraNumber: finalReraNumber,
    promisedPossession: toNonEmptyString(parsed.promisedPossession, notFound),
    possessionStatusVsToday: toNonEmptyString(parsed.possessionStatusVsToday, notFound),
    builderTrackRecord: toNonEmptyString(parsed.builderTrackRecord, notFound),
    complaintsAndNews: toStringArray(parsed.complaintsAndNews),
    redFlags: finalRedFlags,
    questionsForBuilder: parsedQuestions.length > 0 ? parsedQuestions : defaultQuestions,
    sources: finalSources,
    checkedAt: new Date().toISOString(),
  };
}

/**
 * Parses Gemini's grounded plot-check response into a strongly typed PlotRiskReport.
 *
 * @param rawText - Text returned by `interaction.output_text`.
 * @param sources - Extracted `url_citation` web sources from `interaction.steps`.
 * @param locationLabel - Address, village/khasra, or formatted GPS label supplied by the user.
 * @param language - Requested display language ('en' or 'hi').
 * @param coordinates - Optional browser GPS latitude and longitude.
 * @returns Complete PlotRiskReport with default UP Bhulekh verification checklist.
 */
export function parsePlotReportResponse(
  rawText: string,
  sources: GroundedSource[],
  locationLabel: string,
  language: AppLanguage,
  coordinates?: { latitude: number; longitude: number }
): PlotRiskReport {
  logFunctionCall('parsePlotReportResponse', {
    locationLabel,
    sourceCount: sources.length,
    hasCoordinates: Boolean(coordinates),
    language,
  });

  const parsed = extractJsonFromModelText(rawText) ?? {};
  const notFound =
    language === 'hi'
      ? 'सार्वजनिक वेब रिकॉर्ड में स्पष्ट पुष्टि नहीं मिली — स्थानीय प्राधिकरण से जांचें'
      : 'Not confirmed in public web records — verify directly with local authority';

  return {
    id: `plot-${Date.now()}`,
    locationLabel: toNonEmptyString(parsed.locationLabel, locationLabel),
    coordinates,
    score: normalizeRiskScore(parsed.score),
    scoreHeadline: toNonEmptyString(
      parsed.scoreHeadline,
      language === 'hi' ? 'ज़मीन के कागज़ात की गहन जांच ज़रूरी' : 'Verify land title and authority approvals'
    ),
    summary: toNonEmptyString(
      parsed.summary,
      rawText.replace(/```json|```/gi, '').trim().slice(0, 600) || notFound
    ),
    unauthorisedColonyStatus: toNonEmptyString(parsed.unauthorisedColonyStatus, notFound),
    masterPlanLandUse: toNonEmptyString(parsed.masterPlanLandUse, notFound),
    demolitionOrSealingNews: toStringArray(parsed.demolitionOrSealingNews),
    photoObservations:
      typeof parsed.photoObservations === 'string' && parsed.photoObservations.trim()
        ? parsed.photoObservations.trim()
        : undefined,
    reasons:
      toStringArray(parsed.reasons).length > 0
        ? toStringArray(parsed.reasons)
        : [notFound],
    documentChecklist: buildDefaultPlotChecklist(language),
    sources: mergeGroundedSources(sources, parsed.sources),
    checkedAt: new Date().toISOString(),
  };
}

/**
 * Parses Gemini Vision's builder-buyer agreement analysis JSON response cleanly.
 *
 * @param rawText - Text returned by `interaction.output_text`.
 * @param language - Requested display language ('en' or 'hi').
 * @returns Complete AgreementAnalysisResult.
 */
export function parseAgreementResponse(
  rawText: string,
  language: AppLanguage
): AgreementAnalysisResult {
  logFunctionCall('parseAgreementResponse', {
    textLength: rawText.length,
    language,
  });

  const parsed = extractJsonFromModelText(rawText) ?? {};
  const rawTerms = Array.isArray(parsed.keyTerms) ? parsed.keyTerms : [];
  const keyTerms = rawTerms
    .filter((t): t is Record<string, unknown> => Boolean(t && typeof t === 'object'))
    .map((t) => ({
      label: toNonEmptyString(t.label, 'Term'),
      value: toNonEmptyString(t.value, '—'),
    }));

  const rawClauses = Array.isArray(parsed.riskyClauses) ? parsed.riskyClauses : [];
  const riskyClauses = rawClauses
    .filter((c): c is Record<string, unknown> => Boolean(c && typeof c === 'object'))
    .map((c) => ({
      title: toNonEmptyString(c.title, language === 'hi' ? 'ध्यान देने योग्य शर्त' : 'Clause to Review'),
      severity: (String(c.severity ?? '').toLowerCase() === 'high' ? 'high' : 'medium') as
        | 'high'
        | 'medium',
      clauseReference:
        typeof c.clauseReference === 'string' && c.clauseReference.trim()
          ? c.clauseReference.trim()
          : undefined,
      explanation: toNonEmptyString(c.explanation, ''),
      buyerAdvice: toNonEmptyString(c.buyerAdvice, ''),
    }))
    .filter((c) => c.explanation.length > 0);

  return {
    documentType: toNonEmptyString(
      parsed.documentType,
      language === 'hi' ? 'बिल्डर-बायर दस्तावेज़' : 'Builder-Buyer Document'
    ),
    overallRisk: normalizeRiskScore(parsed.overallRisk),
    simpleSummary: toNonEmptyString(
      parsed.simpleSummary,
      rawText.replace(/```json|```/gi, '').trim().slice(0, 700)
    ),
    keyTerms,
    riskyClauses,
    missingProtections: toStringArray(parsed.missingProtections),
    analyzedAt: new Date().toISOString(),
  };
}
