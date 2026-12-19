/**
 * Feature: Unit Tests for All-India RERA Authority Resolution & Prefix Detection
 *
 * Deterministic Node unit tests covering RERA registration number format recognition,
 * Haryana Gurugram vs Panchkula routing, major Indian state authority mappings,
 * dynamic fallback for unlisted states/UTs, and official portal source injection.
 *
 * Use Cases:
 * 1. Direct Prefix Routing: Verify UPRERAPRJ, MahaRERA P5..., HRERA Gurugram, HRERA
 *    Panchkula, Karnataka RERA, Delhi RERA, GujRERA, RERA Rajasthan, and Bihar RERA IDs.
 * 2. Haryana Bench Split: Verify Gurugram/Manesar/Sohna -> HRERA Gurugram while
 *    Faridabad/Sonipat/Panipat/Karnal -> HRERA Panchkula.
 * 3. Dynamic State Fallback: Verify unlisted states like Assam or Jharkhand generate
 *    "[State] RERA official portal" search hints cleanly.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectReraAuthorityFromNumber,
  ensureOfficialPortalSource,
  resolveReraAuthorityForLocation,
} from './reraAuthorityResolver';

test('detectReraAuthorityFromNumber recognizes major Indian RERA registration formats', () => {
  const up = detectReraAuthorityFromNumber('UPRERAPRJ3216');
  assert.equal(up?.authority.authorityName, 'UP RERA');
  assert.equal(up?.authority.stateName, 'Uttar Pradesh');

  const maha = detectReraAuthorityFromNumber('Check P51700001234 please');
  assert.equal(maha?.authority.authorityName, 'MahaRERA');
  assert.equal(maha?.authority.stateName, 'Maharashtra');

  const ggm = detectReraAuthorityFromNumber('RC/REP/HARERA/GGM/345/77/2019/39');
  assert.equal(ggm?.authority.authorityName, 'HRERA Gurugram');
  assert.equal(ggm?.authority.defaultCity, 'Gurugram');

  const pkl = detectReraAuthorityFromNumber('HRERA-PKL-FBD-123-2020');
  assert.equal(pkl?.authority.authorityName, 'HRERA Panchkula');
  assert.equal(pkl?.authority.stateName, 'Haryana');

  const ka = detectReraAuthorityFromNumber('PRM/KA/RERA/1251/446/PR/171015/000123');
  assert.equal(ka?.authority.authorityName, 'Karnataka RERA');

  const dl = detectReraAuthorityFromNumber('DLRERA2018P0001');
  assert.equal(dl?.authority.authorityName, 'Delhi RERA');

  const gj = detectReraAuthorityFromNumber('PR/GJ/AHMEDABAD/AHMEDABAD CITY/AUDA/RAA00001');
  assert.equal(gj?.authority.authorityName, 'GujRERA');

  const rj = detectReraAuthorityFromNumber('RAJ/P/2021/1456');
  assert.equal(rj?.authority.authorityName, 'RERA Rajasthan');

  const br = detectReraAuthorityFromNumber('BRERAP00012-1/45/R-102/2018');
  assert.equal(br?.authority.authorityName, 'Bihar RERA');

  const plainName = detectReraAuthorityFromNumber('M3M Golf Estate');
  assert.equal(plainName, null);
});

test('resolveReraAuthorityForLocation splits Haryana correctly between Gurugram and Panchkula', () => {
  const gurugram = resolveReraAuthorityForLocation('Haryana', 'Gurugram');
  assert.equal(gurugram.authorityName, 'HRERA Gurugram');

  const sohna = resolveReraAuthorityForLocation('Haryana', 'Sohna');
  assert.equal(sohna.authorityName, 'HRERA Gurugram');

  const faridabad = resolveReraAuthorityForLocation('Haryana', 'Faridabad');
  assert.equal(faridabad.authorityName, 'HRERA Panchkula');

  const panipat = resolveReraAuthorityForLocation('Haryana', 'Panipat');
  assert.equal(panipat.authorityName, 'HRERA Panchkula');

  const karnal = resolveReraAuthorityForLocation('Haryana', 'Karnal');
  assert.equal(karnal.authorityName, 'HRERA Panchkula');
});

test('resolveReraAuthorityForLocation maps all listed states and falls back dynamically for unlisted states', () => {
  assert.equal(resolveReraAuthorityForLocation('Maharashtra', 'Thane').authorityName, 'MahaRERA');
  assert.equal(resolveReraAuthorityForLocation('West Bengal', 'Kolkata').authorityName, 'WBRERA');
  assert.equal(resolveReraAuthorityForLocation('Tamil Nadu', 'Chennai').authorityName, 'TNRERA');
  assert.equal(resolveReraAuthorityForLocation('Telangana', 'Hyderabad').authorityName, 'TS RERA');
  assert.equal(resolveReraAuthorityForLocation('Andhra Pradesh', 'Vijayawada').authorityName, 'AP RERA');
  assert.equal(resolveReraAuthorityForLocation('Madhya Pradesh', 'Indore').authorityName, 'MP RERA');
  assert.equal(resolveReraAuthorityForLocation('Punjab', 'Mohali').authorityName, 'Punjab RERA');
  assert.equal(resolveReraAuthorityForLocation('Kerala', 'Kochi').authorityName, 'K-RERA');
  assert.equal(resolveReraAuthorityForLocation('Goa', 'Panaji').authorityName, 'Goa RERA');
  assert.equal(resolveReraAuthorityForLocation('Odisha', 'Bhubaneswar').authorityName, 'ORERA');

  const assam = resolveReraAuthorityForLocation('Assam', 'Guwahati');
  assert.equal(assam.authorityName, 'Assam RERA');
  assert.equal(assam.searchQueryHint, 'Assam RERA official portal');
  assert.equal(assam.isDynamicFallback, true);
});

test('ensureOfficialPortalSource prepends official portal link once without duplicating same host', () => {
  const withoutPortal = ensureOfficialPortalSource(
    [{ title: 'News Article', url: 'https://economictimes.indiatimes.com/m3m' }],
    'HRERA Gurugram',
    'https://haryanarera.gov.in/'
  );
  assert.equal(withoutPortal.length, 2);
  assert.equal(withoutPortal[0].title, 'HRERA Gurugram Official Portal');
  assert.equal(withoutPortal[0].url, 'https://haryanarera.gov.in/');

  const alreadyPresent = ensureOfficialPortalSource(
    [{ title: 'MahaRERA Project Page', url: 'https://maharera.maharashtra.gov.in/project/123' }],
    'MahaRERA',
    'https://maharera.maharashtra.gov.in/'
  );
  assert.equal(alreadyPresent.length, 1);
});
