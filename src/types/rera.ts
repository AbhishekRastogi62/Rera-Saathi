/**
 * Feature: Shared RERA Saathi Domain Type Definitions
 *
 * This module defines the TypeScript interfaces used across frontend screens, pure
 * report parsers, PDF generators, and backend Gemini services for RERA Saathi.
 *
 * Use Cases:
 * 1. Navigation & Language State: Represent supported screens and bilingual locales.
 * 2. Project Trust Reports: Structure UP RERA status, possession comparison, builder
 *    track record, complaints, red flags, questions to ask, and grounded source citations.
 * 3. Agreement Analysis: Structure plain-language summaries, extracted key dates/terms,
 *    and highlighted risky clauses from Gemini Vision on photos or PDFs.
 * 4. Plot Risk Reports: Structure location/GPS inputs, colony/master-plan/demolition
 *    findings, risk scores, grounded sources, and UP Bhulekh verification checklists.
 * 5. Voice & Text Conversation: Structure live captions and text chat messages.
 */

export type AppLanguage =
  | 'en'
  | 'hi'
  | 'mr'
  | 'gu'
  | 'ta'
  | 'te'
  | 'kn'
  | 'ml'
  | 'bn'
  | 'pa';

export type ScreenId =
  | 'home'
  | 'voice'
  | 'project'
  | 'agreement'
  | 'plot'
  | 'documents'
  | 'profile';

export type RiskScore = 'green' | 'amber' | 'red';

export type ReraRegistrationStatusFact =
  | 'active'
  | 'expired'
  | 'revoked'
  | 'not_required_pre_rera'
  | 'unknown';

export type ProjectCompletionStageFact =
  | 'ready_with_oc'
  | 'under_construction'
  | 'unknown';

export type TrustScoreConfidence = 'high' | 'medium' | 'low';

export type TrustScoreLabel =
  | 'Safe'
  | 'Check'
  | 'Risky'
  | 'Not enough verified data';

export type TrustScoreFactorId =
  | 'legal_status'
  | 'completion'
  | 'complaints'
  | 'builder_record'
  | 'compliance';

/**
 * Single verified citation attached to an extracted fact.
 */
export interface ExtractedFactSource {
  fact: string;
  url: string;
  is_official: boolean;
}

/**
 * Strict factual JSON extracted by Gemini Search grounding — contains NO score or verdict.
 */
export interface ExtractedProjectFacts {
  project_name: string | null;
  developer: string | null;
  state: string | null;
  rera_number: string | null;
  rera_status: ReraRegistrationStatusFact;
  stage: ProjectCompletionStageFact;
  oc_received: boolean | null;
  oc_date: string | null;
  promised_possession: string | null;
  delay_months: number | null;
  complaints_total: number | null;
  complaints_pending: number | null;
  developer_insolvency: boolean | null;
  compliance_filings_ok: boolean | null;
  sources: ExtractedFactSource[];
}

/**
 * Transparent per-factor scoring line item shown under "Why this score".
 */
export interface TrustScoreFactorBreakdown {
  id: TrustScoreFactorId;
  label: string;
  earnedPoints: number | null;
  maxPoints: number;
  included: boolean;
  detail: string;
  sourceUrl?: string;
  sourceTitle?: string;
  isOfficial: boolean;
}

/**
 * Pure deterministic Trust Score result calculated strictly in TypeScript from extracted facts.
 */
export interface ComputedTrustScore {
  numericScore: number | null;
  rawScaledScore: number | null;
  label: TrustScoreLabel;
  riskScore: RiskScore;
  confidence: TrustScoreConfidence;
  officialFactorCount: number;
  includedFactorCount: number;
  missingFactors: string[];
  factors: TrustScoreFactorBreakdown[];
}

/**
 * Verified web citation extracted from Gemini Grounding with Google Search.
 */
export interface GroundedSource {
  title: string;
  url: string;
}

/**
 * Candidate project match returned when a searched project name exists in multiple Indian cities.
 */
export interface ProjectDisambiguationCandidate {
  id: string;
  projectName: string;
  builderName: string;
  city: string;
  state: string;
  reraAuthorityName: string;
  reraAuthorityUrl?: string;
}

/**
 * Response envelope returned by POST /api/project/check: either a full report or a
 * multi-city disambiguation list for the buyer to tap and choose from.
 */
export type ProjectCheckResponse =
  | {
      status: 'disambiguate';
      query: string;
      candidates: ProjectDisambiguationCandidate[];
    }
  | {
      status: 'report';
      report: ProjectTrustReport;
    };

/**
 * Structured Trust Report returned after checking any Indian RERA project or builder.
 */
export interface ProjectTrustReport {
  id: string;
  query: string;
  projectName: string;
  builderName: string;
  location: string;
  detectedCity: string;
  detectedState: string;
  reraAuthorityName: string;
  reraAuthorityUrl: string;
  reraRegistrationFound: boolean;
  portalPublicDataLimited: boolean;
  portalDataNote?: string;
  score: RiskScore;
  scoreHeadline: string;
  summary: string;
  reraStatus: string;
  reraNumber: string;
  promisedPossession: string;
  possessionStatusVsToday: string;
  builderTrackRecord: string;
  complaintsAndNews: string[];
  redFlags: string[];
  questionsForBuilder: string[];
  sources: GroundedSource[];
  extractedFacts?: ExtractedProjectFacts;
  trustScore?: ComputedTrustScore;
  cached?: boolean;
  cachedUntil?: string;
  checkedAt: string;
}

/**
 * Single risky clause highlighted by Gemini Vision in a builder-buyer agreement or brochure.
 */
export interface AgreementRiskClause {
  title: string;
  severity: 'high' | 'medium';
  clauseReference?: string;
  explanation: string;
  buyerAdvice: string;
}

/**
 * Key commercial or legal detail extracted from an uploaded agreement or brochure.
 */
export interface AgreementKeyTerm {
  label: string;
  value: string;
}

/**
 * Structured analysis produced by Gemini Vision for an uploaded agreement photo or PDF.
 */
export interface AgreementAnalysisResult {
  documentType: string;
  overallRisk: RiskScore;
  simpleSummary: string;
  keyTerms: AgreementKeyTerm[];
  riskyClauses: AgreementRiskClause[];
  missingProtections: string[];
  analyzedAt: string;
}

/**
 * Interactive checklist item for non-RERA plot & independent house verification.
 */
export interface PlotDocumentCheckItem {
  id: string;
  title: string;
  description: string;
  whereToCheck: string;
  portalUrl?: string;
}

/**
 * Structured Risk Report returned after checking a non-RERA plot or independent house.
 */
export interface PlotRiskReport {
  id: string;
  locationLabel: string;
  coordinates?: {
    latitude: number;
    longitude: number;
  };
  score: RiskScore;
  scoreHeadline: string;
  summary: string;
  unauthorisedColonyStatus: string;
  masterPlanLandUse: string;
  demolitionOrSealingNews: string[];
  photoObservations?: string;
  reasons: string[];
  documentChecklist: PlotDocumentCheckItem[];
  sources: GroundedSource[];
  checkedAt: string;
}

/**
 * Single conversation message shown as live captions or typed chat in Talk to Saathi.
 */
export interface SaathiMessage {
  id: string;
  role: 'user' | 'saathi';
  text: string;
  mode: 'voice' | 'text';
  sources?: GroundedSource[];
  timestamp: string;
}

/**
 * Lightweight recent check entry persisted in localStorage for quick re-access.
 */
export interface RecentCheckSummary {
  id: string;
  kind: 'project' | 'plot';
  title: string;
  score: RiskScore;
  numericScore?: number | null;
  confidence?: TrustScoreConfidence;
  checkedAt: string;
}
