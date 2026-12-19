/**
 * Feature: Centralized RERA Saathi Application Configuration
 *
 * This module acts as the single centralized configuration registry shared between
 * the Express/WebSocket backend and the React frontend. Every model name, voice
 * setting, animation spring curve, API route, audio sample rate, file upload limit,
 * official portal URL, and mandatory legal disclaimer lives here.
 *
 * Use Cases:
 * 1. Gemini Model Governance: Configure the latest Gemini Flash model (gemini-4-hydrogen)
 *    for search-grounded reasoning and vision, plus Gemini Live (gemini-4-live) for
 *    real-time bidirectional Hindi/Hinglish/English voice conversations.
 * 2. Apple-Inspired Motion Physics: Centralize spring timing (bounce: 0, ~0.4s) for
 *    screens, cards, and reports, and flick/swipe bounce springs for dismissible sheets.
 * 3. Audio & Upload Contracts: Define 16 kHz mic capture / 24 kHz playback PCM rates
 *    required by Gemini Live API and max upload sizes for photos and PDFs.
 * 4. Official UP Portals & Disclaimers: Maintain exact user-mandated disclaimers and
 *    official verification links (UP RERA, UP Bhulekh) in both English and Hindi.
 */

import { RERA_AUTHORITIES } from './reraAuthorities.ts';

export { HARYANA_GURUGRAM_CITIES, RERA_AUTHORITIES, type ReraAuthorityConfig } from './reraAuthorities.ts';

export const APP_CONFIG = {
  app: {
    name: 'RERA Saathi',
    port: 3000,
    languageStorageKey: 'rera_saathi_lang_v1',
    uiBundleCachePrefix: 'rera_saathi_ui_bundle_v2_',
    recentChecksStorageKey: 'rera_saathi_recent_v1',
    defaultRegion: 'Uttar Pradesh (UP RERA)',
  },
  trustScore: {
    weights: {
      legalStatus: 25,
      completion: 25,
      complaints: 20,
      builderRecord: 15,
      compliance: 15,
    },
    maxScoreCap: 98,
    safeMinScore: 85,
    checkMinScore: 60,
    highConfidenceMinOfficialFactors: 4,
    mediumConfidenceMinOfficialFactors: 2,
    cacheTtlMs: 7 * 24 * 60 * 60 * 1000, // 7 days
    cacheFilePath: '.cache/project-trust-cache.json',
    translationCacheFilePath: '.cache/ui-translations-cache.json',
  },
  ai: {
    models: {
      flashReasoning: 'gemini-4-hydrogen',
      projectCheck: 'gemini-4-hydrogen',
      agreementVision: 'gemini-4-hydrogen',
      plotCheck: 'gemini-4-hydrogen',
      saathiTextChat: 'gemini-4-hydrogen',
      translation: 'gemini-4-hydrogen',
      liveVoice: 'gemini-4-live',
      /** Live voice model used when the server runs on Vertex AI. */
      liveVoiceVertex: 'gemini-3.8-live',
    },
    /** Vertex AI regions, used only when GEMINI_USE_VERTEX=true. */
    vertex: {
      location: 'global',
      liveLocation: 'asia-south1',
    },
    thinkingLevels: {
      projectCheck: 'low' as const,
      agreementVision: 'medium' as const,
      plotCheck: 'low' as const,
      saathiTextChat: 'low' as const,
      translation: 'low' as const,
    },
    live: {
      apiVersion: 'v1beta' as const,
      voiceName: 'Kore',
      inputSampleRate: 16000,
      outputSampleRate: 24000,
      wsPath: '/ws/live',
    },
    userAgent: 'aistudio-build',
    maxRetries: 2,
    retryBaseDelayMs: 600,
  },
  /** Usage caps that protect the Google Cloud balance on this public app. */
  limits: {
    requestsPerVisitorPerHour: 30,
    geminiCallsPerDay: 150,
    voiceSessionsPerVisitorPerHour: 8,
    voiceSessionsPerDay: 25,
    voiceSessionMaxMs: 5 * 60 * 1000,
  },
  uploads: {
    maxFileSizeBytes: 12 * 1024 * 1024, // 12 MB
    acceptedAgreementTypes: ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'],
    acceptedPlotImageTypes: ['image/jpeg', 'image/png', 'image/webp'],
  },
  motion: {
    /** Apple-inspired smooth spring: bounce 0, ~0.4s visual duration */
    screenSpring: {
      type: 'spring' as const,
      bounce: 0,
      visualDuration: 0.4,
      restDelta: 0.01,
    },
    /** Slight bounce reserved exclusively for user swipes/flicks */
    flickSpring: {
      type: 'spring' as const,
      bounce: 0.22,
      visualDuration: 0.38,
    },
    /** Origin-anchored popover spring */
    popoverSpring: {
      type: 'spring' as const,
      bounce: 0,
      visualDuration: 0.28,
    },
    /** Instant tactile button press reaction */
    tapScale: 0.97,
    reducedFade: {
      duration: 0.18,
      ease: 'easeOut' as const,
    },
  },
  portals: {
    upReraUrl: 'https://www.up-rera.in/',
    upBhulekhUrl: 'https://upbhulekh.gov.in/',
    reraAuthorities: RERA_AUTHORITIES,
  },
  disclaimers: {
    project: {
      en: "For guidance only. Verify on your state's official RERA portal before paying any money.",
      hi: 'केवल मार्गदर्शन के लिए। कोई भी पैसा देने से पहले अपने राज्य के आधिकारिक RERA पोर्टल पर सत्यापन करें।',
    },
    plot: {
      en: 'For guidance only. This does not verify ownership. Check records with the local authority before paying.',
      hi: 'केवल मार्गदर्शन के लिए। यह मालिकाना हक की पुष्टि नहीं करता। पैसे देने से पहले स्थानीय प्राधिकरण से रिकॉर्ड जांचें।',
    },
  },
  map: {
    tileUrl: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '© OpenStreetMap contributors',
    nominatimSearchUrl: 'https://nominatim.openstreetmap.org/search',
    defaultCenter: [22.5, 79.0] as readonly [number, number],
    defaultZoom: 5,
    addressSearchZoom: 16,
    geolocationZoom: 17,
    circleRadiusMeters: 60,
    pinColor: '#3E4A3D',
    circleColor: '#9AA68E',
  },
  apiRoutes: {
    health: '/api/health',
    projectCheck: '/api/project/check',
    agreementAnalyze: '/api/agreement/analyze',
    plotCheck: '/api/plot/check',
    saathiChat: '/api/saathi/chat',
    translateUi: '/api/translate/ui',
  },
  assets: {
    heroSkylinePath: '/hero-skyline.jpg',
  },
} as const;
