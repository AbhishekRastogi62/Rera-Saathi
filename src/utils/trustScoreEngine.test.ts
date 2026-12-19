/**
 * Feature: Unit Tests for Pure Deterministic Trust Score Engine
 *
 * Verifies every mathematical weight, rescaling rule, 98-point cap, confidence threshold,
 * Low-confidence suppression ("—" + missing facts), Safe/Check/Risky label boundary, and
 * official vs third-party source domain verification without any network or AI calls.
 *
 * Use Cases:
 * 1. Ready project with OC & official records (e.g., DLF The Camellias) -> 98, Safe, High.
 * 2. Under-construction on-time and delayed tiers (<6 mo, 6–24 mo, >24 mo).
 * 3. Complaints tiers (0, all resolved, 1–5 pending, >5 pending).
 * 4. Null factor omission & proportional rescaling to 100.
 * 5. Low confidence (<2 official sources) suppresses numeric score completely.
 * 6. Third-party portals (magicbricks, 99acres) rejected even if flagged official.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { ExtractedProjectFacts } from '../types/rera.ts';
import {
  classifySourceOfficiality,
  computeProjectTrustScore,
  normalizeExtractedProjectFacts,
} from './trustScoreEngine.ts';

function createBaseFacts(overrides: Partial<ExtractedProjectFacts> = {}): ExtractedProjectFacts {
  return {
    project_name: 'DLF The Camellias',
    developer: 'DLF Limited',
    state: 'Haryana',
    rera_number: 'RC/REP/HARERA/GGM/312/44/2019/06',
    rera_status: 'active',
    stage: 'ready_with_oc',
    oc_received: true,
    oc_date: '2019',
    promised_possession: '2019',
    delay_months: 0,
    complaints_total: 0,
    complaints_pending: 0,
    developer_insolvency: false,
    compliance_filings_ok: true,
    sources: [
      { fact: 'legal_status', url: 'https://haryanarera.gov.in/view_project/312', is_official: true },
      { fact: 'completion', url: 'https://www.dlf.in/homes/the-camellias', is_official: true },
      { fact: 'complaints', url: 'https://haryanarera.gov.in/complaints', is_official: true },
      { fact: 'builder_record', url: 'https://nclt.gov.in/case-status', is_official: true },
      { fact: 'compliance', url: 'https://tcpharyana.gov.in/oc-records', is_official: true },
    ],
    ...overrides,
  };
}

describe('classifySourceOfficiality', () => {
  it('treats state RERA portals, .gov.in, NCLT, and known developer domains as official', () => {
    assert.equal(
      classifySourceOfficiality('https://haryanarera.gov.in/view', false, {
        authorityDomain: 'haryanarera.gov.in',
      }),
      true
    );
    assert.equal(classifySourceOfficiality('https://www.up-rera.in/projects', false), true);
    assert.equal(classifySourceOfficiality('https://nclt.gov.in/', false), true);
    assert.equal(classifySourceOfficiality('https://www.dlf.in/homes/camellias', false), true);
  });

  it('rejects third-party property aggregators and news sites even when model sets is_official true', () => {
    assert.equal(
      classifySourceOfficiality('https://www.magicbricks.com/dlf-camellias', true, {
        developerName: 'DLF Limited',
      }),
      false
    );
    assert.equal(
      classifySourceOfficiality('https://www.99acres.com/project-123', true),
      false
    );
    assert.equal(
      classifySourceOfficiality('https://economictimes.indiatimes.com/realty', true),
      false
    );
  });
});

describe('computeProjectTrustScore', () => {
  it('caps a perfect 100/100 ready-with-OC project at 98 with Safe label and High confidence', () => {
    const result = computeProjectTrustScore(createBaseFacts());
    assert.equal(result.rawScaledScore, 100);
    assert.equal(result.numericScore, 98);
    assert.equal(result.label, 'Safe');
    assert.equal(result.riskScore, 'green');
    assert.equal(result.confidence, 'high');
    assert.equal(result.officialFactorCount, 5);
    assert.equal(result.missingFactors.length, 0);
  });

  it('scores under-construction projects accurately across delay buckets', () => {
    // On time (<=0 months) => 18/25 -> total 25+18+20+15+15 = 93
    const onTime = computeProjectTrustScore(
      createBaseFacts({
        stage: 'under_construction',
        oc_received: false,
        delay_months: 0,
      })
    );
    assert.equal(onTime.numericScore, 93);
    assert.equal(onTime.label, 'Safe');

    // Delay under 6 months => 12/25 -> total 25+12+20+15+15 = 87
    const under6 = computeProjectTrustScore(
      createBaseFacts({
        stage: 'under_construction',
        oc_received: false,
        delay_months: 4,
      })
    );
    assert.equal(under6.numericScore, 87);

    // Delay 6 to 24 months => 6/25 -> total 25+6+20+15+15 = 81 (Check)
    const midDelay = computeProjectTrustScore(
      createBaseFacts({
        stage: 'under_construction',
        oc_received: false,
        delay_months: 14,
      })
    );
    assert.equal(midDelay.numericScore, 81);
    assert.equal(midDelay.label, 'Check');
    assert.equal(midDelay.riskScore, 'amber');

    // Delay > 24 months + >5 pending complaints + insolvency => 25+0+0+0+5 = 30 (Risky)
    const severeDelay = computeProjectTrustScore(
      createBaseFacts({
        stage: 'under_construction',
        oc_received: false,
        delay_months: 48,
        complaints_total: 40,
        complaints_pending: 18,
        developer_insolvency: true,
        compliance_filings_ok: false,
      })
    );
    assert.equal(severeDelay.numericScore, 30);
    assert.equal(severeDelay.label, 'Risky');
    assert.equal(severeDelay.riskScore, 'red');
  });

  it('handles expired/revoked/pre-RERA legal statuses and complaints tiers properly', () => {
    const expiredAllResolved = computeProjectTrustScore(
      createBaseFacts({
        rera_status: 'expired',
        complaints_total: 6,
        complaints_pending: 0,
      })
    );
    // 8 + 25 + 16 + 15 + 15 = 79
    assert.equal(expiredAllResolved.numericScore, 79);
    assert.equal(expiredAllResolved.label, 'Check');

    const preReraFewPending = computeProjectTrustScore(
      createBaseFacts({
        rera_status: 'not_required_pre_rera',
        complaints_total: 4,
        complaints_pending: 3,
      })
    );
    // 25 + 25 + 10 + 15 + 15 = 90
    assert.equal(preReraFewPending.numericScore, 90);
    assert.equal(preReraFewPending.label, 'Safe');
  });

  it('omits null factors and rescales remaining earned points cleanly to 100', () => {
    // Only legal_status (25/25) + completion (12/25) + builder_record (15/15) included => 52 / 65 = 80
    const partial = computeProjectTrustScore(
      createBaseFacts({
        stage: 'under_construction',
        oc_received: false,
        delay_months: 3,
        complaints_total: null,
        complaints_pending: null,
        compliance_filings_ok: null,
      })
    );
    assert.equal(partial.includedFactorCount, 3);
    assert.equal(partial.rawScaledScore, 80);
    assert.equal(partial.numericScore, 80);
    assert.equal(partial.confidence, 'medium');
    assert.equal(partial.label, 'Check');
  });

  it('suppresses numeric score and returns "Not enough verified data" when confidence is Low', () => {
    const lowConfidence = computeProjectTrustScore(
      createBaseFacts({
        sources: [
          { fact: 'legal_status', url: 'https://www.up-rera.in/project/1', is_official: true },
          { fact: 'completion', url: 'https://www.99acres.com/some-project', is_official: true },
          { fact: 'complaints', url: 'https://www.magicbricks.com/some-project', is_official: false },
        ],
      })
    );
    assert.equal(lowConfidence.confidence, 'low');
    assert.equal(lowConfidence.officialFactorCount, 1);
    assert.equal(lowConfidence.numericScore, null);
    assert.equal(lowConfidence.label, 'Not enough verified data');
    assert.ok(lowConfidence.missingFactors.length >= 4);
  });
});

describe('normalizeExtractedProjectFacts', () => {
  it('keeps unknown/missing fields strictly null and rejects third-party official claims', () => {
    const normalized = normalizeExtractedProjectFacts({
      project_name: 'Sample Residency',
      developer: 'Sample Builders',
      state: 'Uttar Pradesh',
      rera_number: 'null',
      rera_status: 'unknown',
      stage: 'unknown',
      oc_received: null,
      delay_months: null,
      complaints_total: null,
      complaints_pending: null,
      developer_insolvency: null,
      compliance_filings_ok: null,
      sources: [
        { fact: 'legal_status', url: 'https://www.housing.com/in/buy/sample', is_official: true },
      ],
    });
    assert.equal(normalized.rera_number, null);
    assert.equal(normalized.rera_status, 'unknown');
    assert.equal(normalized.sources[0]?.is_official, false);
  });
});

describe('unconfirmed registration', () => {
  it('never labels a project Safe when RERA status is unknown or revoked', () => {
    const domain = { authorityDomain: 'haryanarera.gov.in' };
    for (const rera_status of ['unknown', 'revoked'] as const) {
      const result = computeProjectTrustScore(createBaseFacts({ rera_status }), domain);
      assert.notEqual(result.label, 'Safe');
      assert.ok((result.numericScore ?? 0) < 85);
    }
    assert.equal(computeProjectTrustScore(createBaseFacts(), domain).label, 'Safe');
  });
});

describe('official source checks', () => {
  it('rejects unresolved redirect links and broker look-alike sites', () => {
    const redirect = 'https://vertexaisearch.cloud.google.com/grounding-api-redirect/abc';
    const options = { developerName: 'DLF Limited' };
    assert.equal(classifySourceOfficiality(redirect, true, options), false);
    assert.equal(classifySourceOfficiality('https://dlfinfo.com/dlf-the-camellias', true, options), false);
    assert.equal(classifySourceOfficiality('https://thecamellias.dlf.in/', true, options), true);
    assert.equal(
      classifySourceOfficiality('https://www.acmebuilders.com/', true, { developerName: 'Acme Builders' }),
      true
    );
  });
});
