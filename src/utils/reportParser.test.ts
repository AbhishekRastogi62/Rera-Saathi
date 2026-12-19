/**
 * Feature: Unit Tests for Grounded Report Parser & Citation Extraction
 *
 * Fast deterministic unit tests verifying JSON recovery from fenced Gemini outputs,
 * `url_citation` extraction and deduplication, risk score normalization, and UP Bhulekh
 * plot checklist generation in both English and Hindi.
 *
 * Use Cases:
 * 1. Parser Reliability: Ensure malformed or fenced Gemini outputs still produce valid
 *    Trust Reports and Plot Risk Reports.
 * 2. Grounding Integrity: Verify clickable source URLs are extracted cleanly without duplicates.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDefaultPlotChecklist,
  extractGroundedSources,
  extractJsonFromModelText,
  normalizeRiskScore,
  parseAgreementResponse,
  parsePlotReportResponse,
  parseProjectDiscoveryResponse,
  parseProjectReportResponse,
} from './reportParser';
import { resolveReraAuthorityForLocation } from './reraAuthorityResolver';

test('normalizeRiskScore maps score variants to green, amber, or red', () => {
  assert.equal(normalizeRiskScore('GREEN'), 'green');
  assert.equal(normalizeRiskScore('High Risk'), 'red');
  assert.equal(normalizeRiskScore('amber'), 'amber');
  assert.equal(normalizeRiskScore('unknown'), 'amber');
});

test('extractJsonFromModelText recovers JSON inside markdown fences', () => {
  const raw = 'Here is the verified report:\n```json\n{"projectName":"Gaur City 2","score":"green"}\n```';
  const parsed = extractJsonFromModelText(raw);
  assert.ok(parsed);
  assert.equal(parsed.projectName, 'Gaur City 2');
  assert.equal(parsed.score, 'green');
});

test('extractGroundedSources extracts and deduplicates url_citation and google_search_result steps', () => {
  const steps = [
    {
      type: 'google_search_result',
      result: [
        { url: 'https://www.up-rera.in/projects', title: 'UP RERA Official Listing' },
        { url: 'https://www.hindustantimes.com/cities/noida-news', title: 'Hindustan Times Noida' },
      ],
    },
    {
      type: 'model_output',
      content: [
        {
          type: 'text',
          text: 'Verified on UP RERA.',
          annotations: [
            { type: 'url_citation', url: 'https://www.up-rera.in/projects', title: 'Duplicate' },
            { type: 'url_citation', url: 'https://timesofindia.indiatimes.com/noida', title: 'TOI Noida' },
          ],
        },
      ],
    },
  ];

  const sources = extractGroundedSources(steps);
  assert.equal(sources.length, 3);
  assert.equal(sources[0].title, 'UP RERA Official Listing');
  assert.equal(sources[2].url, 'https://timesofindia.indiatimes.com/noida');
});

test('parseProjectDiscoveryResponse triggers multi-city disambiguation when cities differ', () => {
  const discovery = parseProjectDiscoveryResponse(
    JSON.stringify({
      matches: [
        {
          projectName: 'Sobha City',
          builderName: 'Sobha Limited',
          city: 'Gurugram',
          state: 'Haryana',
        },
        {
          projectName: 'Sobha City',
          builderName: 'Sobha Limited',
          city: 'Bengaluru',
          state: 'Karnataka',
        },
      ],
    }),
    'Sobha City'
  );

  assert.equal(discovery.status, 'multiple');
  assert.equal(discovery.candidates.length, 2);
  assert.equal(discovery.candidates[0].reraAuthorityName, 'HRERA Gurugram');
  assert.equal(discovery.candidates[1].reraAuthorityName, 'Karnataka RERA');
});

test('parseProjectReportResponse hydrates all-India Trust Report and attaches official portal source', () => {
  const authority = resolveReraAuthorityForLocation('Maharashtra', 'Thane');
  const jsonText = JSON.stringify({
    projectName: 'Lodha Palava',
    builderName: 'Lodha Group (Macrotech Developers)',
    location: 'Dombivli East, Thane, Maharashtra',
    detectedCity: 'Thane',
    detectedState: 'Maharashtra',
    reraRegistrationFound: true,
    portalPublicDataLimited: false,
    score: 'amber',
    scoreHeadline: 'Registered under MahaRERA, check specific phase RERA ID',
    summary: 'Large township registered across multiple phases on MahaRERA.',
    reraStatus: 'Registered',
    reraNumber: 'P51700000123',
    promisedPossession: 'Dec 2026',
    possessionStatusVsToday: 'Under construction for newer phases',
    builderTrackRecord: 'Major Mumbai Metropolitan Region developer.',
    complaintsAndNews: ['Some buyers reported phase-specific delay complaints.'],
    redFlags: ['Verify exact phase MahaRERA number before booking.'],
    questionsForBuilder: ['Which exact MahaRERA registration number covers my tower?'],
  });

  const report = parseProjectReportResponse(
    jsonText,
    [{ title: 'Property News', url: 'https://www.hindustantimes.com/real-estate/palava' }],
    'Lodha Palava',
    'en',
    { city: 'Thane', state: 'Maharashtra', authority }
  );

  assert.equal(report.detectedCity, 'Thane');
  assert.equal(report.detectedState, 'Maharashtra');
  assert.equal(report.reraAuthorityName, 'MahaRERA');
  assert.equal(report.reraRegistrationFound, true);
  assert.equal(report.sources[0].url, 'https://maharera.maharashtra.gov.in/');
});

test('parseProjectReportResponse forces Red score and warning when no RERA registration is found', () => {
  const authority = resolveReraAuthorityForLocation('Delhi', 'New Delhi');
  const report = parseProjectReportResponse(
    JSON.stringify({
      projectName: 'Fake Residency 999',
      builderName: 'Unknown',
      detectedCity: 'New Delhi',
      detectedState: 'Delhi',
      reraRegistrationFound: false,
      portalPublicDataLimited: true,
      score: 'amber',
      summary: 'No matching RERA registration was found publicly.',
    }),
    [],
    'Fake Residency 999',
    'en',
    { city: 'New Delhi', state: 'Delhi', authority }
  );

  assert.equal(report.score, 'red');
  assert.equal(report.reraRegistrationFound, false);
  assert.match(report.reraStatus, /No RERA registration found/i);
  assert.equal(report.portalPublicDataLimited, true);
  assert.ok(report.portalDataNote);
  assert.ok(report.redFlags.some((f) => /No RERA registration found/i.test(f)));
});

test('parsePlotReportResponse includes localized UP Bhulekh checklist', () => {
  const report = parsePlotReportResponse(
    JSON.stringify({
      score: 'red',
      scoreHeadline: 'Unauthorised colony alert',
      unauthorisedColonyStatus: 'Notified unauthorised area by authority',
      masterPlanLandUse: 'Green belt / agricultural',
      demolitionOrSealingNews: ['Authority anti-encroachment drive reported'],
      reasons: ['Falls outside sanctioned residential layout'],
    }),
    [],
    'Loni, Ghaziabad',
    'hi',
    { latitude: 28.7512, longitude: 77.2891 }
  );

  assert.equal(report.score, 'red');
  assert.equal(report.documentChecklist.length, 4);
  assert.match(report.documentChecklist[0].title, /भूलेख/);
  assert.equal(buildDefaultPlotChecklist('en')[0].portalUrl, 'https://upbhulekh.gov.in/');
});

test('parseAgreementResponse parses risky clauses cleanly', () => {
  const parsed = parseAgreementResponse(
    JSON.stringify({
      documentType: 'Builder-Buyer Agreement',
      overallRisk: 'red',
      simpleSummary: 'Contains one-sided cancellation charges.',
      keyTerms: [{ label: 'Possession', value: '48 months + 6 months grace' }],
      riskyClauses: [
        {
          title: 'Forfeiture of 20% earnest money',
          severity: 'high',
          explanation: 'Exceeds standard UP RERA 10% cap.',
          buyerAdvice: 'Ask to align forfeiture with UP RERA model agreement.',
        },
      ],
    }),
    'en'
  );

  assert.equal(parsed.overallRisk, 'red');
  assert.equal(parsed.riskyClauses.length, 1);
  assert.equal(parsed.riskyClauses[0].severity, 'high');
});
