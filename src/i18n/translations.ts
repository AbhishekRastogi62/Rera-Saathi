/**
 * Feature: Bilingual Hindi & English Copy Dictionary (i18n)
 *
 * This module stores all user-facing strings for RERA Saathi in warm, plain-language
 * English and natural, everyday Hindi suited for first-time home buyers, NRIs, and
 * families in Tier 2/3 Uttar Pradesh cities.
 *
 * Use Cases:
 * 1. Instant Language Switching: Toggle the entire interface seamlessly between English
 *    and हिंदी via the frosted-glass top bar toggle.
 * 2. Consistent Legal Disclaimers: Ensure official UP RERA and plot ownership
 *    disclaimers appear cleanly in the active language.
 * 3. Accessible Labels: Provide descriptive aria-labels, permission-denied recovery
 *    messages, and clear back-navigation captions in both languages.
 */

import type { AppLanguage, RiskScore } from '../types/rera.ts';
import { logFunctionCall } from '../utils/logger.ts';

export interface TranslationBundle {
  appName: string;
  tagline: string;
  regionBadge: string;
  backHome: string;
  menuLabel: string;
  helpTitle: string;
  helpSubtitle: string;
  officialUpRera: string;
  officialUpBhulekh: string;
  homeIntro: string;
  recentChecksTitle: string;
  cards: {
    voice: { title: string; subtitle: string; hint: string };
    project: { title: string; subtitle: string; hint: string };
    agreement: { title: string; subtitle: string; hint: string };
    plot: { title: string; subtitle: string; hint: string };
  };
  scores: Record<RiskScore, { label: string; short: string }>;
  voice: {
    title: string;
    subtitle: string;
    ready: string;
    tapToSpeak: string;
    tapToStop: string;
    connecting: string;
    listening: string;
    speaking: string;
    endCall: string;
    typePlaceholder: string;
    sendButton: string;
    tryAsking: string;
    sampleQuestions: string[];
    micDeniedTitle: string;
    micDeniedBody: string;
    captionsTitle: string;
    emptyCaptions: string;
    sourcesLabel: string;
  };
  nav: {
    home: string;
    check: string;
    scan: string;
    documents: string;
    profile: string;
    primaryNavAria: string;
    desktopNavAria: string;
  };
  documents: {
    title: string;
    all: string;
    agreements: string;
    plots: string;
    reports: string;
    categoriesAria: string;
    emptyAgreementsTitle: string;
    emptyChecksTitle: string;
    emptyChecksBody: string;
  };
  profile: {
    title: string;
    checksSavedSingular: string;
    checksSavedPlural: string;
    myActivity: string;
    preferences: string;
    language: string;
    allLanguagesHint: string;
    translatingUi: string;
    coverage: string;
    allIndiaCoverage: string;
    verificationHelp: string;
  };
  guidanceSteps: string[];
  project: {
    title: string;
    subtitle: string;
    inputLabel: string;
    inputPlaceholder: string;
    speakInputAria: string;
    checkButton: string;
    checking: string;
    emptyError: string;
    quickExamplesLabel: string;
    quickExamples: string[];
    reportTitle: string;
    downloadPdf: string;
    downloadingPdf: string;
    reraStatusLabel: string;
    reraNumberLabel: string;
    possessionLabel: string;
    possessionVsTodayLabel: string;
    builderRecordLabel: string;
    complaintsLabel: string;
    redFlagsLabel: string;
    questionsLabel: string;
    sourcesLabel: string;
    noComplaintsFound: string;
    noRedFlagsFound: string;
    checkAnother: string;
    micUnsupported: string;
    foundInLabel: string;
    checkedOnAuthorityLabel: string;
    disambiguateTitle: string;
    disambiguateSubtitle: string;
    noReraBadge: string;
    noReraWarningBody: string;
    limitedPortalDataTitle: string;
    openOfficialPortal: string;
    disclaimer: string;
    whyThisScoreTitle: string;
    confidenceHigh: string;
    confidenceMedium: string;
    confidenceLow: string;
    notEnoughVerifiedData: string;
    missingFactsHeading: string;
    officialBadge: string;
    thirdPartyBadge: string;
    notAvailablePoints: string;
    noSourceFound: string;
    safeLabel: string;
    checkLabel: string;
    riskyLabel: string;
  };
  agreement: {
    title: string;
    subtitle: string;
    uploadTitle: string;
    uploadHint: string;
    chooseFileButton: string;
    takePhotoButton: string;
    analyzeButton: string;
    analyzing: string;
    fileRequiredError: string;
    fileTooLargeError: string;
    cameraDeniedBody: string;
    summaryTitle: string;
    keyTermsTitle: string;
    riskyClausesTitle: string;
    missingProtectionsTitle: string;
    highRiskLabel: string;
    watchOutLabel: string;
    whatToAskLabel: string;
    analyzeAnother: string;
    noRiskyClauses: string;
  };
  plot: {
    title: string;
    subtitle: string;
    addressLabel: string;
    addressPlaceholder: string;
    useLocationButton: string;
    locating: string;
    locationCaptured: string;
    locationDeniedTitle: string;
    locationDeniedBody: string;
    photoLabel: string;
    uploadPhotoButton: string;
    takePhotoButton: string;
    removePhoto: string;
    checkPlotButton: string;
    checkingPlot: string;
    inputRequiredError: string;
    reportTitle: string;
    colonyStatusLabel: string;
    masterPlanLabel: string;
    demolitionNewsLabel: string;
    photoNotesLabel: string;
    reasonsLabel: string;
    checklistTitle: string;
    checklistSubtitle: string;
    sourcesLabel: string;
    downloadPdf: string;
    checkAnother: string;
    noDemolitionNews: string;
    openPortal: string;
    disclaimer: string;
    pinFallback: string;
    previewChecklist: string[];
  };
  common: {
    loadingPleaseWait: string;
    retry: string;
    close: string;
    errorTitle: string;
    done: string;
    checkedOn: string;
    verifiedSource: string;
  };
}

export const EN_BUNDLE: TranslationBundle = {
  appName: 'RERA Saathi',
  tagline: 'Check before you pay.',
  regionBadge: 'All-India · RERA Auto-Detect',
  backHome: 'Home',
  menuLabel: 'Quick links and help',
  helpTitle: 'Official Verification Portals',
  helpSubtitle: 'Always double-check records directly before booking.',
  officialUpRera: 'UP RERA Official Portal',
  officialUpBhulekh: 'UP Bhulekh Land Records',
  homeIntro: 'Pick how you want to verify a flat, builder, agreement, or plot.',
  recentChecksTitle: 'Recent checks on this device',
  cards: {
    voice: {
      title: 'Talk to Saathi',
      subtitle: 'Ask in Hindi, Hinglish, or English by voice or text',
      hint: 'Live voice guide',
    },
    project: {
      title: 'Check a Project',
      subtitle: 'RERA status, possession date, complaints & trust report',
      hint: 'All-India RERA',
    },
    agreement: {
      title: 'Read my Agreement',
      subtitle: 'Upload a photo or PDF to spot hidden charges & risky clauses',
      hint: 'Simple explanation',
    },
    plot: {
      title: 'Check a Plot',
      subtitle: 'Land & houses: unauthorised colony, master plan & Bhulekh checklist',
      hint: 'Non-RERA land',
    },
  },
  scores: {
    green: { label: 'Safe', short: 'Safe' },
    amber: { label: 'Check', short: 'Check' },
    red: { label: 'Risky', short: 'Risky' },
  },
  nav: {
    home: 'Home',
    check: 'Check',
    scan: 'Scan',
    documents: 'Documents',
    profile: 'Profile',
    primaryNavAria: 'Primary navigation',
    desktopNavAria: 'Desktop navigation',
  },
  documents: {
    title: 'Documents',
    all: 'All',
    agreements: 'Agreements',
    plots: 'Plots',
    reports: 'Reports',
    categoriesAria: 'Document categories',
    emptyAgreementsTitle: 'Agreements are reviewed privately in-session',
    emptyChecksTitle: 'No saved checks on this device yet',
    emptyChecksBody:
      'Project Trust Reports and Plot Risk checks you run on this device appear here automatically.',
  },
  profile: {
    title: 'Profile',
    checksSavedSingular: 'check saved',
    checksSavedPlural: 'checks saved',
    myActivity: 'MY ACTIVITY',
    preferences: 'PREFERENCES',
    language: 'Language',
    allLanguagesHint: '10 Indian languages powered by Google',
    translatingUi: 'Translating interface…',
    coverage: 'Coverage',
    allIndiaCoverage: 'All-India (Auto-detected)',
    verificationHelp: 'VERIFICATION & HELP',
  },
  guidanceSteps: [
    'Open "Registered Projects" on your state RERA portal and search the project name or RERA registration number.',
    'Check the original vs extended possession date, quarterly progress filings, Occupation Certificate (OC), and any RERA orders.',
    'For standalone plots or houses, check khatauni & khasra ownership directly on the state land records portal (e.g. upbhulekh.gov.in).',
  ],
  voice: {
    title: 'Talk to Saathi',
    subtitle: 'Speak naturally in Hindi, Hinglish or English, or type below.',
    ready: 'READY',
    tapToSpeak: 'Tap to start talking',
    tapToStop: 'Tap to stop',
    connecting: 'CONNECTING…',
    listening: 'LISTENING · HINDI & ENGLISH',
    speaking: 'SAATHI IS SPEAKING',
    endCall: 'Tap to stop',
    typePlaceholder: 'Or type a question, e.g. Kya Gaur City 2 ka RERA approval hai?',
    sendButton: 'Ask',
    tryAsking: 'Try asking',
    sampleQuestions: [
      'Kya Gaur City 2 ka RERA approval hai?',
      'UP RERA number online kaise check karein?',
      'Builder possession late kare to mujhe kya interest milega?',
    ],
    micDeniedTitle: 'Microphone permission was not granted',
    micDeniedBody:
      'No problem — allow microphone access in your browser settings whenever you are ready, or type your question in the box below.',
    captionsTitle: 'Live captions',
    emptyCaptions: 'Tap the mic button above or pick a sample question to begin.',
    sourcesLabel: 'Sources',
  },
  project: {
    title: 'Check a Project',
    subtitle: 'Enter any project name, builder name, or RERA registration number in India.',
    inputLabel: 'Project name, builder, or RERA number',
    inputPlaceholder: 'e.g. DLF The Camellias, Gaur City 2, Lodha Palava, or P51700001234',
    speakInputAria: 'Speak project or builder name',
    checkButton: 'Check Project',
    checking: 'Checking state RERA portal, developer records & NCLT filings…',
    emptyError: 'Please enter a project name, builder name, or RERA number first.',
    quickExamplesLabel: 'Popular searches across India',
    quickExamples: [
      'DLF The Camellias, Gurugram',
      'Gaur City 2, Greater Noida West',
      'Lodha Palava, Thane',
      'ATS Destinaire, Greater Noida West',
    ],
    reportTitle: 'Project Trust Report',
    downloadPdf: 'Download as PDF',
    downloadingPdf: 'Preparing PDF…',
    reraStatusLabel: 'RERA Registration Status',
    reraNumberLabel: 'RERA Registration Number',
    possessionLabel: 'Promised Possession Date',
    possessionVsTodayLabel: 'Possession vs Today',
    builderRecordLabel: 'Builder Track Record',
    complaintsLabel: 'Complaints & Public News',
    redFlagsLabel: 'Red Flags to Watch',
    questionsLabel: 'Questions to Ask the Builder',
    sourcesLabel: 'Public Sources Checked',
    noComplaintsFound: 'No major public complaints surfaced in recent web results. Still verify on your state RERA portal.',
    noRedFlagsFound: 'No obvious public red flags found, but always check allotment terms and RERA quarterly updates.',
    checkAnother: 'Check another project',
    micUnsupported: 'Voice typing is not available in this browser. Please type the project name.',
    foundInLabel: 'Found in',
    checkedOnAuthorityLabel: 'Checked on',
    disambiguateTitle: 'We found projects in more than one city',
    disambiguateSubtitle: 'Tap the city and builder you want to check to generate its state RERA Trust Report.',
    noReraBadge: 'No RERA registration found',
    noReraWarningBody:
      'We could not find an active RERA registration for this project on the state RERA portal. Do not pay any booking amount until you verify an official registration certificate.',
    limitedPortalDataTitle: 'Limited public data on this state RERA portal',
    openOfficialPortal: 'Official Portal',
    disclaimer:
      "For guidance only. Verify on your state's official RERA portal before paying any money.",
    whyThisScoreTitle: 'Why this score',
    confidenceHigh: 'High confidence',
    confidenceMedium: 'Medium confidence',
    confidenceLow: 'Low confidence',
    notEnoughVerifiedData: 'Not enough verified data',
    missingFactsHeading: 'What is missing or unverified from official records',
    officialBadge: 'Official',
    thirdPartyBadge: 'Third-party',
    notAvailablePoints: 'Not available',
    noSourceFound: 'No verified source found',
    safeLabel: 'Safe',
    checkLabel: 'Check',
    riskyLabel: 'Risky',
  },
  agreement: {
    title: 'Read my Agreement',
    subtitle: 'Upload a photo or PDF of a builder-buyer agreement, allotment letter, or brochure.',
    uploadTitle: 'Choose a clear photo or PDF',
    uploadHint: 'Supports JPG, PNG, WebP, or PDF up to 12 MB.',
    chooseFileButton: 'Upload Photo or PDF',
    takePhotoButton: 'Take a Photo',
    analyzeButton: 'Explain & Spot Risky Clauses',
    analyzing: 'Reading your document carefully…',
    fileRequiredError: 'Please attach a photo or PDF of your document before continuing.',
    fileTooLargeError: 'This file is larger than 12 MB. Please upload a smaller photo or PDF.',
    cameraDeniedBody:
      'Camera permission was declined. You can still pick an existing photo or PDF from your phone storage.',
    summaryTitle: 'In Simple Words',
    keyTermsTitle: 'Key Details Found',
    riskyClausesTitle: 'Risky Clauses to Review',
    missingProtectionsTitle: 'Important Protections to Confirm',
    highRiskLabel: 'High Risk',
    watchOutLabel: 'Watch Out',
    whatToAskLabel: 'What to ask or negotiate',
    analyzeAnother: 'Check another document',
    noRiskyClauses: 'No glaring one-sided clauses were detected on the uploaded pages. Still have a local property lawyer review the full signed draft.',
  },
  plot: {
    title: 'Check a Plot',
    subtitle: 'For land and independent houses where RERA does not apply.',
    addressLabel: 'Address, colony, sector, or village / khasra area',
    addressPlaceholder: 'e.g. Bisrakh Jalalpur Khasra 142, Greater Noida West',
    useLocationButton: 'Use my location',
    locating: 'Getting GPS location…',
    locationCaptured: 'GPS location shared',
    locationDeniedTitle: 'Location access was denied',
    locationDeniedBody:
      'That is completely fine — simply type the colony, village, sector, or khasra area above and we will check public records for that area.',
    photoLabel: 'Site or plot photo (optional)',
    uploadPhotoButton: 'Upload Photo',
    takePhotoButton: 'Take Photo',
    removePhoto: 'Remove photo',
    checkPlotButton: 'Check Plot Safety',
    checkingPlot: 'Checking unauthorised colony lists, master plan & local news…',
    inputRequiredError: 'Please tap "Use my location" or type a colony, address, or village/khasra area.',
    reportTitle: 'Plot Risk Report',
    colonyStatusLabel: 'Unauthorised Colony Check',
    masterPlanLabel: 'Master Plan & Land Use',
    demolitionNewsLabel: 'Demolition & Sealing News',
    photoNotesLabel: 'Notes from Your Site Photo',
    reasonsLabel: 'Key Reasons for This Rating',
    checklistTitle: 'Documents You Must Verify',
    checklistSubtitle: 'Tap each item as you verify it with the seller or authority.',
    sourcesLabel: 'Public Sources Checked',
    downloadPdf: 'Download as PDF',
    checkAnother: 'Check another plot',
    noDemolitionNews: 'No recent demolition or sealing news appeared in public search results for this exact area. Still verify directly with the local development authority.',
    openPortal: 'Open portal',
    disclaimer:
      'For guidance only. This does not verify ownership. Check records with the local authority before paying.',
    pinFallback: 'Pin GPS or enter Khasra locality',
    previewChecklist: ['Khatauni', 'Khasra', 'Approved layout map', 'Mutation (dakhil-kharij)'],
  },
  common: {
    loadingPleaseWait: 'Please wait a moment…',
    retry: 'Try again',
    close: 'Close',
    errorTitle: 'Could not complete check',
    done: 'Done',
    checkedOn: 'Checked on',
    verifiedSource: 'Source',
  },
};

export const HI_BUNDLE: TranslationBundle = {
  appName: 'RERA साथी',
  tagline: 'पैसे देने से पहले जांचें।',
  regionBadge: 'संपूर्ण भारत · RERA ऑटो-डिटेक्ट',
  backHome: 'होम',
  menuLabel: 'आधिकारिक पोर्टल और मदद',
  helpTitle: 'आधिकारिक सत्यापन पोर्टल',
  helpSubtitle: 'बुकिंग से पहले सरकारी पोर्टल पर सीधे जांच ज़रूर करें।',
  officialUpRera: 'UP RERA आधिकारिक पोर्टल',
  officialUpBhulekh: 'UP भूलेख (खसरा / खतौनी)',
  homeIntro: 'चुनें कि आप फ्लैट, बिल्डर, एग्रीमेंट या प्लॉट की जांच कैसे करना चाहते हैं।',
  recentChecksTitle: 'हाल की जांच',
  cards: {
    voice: {
      title: 'साथी से बात करें',
      subtitle: 'हिंदी, हिंग्लिश या अंग्रेज़ी में बोलकर या लिखकर सवाल पूछें',
      hint: 'लाइव वॉइस गाइड',
    },
    project: {
      title: 'प्रोजेक्ट जांचें',
      subtitle: 'RERA स्थिति, पज़ेशन तारीख, शिकायतें और ट्रस्ट रिपोर्ट',
      hint: 'पूरे भारत का RERA',
    },
    agreement: {
      title: 'मेरा एग्रीमेंट पढ़ें',
      subtitle: 'फ़ोटो या PDF अपलोड करें — छिपे चार्ज और जोखिम भरे क्लॉज़ जानें',
      hint: 'सरल हिंदी में',
    },
    plot: {
      title: 'प्लॉट जांचें',
      subtitle: 'ज़मीन व मकान: अवैध कॉलोनी, मास्टर प्लान और भूलेख चेकलिस्ट',
      hint: 'गैर-RERA ज़मीन',
    },
  },
  scores: {
    green: { label: 'सुरक्षित (Safe)', short: 'सुरक्षित' },
    amber: { label: 'जांचें (Check)', short: 'जांचें' },
    red: { label: 'जोखिम भरा (Risky)', short: 'जोखिम' },
  },
  nav: {
    home: 'होम',
    check: 'जांच',
    scan: 'स्कैन',
    documents: 'दस्तावेज़',
    profile: 'प्रोफ़ाइल',
    primaryNavAria: 'मुख्य नेविगेशन',
    desktopNavAria: 'डेस्कटॉप नेविगेशन',
  },
  documents: {
    title: 'दस्तावेज़',
    all: 'सभी',
    agreements: 'एग्रीमेंट',
    plots: 'प्लॉट',
    reports: 'रिपोर्ट',
    categoriesAria: 'दस्तावेज़ श्रेणी',
    emptyAgreementsTitle: 'एग्रीमेंट केवल आपके सेशन में पढ़े जाते हैं',
    emptyChecksTitle: 'इस डिवाइस पर अभी कोई जांच सेव नहीं है',
    emptyChecksBody: 'जब आप कोई प्रोजेक्ट या प्लॉट जांचेंगे, तो उसकी रिपोर्ट यहाँ दिखाई देगी।',
  },
  profile: {
    title: 'प्रोफ़ाइल',
    checksSavedSingular: 'जांच इस डिवाइस पर',
    checksSavedPlural: 'जांच इस डिवाइस पर',
    myActivity: 'मेरी गतिविधि',
    preferences: 'प्राथमिकताएं',
    language: 'भाषा',
    allLanguagesHint: 'Google द्वारा समर्थित 10 भारतीय भाषाएँ',
    translatingUi: 'भाषा बदली जा रही है…',
    coverage: 'कवरेज क्षेत्र',
    allIndiaCoverage: 'संपूर्ण भारत (ऑटो-डिटेक्ट)',
    verificationHelp: 'सहायता और पोर्टल',
  },
  guidanceSteps: [
    'अपने राज्य के RERA पोर्टल पर "Registered Projects" खोलें और प्रोजेक्ट का नाम या RERA नंबर खोजें।',
    'प्रोजेक्ट की मूल व संशोधित पज़ेशन तारीख, तिमाही प्रगति, OC और बिल्डर पर चल रहे आदेश देखें।',
    'प्लॉट या स्वतंत्र मकान के लिए राज्य के भूलेख पोर्टल (जैसे upbhulekh.gov.in) पर खसरा और खतौनी जांचें।',
  ],
  voice: {
    title: 'साथी से बात करें',
    subtitle: 'हिंदी, हिंग्लिश या अंग्रेज़ी में आराम से बोलें, या नीचे लिखें।',
    ready: 'तैयार',
    tapToSpeak: 'बात शुरू करने के लिए टैप करें',
    tapToStop: 'रोकने के लिए टैप करें',
    connecting: 'जुड़ रहे हैं…',
    listening: 'सुन रहे हैं · हिंदी व अंग्रेज़ी',
    speaking: 'साथी बोल रहा है',
    endCall: 'रोकने के लिए टैप करें',
    typePlaceholder: 'या यहाँ लिखें, जैसे: क्या गौर सिटी 2 का RERA अप्रूवल है?',
    sendButton: 'पूछें',
    tryAsking: 'यह पूछकर देखें',
    sampleQuestions: [
      'क्या गौर सिटी 2 का RERA अप्रूवल है?',
      'UP RERA नंबर ऑनलाइन कैसे चेक करें?',
      'अगर बिल्डर पज़ेशन में देरी करे तो मुझे क्या अधिकार हैं?',
    ],
    micDeniedTitle: 'माइक्रोफ़ोन की अनुमति नहीं मिली',
    micDeniedBody:
      'कोई बात नहीं — आप जब चाहें ब्राउज़र सेटिंग्स से माइक्रोफ़ोन चालू कर सकते हैं, या अभी नीचे लिखकर अपना सवाल पूछें।',
    captionsTitle: 'लाइव बातचीत',
    emptyCaptions: 'शुरू करने के लिए ऊपर माइक बटन को टैप करें या कोई उदाहरण चुनें।',
    sourcesLabel: 'स्रोत',
  },
  project: {
    title: 'प्रोजेक्ट जांचें',
    subtitle: 'भारत के किसी भी प्रोजेक्ट का नाम, बिल्डर का नाम या RERA रजिस्ट्रेशन नंबर दर्ज करें।',
    inputLabel: 'प्रोजेक्ट, बिल्डर या RERA नंबर',
    inputPlaceholder: 'जैसे: DLF The Camellias, Gaur City 2, Lodha Palava, या P51700001234',
    speakInputAria: 'प्रोजेक्ट या बिल्डर का नाम बोलें',
    checkButton: 'प्रोजेक्ट जांचें',
    checking: 'राज्य के RERA पोर्टल, बिल्डर रिकॉर्ड और NCLT फ़ाइलिंग जांची जा रही हैं…',
    emptyError: 'कृपया पहले प्रोजेक्ट का नाम, बिल्डर का नाम या RERA नंबर लिखें।',
    quickExamplesLabel: 'भारत के प्रमुख प्रोजेक्ट',
    quickExamples: [
      'DLF The Camellias, Gurugram',
      'Gaur City 2, Greater Noida West',
      'Lodha Palava, Thane',
      'ATS Destinaire, Greater Noida West',
    ],
    reportTitle: 'प्रोजेक्ट ट्रस्ट रिपोर्ट',
    downloadPdf: 'PDF डाउनलोड करें',
    downloadingPdf: 'PDF तैयार हो रही है…',
    reraStatusLabel: 'RERA रजिस्ट्रेशन स्थिति',
    reraNumberLabel: 'RERA रजिस्ट्रेशन नंबर',
    possessionLabel: 'वादा की गई पज़ेशन तारीख',
    possessionVsTodayLabel: 'आज के मुकाबले पज़ेशन स्थिति',
    builderRecordLabel: 'बिल्डर का पिछला रिकॉर्ड',
    complaintsLabel: 'शिकायतें और खबरें',
    redFlagsLabel: 'ध्यान देने योग्य जोखिम',
    questionsLabel: 'बिल्डर से पूछने योग्य सवाल',
    sourcesLabel: 'जांचे गए सार्वजनिक स्रोत',
    noComplaintsFound: 'ताज़ा सार्वजनिक खबरों में बड़ी शिकायत नहीं मिली। फिर भी अपने राज्य के RERA पोर्टल पर ज़रूर जांचें।',
    noRedFlagsFound: 'कोई बड़ा सार्वजनिक खतरा नहीं दिखा, लेकिन अलॉटमेंट शर्तें और RERA तिमाही अपडेट ज़रूर देखें।',
    checkAnother: 'दूसरा प्रोजेक्ट जांचें',
    micUnsupported: 'इस ब्राउज़र में वॉइस टाइपिंग उपलब्ध नहीं है। कृपया नाम टाइप करें।',
    foundInLabel: 'स्थान मिला',
    checkedOnAuthorityLabel: 'जांच प्राधिकरण',
    disambiguateTitle: 'यह नाम एक से अधिक शहरों में मिला',
    disambiguateSubtitle: 'सही शहर और बिल्डर वाले कार्ड पर टैप करें ताकि उस राज्य के RERA से रिपोर्ट बन सके।',
    noReraBadge: 'No RERA registration found',
    noReraWarningBody:
      'राज्य के RERA पोर्टल पर इस प्रोजेक्ट का कोई सक्रिय रजिस्ट्रेशन नहीं मिला। आधिकारिक RERA प्रमाणपत्र जांचे बिना कोई बुकिंग राशि न दें।',
    limitedPortalDataTitle: 'इस राज्य के RERA पोर्टल पर सीमित सार्वजनिक जानकारी उपलब्ध है',
    openOfficialPortal: 'आधिकारिक पोर्टल',
    disclaimer:
      'केवल मार्गदर्शन के लिए। कोई भी पैसा देने से पहले अपने राज्य के आधिकारिक RERA पोर्टल पर सत्यापन करें।',
    whyThisScoreTitle: 'यह स्कोर क्यों मिला',
    confidenceHigh: 'उच्च विश्वास (High)',
    confidenceMedium: 'मध्यम विश्वास (Medium)',
    confidenceLow: 'कम विश्वास (Low)',
    notEnoughVerifiedData: 'पर्याप्त सत्यापित डेटा नहीं',
    missingFactsHeading: 'आधिकारिक रिकॉर्ड से क्या जानकारी गायब या असत्यापित है',
    officialBadge: 'आधिकारिक',
    thirdPartyBadge: 'थर्ड-पार्टी',
    notAvailablePoints: 'उपलब्ध नहीं',
    noSourceFound: 'कोई सत्यापित स्रोत नहीं मिला',
    safeLabel: 'सुरक्षित',
    checkLabel: 'जांचें',
    riskyLabel: 'जोखिम',
  },
  agreement: {
    title: 'मेरा एग्रीमेंट पढ़ें',
    subtitle: 'बिल्डर-बायर एग्रीमेंट, अलॉटमेंट लेटर या ब्रोशर की फ़ोटो या PDF अपलोड करें।',
    uploadTitle: 'साफ़ फ़ोटो या PDF चुनें',
    uploadHint: 'JPG, PNG, WebP या PDF (अधिकतम 12 MB)।',
    chooseFileButton: 'फ़ोटो या PDF अपलोड करें',
    takePhotoButton: 'फ़ोटो खींचें',
    analyzeButton: 'सरल भाषा में समझें व जोखिम देखें',
    analyzing: 'आपके दस्तावेज़ को ध्यान से पढ़ा जा रहा है…',
    fileRequiredError: 'आगे बढ़ने से पहले कृपया दस्तावेज़ की फ़ोटो या PDF चुनें।',
    fileTooLargeError: 'फ़ाइल 12 MB से बड़ी है। कृपया छोटी फ़ोटो या PDF अपलोड करें।',
    cameraDeniedBody:
      'कैमरे की अनुमति नहीं मिली। आप फ़ोन की गैलरी या फ़ाइलों से फ़ोटो/PDF चुन सकते हैं।',
    summaryTitle: 'सरल शब्दों में सार',
    keyTermsTitle: 'मुख्य विवरण',
    riskyClausesTitle: 'जोखिम भरी शर्तें (Risky Clauses)',
    missingProtectionsTitle: 'ये सुरक्षा बिंदु ज़रूर जांचें',
    highRiskLabel: 'अधिक जोखिम',
    watchOutLabel: 'सावधान रहें',
    whatToAskLabel: 'बिल्डर से क्या पूछें या बदलवाएँ',
    analyzeAnother: 'दूसरा दस्तावेज़ जांचें',
    noRiskyClauses: 'अपलोड किए गए पन्नों में कोई स्पष्ट एकतरफ़ा शर्त नहीं दिखी। हस्ताक्षर से पहले पूरे ड्राफ़्ट को वकील से ज़रूर दिखवाएँ।',
  },
  plot: {
    title: 'प्लॉट जांचें',
    subtitle: 'ज़मीन और स्वतंत्र मकानों के लिए जहाँ RERA लागू नहीं होता।',
    addressLabel: 'पता, कॉलोनी, सेक्टर या गाँव / खसरा क्षेत्र',
    addressPlaceholder: 'जैसे: बिसरख जलालपुर खसरा 142, ग्रेटर नोएडा वेस्ट',
    useLocationButton: 'मेरी लोकेशन इस्तेमाल करें',
    locating: 'GPS लोकेशन ली जा रही है…',
    locationCaptured: 'GPS लोकेशन मिल गई',
    locationDeniedTitle: 'लोकेशन की अनुमति नहीं मिली',
    locationDeniedBody:
      'कोई चिंता नहीं — ऊपर कॉलोनी, गाँव, सेक्टर या खसरा क्षेत्र लिख दें और हम उस क्षेत्र की सार्वजनिक जानकारी जांच देंगे।',
    photoLabel: 'प्लॉट या साइट की फ़ोटो (वैकल्पिक)',
    uploadPhotoButton: 'फ़ोटो अपलोड करें',
    takePhotoButton: 'फ़ोटो खींचें',
    removePhoto: 'फ़ोटो हटाएँ',
    checkPlotButton: 'प्लॉट की सुरक्षा जांचें',
    checkingPlot: 'अवैध कॉलोनी सूची, मास्टर प्लान और स्थानीय खबरें जांची जा रही हैं…',
    inputRequiredError: 'कृपया "मेरी लोकेशन इस्तेमाल करें" दबाएँ या पता / गाँव / खसरा लिखें।',
    reportTitle: 'प्लॉट जोखिम रिपोर्ट',
    colonyStatusLabel: 'अवैध कॉलोनी जांच',
    masterPlanLabel: 'मास्टर प्लान व भूमि उपयोग',
    demolitionNewsLabel: 'ध्वस्तीकरण / सीलिंग की खबरें',
    photoNotesLabel: 'आपकी साइट फ़ोटो से टिप्पणियाँ',
    reasonsLabel: 'इस रेटिंग के मुख्य कारण',
    checklistTitle: 'ज़रूरी दस्तावेज़ चेकलिस्ट',
    checklistSubtitle: 'हर दस्तावेज़ की जांच पूरी होने पर टिक करें।',
    sourcesLabel: 'जांचे गए सार्वजनिक स्रोत',
    downloadPdf: 'PDF डाउनलोड करें',
    checkAnother: 'दूसरा प्लॉट जांचें',
    noDemolitionNews: 'इस सटीक क्षेत्र के लिए हाल में ध्वस्तीकरण या सीलिंग की खबर नहीं मिली। फिर भी स्थानीय प्राधिकरण से पुष्टि ज़रूर करें।',
    openPortal: 'पोर्टल खोलें',
    disclaimer:
      'केवल मार्गदर्शन के लिए। यह मालिकाना हक की पुष्टि नहीं करता। पैसे देने से पहले स्थानीय प्राधिकरण से रिकॉर्ड जांचें।',
    pinFallback: 'स्थान या खसरा दर्ज करें',
    previewChecklist: [
      'खतौनी (UP Bhulekh)',
      'खसरा / गाटा संख्या',
      'स्वीकृत लेआउट नक्शा',
      'दाखिल-खारिज (Mutation)',
    ],
  },
  common: {
    loadingPleaseWait: 'कृपया थोड़ी देर प्रतीक्षा करें…',
    retry: 'फिर से प्रयास करें',
    close: 'बंद करें',
    errorTitle: 'जांच पूरी नहीं हो सकी',
    done: 'पूर्ण',
    checkedOn: 'जांच की तारीख',
    verifiedSource: 'स्रोत',
  },
};

/**
 * Deeply merges a translated partial UI dictionary onto EN_BUNDLE so no key is ever undefined.
 *
 * @param base - Complete reference object (EN_BUNDLE).
 * @param override - Translated JSON returned by server or localStorage cache.
 * @returns Complete type-safe TranslationBundle.
 */
function deepMergeStrings<T>(base: T, override: unknown): T {
  if (typeof base === 'string') {
    return (typeof override === 'string' && override.trim() ? override : base) as T;
  }
  if (Array.isArray(base)) {
    if (Array.isArray(override) && override.length === base.length) {
      return base.map((item, idx) => deepMergeStrings(item, override[idx])) as T;
    }
    return base;
  }
  if (base && typeof base === 'object') {
    const out: Record<string, unknown> = {};
    const overrideObj =
      override && typeof override === 'object' && !Array.isArray(override)
        ? (override as Record<string, unknown>)
        : {};
    for (const [k, v] of Object.entries(base as Record<string, unknown>)) {
      out[k] = deepMergeStrings(v, overrideObj[k]);
    }
    return out as T;
  }
  return base;
}

/**
 * Safely hydrates a translated UI bundle from server or cache onto EN_BUNDLE.
 *
 * @param rawBundle - Arbitrary JSON returned by /api/translate/ui or localStorage.
 * @returns Complete TranslationBundle guaranteed to contain all UI keys.
 */
export function mergeTranslatedBundle(rawBundle: unknown): TranslationBundle {
  return deepMergeStrings(EN_BUNDLE, rawBundle);
}

/**
 * Returns the localized TranslationBundle for the requested language code, accepting
 * an optional dynamically translated regional bundle when loaded.
 *
 * @param language - Active AppLanguage code.
 * @param dynamicBundle - Optional translated bundle fetched from Google/Gemini translation API.
 * @returns Matching TranslationBundle with all UI strings.
 */
export function getTranslations(
  language: AppLanguage,
  dynamicBundle?: TranslationBundle | null
): TranslationBundle {
  logFunctionCall('getTranslations', { language, hasDynamicBundle: Boolean(dynamicBundle) });
  if (language === 'en') return EN_BUNDLE;
  if (language === 'hi') return HI_BUNDLE;
  return dynamicBundle ?? EN_BUNDLE;
}
