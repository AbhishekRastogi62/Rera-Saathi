/**
 * Feature: Non-RERA Plot & Independent House Risk Check Service
 *
 * This backend service helps buyers verify standalone plots, farmhouses, and independent
 * houses in Uttar Pradesh where UP RERA registration typically does not apply. It combines
 * Google Search grounding (`gemini-4-hydrogen` + `{ type: "google_search" }`) with optional
 * browser GPS coordinates, typed colony/village/khasra area, and an optional uploaded site
 * photo to check unauthorised colony notifications, master plan land-use conflicts, and
 * authority demolition or sealing drives (GDA, LDA, Noida/GNIDA, YEIDA, etc.).
 *
 * Use Cases:
 * 1. GPS + Site Photo Check: Buyer stands at a plot, snaps a photo, taps "Use my location",
 *    and checks for local authority warnings or flood-plain/green-belt notices.
 * 2. Address / Village / Khasra Lookup: NRI or family enters an area such as
 *    "Bisrakh Jalalpur Khasra 142, Greater Noida West" without sharing GPS.
 * 3. Actionable Document Checklist: Always pairs the Green/Amber/Red risk report with
 *    UP Bhulekh (khatauni/khasra), approved map, mutation, and Section 80 checks.
 */

import { APP_CONFIG } from '../../src/config/appConfig.ts';
import { buildLanguagePromptInstruction } from '../../src/config/languages.ts';
import type { AppLanguage, PlotRiskReport } from '../../src/types/rera.ts';
import { logFunctionCall } from '../../src/utils/logger.ts';
import { extractJsonFromModelText, parsePlotReportResponse } from '../../src/utils/reportParser.ts';
import { runLoggedInteraction } from './geminiClient.ts';

/**
 * Evaluates public safety risks for a non-RERA plot or house location using Google Search
 * grounding and optional site-photo vision analysis.
 *
 * @param params - Typed address/khasra, optional GPS coordinates, optional site photo, and language.
 * @returns Structured PlotRiskReport with grounded sources and UP Bhulekh verification checklist.
 */
export async function checkNonReraPlot(params: {
  address?: string;
  coordinates?: { latitude: number; longitude: number };
  photoBase64?: string;
  photoMimeType?: string;
  language: AppLanguage;
}): Promise<PlotRiskReport> {
  logFunctionCall('checkNonReraPlot', {
    address: params.address,
    coordinates: params.coordinates,
    hasPhoto: Boolean(params.photoBase64),
    data: params.photoBase64,
    language: params.language,
  });

  const locationParts: string[] = [];
  if (params.address?.trim()) {
    locationParts.push(params.address.trim());
  }
  if (params.coordinates) {
    locationParts.push(
      `GPS (${params.coordinates.latitude.toFixed(5)}, ${params.coordinates.longitude.toFixed(5)})`
    );
  }
  const locationLabel = locationParts.join(' · ') || 'Uttar Pradesh Plot';
  const todayIso = new Date().toISOString().slice(0, 10);

  const langRule = buildLanguagePromptInstruction(params.language);

  const systemInstruction = [
    'You are RERA Saathi, helping Indian home buyers evaluate safety risks for standalone plots and independent houses in Uttar Pradesh where RERA does not apply.',
    `Today's date is ${todayIso}.`,
    'ALWAYS use Google Search to look up public information about the given Uttar Pradesh area, colony, village, khasra, or GPS coordinates:',
    '(1) Whether local development authorities (GDA, LDA, Noida Authority, Greater Noida Authority / GNIDA, YEIDA, ADA, KDA, etc.) have listed it as an unauthorised / illegal colony.',
    '(2) Master Plan land-use classification (residential vs agricultural, green belt, Hindon/Yamuna flood plain / doob kshetra, or notified acquisition area).',
    '(3) Any recent demolition drives, sealing orders, registry bans, or warning notices in local news.',
    'If a site photo is attached, also add brief factual visual observations in `photoObservations` (e.g., unpaved access road, agricultural surroundings, high-tension wires, boundary signage, or unfinished structure) without guessing legal ownership.',
    'Never claim to verify private land ownership. Default to "amber" if public information is incomplete, "red" if unauthorised colony / flood plain / demolition / sealing notices exist, and "green" only if clearly inside a sanctioned residential sector with no adverse news.',
    langRule,
    'Return ONLY a single valid JSON object with these exact keys:',
    '{ "locationLabel": string, "score": "green"|"amber"|"red", "scoreHeadline": string, "summary": string, "unauthorisedColonyStatus": string, "masterPlanLandUse": string, "demolitionOrSealingNews": string[], "photoObservations": string, "reasons": string[], "sources": [{ "title": string, "url": string }] }',
    'Include the exact https:// URLs found via Google Search in `sources`.',
  ].join('\n');

  const textPrompt = [
    `Investigate public records and news for this Uttar Pradesh plot/land location: ${locationLabel}.`,
    params.coordinates
      ? `The user shared browser GPS coordinates: latitude ${params.coordinates.latitude}, longitude ${params.coordinates.longitude}. Identify the locality/district in Uttar Pradesh if possible and search for unauthorised colony notices, master plan land use, and demolition or sealing news nearby.`
      : '',
    params.photoBase64
      ? 'A photo of the plot/site is attached. Include helpful visual observations in `photoObservations`.'
      : '',
  ]
    .filter(Boolean)
    .join('\n');

  const inputPayload: string | Array<Record<string, unknown>> =
    params.photoBase64 && params.photoMimeType
      ? [
          {
            type: 'image',
            mime_type: params.photoMimeType,
            data: params.photoBase64,
          },
          {
            type: 'text',
            text: textPrompt,
          },
        ]
      : textPrompt;

  const result = await runLoggedInteraction({
    operation: 'checkNonReraPlot',
    model: APP_CONFIG.ai.models.plotCheck,
    input: inputPayload,
    systemInstruction,
    thinkingLevel: APP_CONFIG.ai.thinkingLevels.plotCheck,
    useGoogleSearch: true,
  });

  if (!extractJsonFromModelText(result.outputText)) {
    throw new Error(
      params.language === 'hi'
        ? 'रिपोर्ट पूरी नहीं बन सकी। कृपया फिर कोशिश करें।'
        : 'Could not complete the report this time. Please try again.'
    );
  }

  return parsePlotReportResponse(
    result.outputText,
    result.sources,
    locationLabel,
    params.language,
    params.coordinates
  );
}
