/**
 * Feature: Centralized All-India RERA Authority Registry & Number Format Config
 *
 * This module stores the single centralized mapping of Indian states, union territories,
 * city-specific RERA benches (such as HRERA Gurugram vs HRERA Panchkula in Haryana),
 * official state RERA portal URLs, search domains, and RERA registration number regex
 * patterns used to identify a project's state authority automatically without asking
 * the user to pick a state manually.
 *
 * Use Cases:
 * 1. State-to-Authority Routing: Maps discovered (city, state) pairs across India to
 *    their official RERA authority name and portal URL (UP RERA, HRERA Gurugram,
 *    HRERA Panchkula, Delhi RERA, MahaRERA, WBRERA, Karnataka RERA, TNRERA, TS RERA,
 *    AP RERA, GujRERA, RERA Rajasthan, MP RERA, Punjab RERA, K-RERA, Goa RERA,
 *    ORERA, Bihar RERA, and dynamic "[State] RERA official portal" fallback for all
 *    other states and union territories).
 * 2. Direct RERA Number Recognition: Detects the issuing state authority straight from
 *    standard RERA registration prefixes (e.g. UPRERAPRJ..., P5..., RC/REP/HARERA/GGM/...).
 * 3. Portal Transparency Hints: Flags states whose RERA portals expose limited public
 *    online search data so the UI can set honest buyer expectations.
 */

export interface ReraAuthorityConfig {
  id: string;
  authorityName: string;
  stateName: string;
  stateAliases: string[];
  cityScope?: string[];
  portalUrl: string;
  portalDomain: string;
  searchQueryHint: string;
  /** Optional regex patterns that uniquely identify this authority from a RERA registration number */
  numberPatterns: RegExp[];
  /** Whether the portal frequently exposes limited public details to web search */
  limitedPublicDataDefault?: boolean;
}

/**
 * Gurugram-bench cities/areas handled by HRERA Gurugram instead of HRERA Panchkula.
 */
export const HARYANA_GURUGRAM_CITIES: readonly string[] = [
  'gurugram',
  'gurgaon',
  'manesar',
  'sohna',
  'new gurgaon',
  'new gurugram',
  'dwarka expressway gurugram',
  'golf course extension',
  'pataudi',
  'farrukhnagar',
];

/**
 * Centralized mapping of Indian state RERA authorities, official portals, and ID patterns.
 */
export const RERA_AUTHORITIES: readonly ReraAuthorityConfig[] = [
  {
    id: 'up-rera',
    authorityName: 'UP RERA',
    stateName: 'Uttar Pradesh',
    stateAliases: ['uttar pradesh', 'up', 'u.p.'],
    portalUrl: 'https://www.up-rera.in/',
    portalDomain: 'up-rera.in',
    searchQueryHint: 'UP RERA up-rera.in Uttar Pradesh registered project',
    numberPatterns: [/\bUPRERA[A-Z0-9/-]{3,}\b/i],
  },
  {
    id: 'hrera-gurugram',
    authorityName: 'HRERA Gurugram',
    stateName: 'Haryana',
    stateAliases: ['haryana', 'hr'],
    cityScope: [...HARYANA_GURUGRAM_CITIES],
    portalUrl: 'https://haryanarera.gov.in/',
    portalDomain: 'haryanarera.gov.in',
    searchQueryHint: 'HRERA Gurugram haryanarera.gov.in RC/REP/HARERA/GGM registered project',
    numberPatterns: [
      /\bRC\/REP\/HARERA\/GGM\/[A-Z0-9/-]+\b/i,
      /\bRERA-GRG-[A-Z0-9/-]+\b/i,
      /\bGGM\/\d+\/\d+\/\d+\/\d+\b/i,
      /\bHARERA\/GGM\/[A-Z0-9/-]+\b/i,
    ],
  },
  {
    id: 'hrera-panchkula',
    authorityName: 'HRERA Panchkula',
    stateName: 'Haryana',
    stateAliases: ['haryana', 'hr'],
    portalUrl: 'https://haryanarera.gov.in/',
    portalDomain: 'haryanarera.gov.in',
    searchQueryHint: 'HRERA Panchkula haryanarera.gov.in HRERA-PKL registered project',
    numberPatterns: [
      /\bHRERA-PKL-[A-Z0-9/-]+\b/i,
      /\bRC\/REP\/HARERA\/PKL\/[A-Z0-9/-]+\b/i,
      /\bHARERA\/PKL\/[A-Z0-9/-]+\b/i,
    ],
  },
  {
    id: 'delhi-rera',
    authorityName: 'Delhi RERA',
    stateName: 'Delhi',
    stateAliases: ['delhi', 'new delhi', 'nct of delhi', 'nct delhi'],
    portalUrl: 'https://rera.delhi.gov.in/',
    portalDomain: 'rera.delhi.gov.in',
    searchQueryHint: 'Delhi RERA rera.delhi.gov.in registered project',
    numberPatterns: [/\bDLRERA[A-Z0-9/-]{4,}\b/i],
    limitedPublicDataDefault: true,
  },
  {
    id: 'maharera',
    authorityName: 'MahaRERA',
    stateName: 'Maharashtra',
    stateAliases: ['maharashtra', 'mh'],
    portalUrl: 'https://maharera.maharashtra.gov.in/',
    portalDomain: 'maharera.maharashtra.gov.in',
    searchQueryHint: 'MahaRERA maharera.maharashtra.gov.in maharerait.mahaonline.gov.in registered project',
    numberPatterns: [/\bP5\d{9,10}\b/i],
  },
  {
    id: 'wbrera',
    authorityName: 'WBRERA',
    stateName: 'West Bengal',
    stateAliases: ['west bengal', 'wb'],
    portalUrl: 'https://rera.wb.gov.in/',
    portalDomain: 'rera.wb.gov.in',
    searchQueryHint: 'WBRERA rera.wb.gov.in West Bengal RERA registered project',
    numberPatterns: [/\bWBRERA\/[A-Z0-9/-]{4,}\b/i, /\bHIRA\/P\/[A-Z0-9/-]{4,}\b/i],
  },
  {
    id: 'karnataka-rera',
    authorityName: 'Karnataka RERA',
    stateName: 'Karnataka',
    stateAliases: ['karnataka', 'ka'],
    portalUrl: 'https://rera.karnataka.gov.in/',
    portalDomain: 'rera.karnataka.gov.in',
    searchQueryHint: 'Karnataka RERA rera.karnataka.gov.in PRM/KA/RERA registered project',
    numberPatterns: [/\bPRM\/KA\/RERA\/[A-Z0-9/-]+\b/i, /\bACK\/KA\/RERA\/[A-Z0-9/-]+\b/i],
  },
  {
    id: 'tnrera',
    authorityName: 'TNRERA',
    stateName: 'Tamil Nadu',
    stateAliases: ['tamil nadu', 'tamilnadu', 'tn'],
    portalUrl: 'https://rera.tn.gov.in/',
    portalDomain: 'rera.tn.gov.in',
    searchQueryHint: 'TNRERA rera.tn.gov.in Tamil Nadu RERA registered project',
    numberPatterns: [/\bTN\/\d{2}\/(?:Building|Layout|Regularisation)\/\d+\/\d{4}\b/i],
  },
  {
    id: 'ts-rera',
    authorityName: 'TS RERA',
    stateName: 'Telangana',
    stateAliases: ['telangana', 'ts', 'tg'],
    portalUrl: 'https://rera.telangana.gov.in/',
    portalDomain: 'rera.telangana.gov.in',
    searchQueryHint: 'TS RERA TG RERA rera.telangana.gov.in registered project',
    numberPatterns: [/\bP0(?:11|22|24|25|28)\d{7}\b/i],
  },
  {
    id: 'ap-rera',
    authorityName: 'AP RERA',
    stateName: 'Andhra Pradesh',
    stateAliases: ['andhra pradesh', 'ap'],
    portalUrl: 'https://rera.ap.gov.in/',
    portalDomain: 'rera.ap.gov.in',
    searchQueryHint: 'AP RERA rera.ap.gov.in Andhra Pradesh registered project',
    numberPatterns: [/\bP0(?:3|6|7|8|9)\d{8,9}\b/i, /\bAPRERA[A-Z0-9/-]{3,}\b/i],
  },
  {
    id: 'gujrera',
    authorityName: 'GujRERA',
    stateName: 'Gujarat',
    stateAliases: ['gujarat', 'gj'],
    portalUrl: 'https://gujrera.gujarat.gov.in/',
    portalDomain: 'gujrera.gujarat.gov.in',
    searchQueryHint: 'GujRERA gujrera.gujarat.gov.in PR/GJ registered project',
    numberPatterns: [/\bPR\/GJ\/[A-Z0-9/-]{5,}\b/i],
  },
  {
    id: 'rera-rajasthan',
    authorityName: 'RERA Rajasthan',
    stateName: 'Rajasthan',
    stateAliases: ['rajasthan', 'rj'],
    portalUrl: 'https://rera.rajasthan.gov.in/',
    portalDomain: 'rera.rajasthan.gov.in',
    searchQueryHint: 'RERA Rajasthan rera.rajasthan.gov.in RAJ/P registered project',
    numberPatterns: [/\bRAJ\/P\/\d{4}\/\d+\b/i],
  },
  {
    id: 'mp-rera',
    authorityName: 'MP RERA',
    stateName: 'Madhya Pradesh',
    stateAliases: ['madhya pradesh', 'mp'],
    portalUrl: 'https://rera.mp.gov.in/',
    portalDomain: 'rera.mp.gov.in',
    searchQueryHint: 'MP RERA rera.mp.gov.in Madhya Pradesh registered project',
    numberPatterns: [/\bP-(?:BPL|IND|GWL|JBP|UJN|SGR|RTM|DWS|SWR|OTH)-\d{2}-\d+\b/i],
  },
  {
    id: 'punjab-rera',
    authorityName: 'Punjab RERA',
    stateName: 'Punjab',
    stateAliases: ['punjab', 'pb'],
    portalUrl: 'https://rera.punjab.gov.in/',
    portalDomain: 'rera.punjab.gov.in',
    searchQueryHint: 'Punjab RERA rera.punjab.gov.in PBRERA registered project',
    numberPatterns: [/\bPBRERA-[A-Z0-9/-]{5,}\b/i],
  },
  {
    id: 'k-rera',
    authorityName: 'K-RERA',
    stateName: 'Kerala',
    stateAliases: ['kerala', 'kl'],
    portalUrl: 'https://rera.kerala.gov.in/',
    portalDomain: 'rera.kerala.gov.in',
    searchQueryHint: 'K-RERA rera.kerala.gov.in Kerala RERA registered project',
    numberPatterns: [/\bK-RERA\/PRJ\/[A-Z0-9/-]+\b/i],
  },
  {
    id: 'goa-rera',
    authorityName: 'Goa RERA',
    stateName: 'Goa',
    stateAliases: ['goa', 'ga'],
    portalUrl: 'https://rera.goa.gov.in/',
    portalDomain: 'rera.goa.gov.in',
    searchQueryHint: 'Goa RERA rera.goa.gov.in PRGO registered project',
    numberPatterns: [/\bPRGO\d{6,}\b/i],
  },
  {
    id: 'orera',
    authorityName: 'ORERA',
    stateName: 'Odisha',
    stateAliases: ['odisha', 'orissa', 'od'],
    portalUrl: 'https://rera.odisha.gov.in/',
    portalDomain: 'rera.odisha.gov.in',
    searchQueryHint: 'ORERA rera.odisha.gov.in Odisha RERA registered project',
    numberPatterns: [/\b(?:RP|MP)\/\d{2}\/\d{4}\/\d{5}\b/i, /\bORERA[A-Z0-9/-]{3,}\b/i],
  },
  {
    id: 'bihar-rera',
    authorityName: 'Bihar RERA',
    stateName: 'Bihar',
    stateAliases: ['bihar', 'br'],
    portalUrl: 'https://rera.bihar.gov.in/',
    portalDomain: 'rera.bihar.gov.in',
    searchQueryHint: 'Bihar RERA rera.bihar.gov.in BRERAP registered project',
    numberPatterns: [/\bBRERAP[A-Z0-9/-]{4,}\b/i],
    limitedPublicDataDefault: true,
  },
] as const;
