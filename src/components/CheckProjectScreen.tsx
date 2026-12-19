/**
 * Feature: Check a Project & One-Page Trust Report Screen (Final Stitch Skyline Layout)
 *
 * Preserves 100% of existing all-India RERA project check logic (search, Web Speech
 * dictation, multi-city disambiguation, state RERA auto-detection, deterministic 5-factor
 * Trust Score engine, no-RERA red warning, limited-portal notice, grounded sources, PDF
 * export, and verbatim disclaimer) while matching Stitch Screens 2, 2b, 3, and 3b:
 * - Skyline Banner at top of both Search & Trust Report views (with overlapping `-mt-10`
 *   top cards below).
 * - ZERO state pill on Check a Project — detected state & RERA authority appear ONLY on
 *   the generated Trust Report header (`Checked on Haryana RERA`).
 * - PC Search (2b): 2-column top (`Search RERA Records` card left + `What We Check` 5-item
 *   card right), 3-card Popular Projects row, and real Recent Searches card from device history.
 * - PC Trust Report (3b): Left column (`Saathi Trust Seal` card + 2×2 stat cards);
 *   Right column (`Why this score` breakdown, Blush `Questions to ask the builder`,
 *   summary/complaints/red flags, and `Sources + Download report` card).
 *
 * Use Cases:
 * 1. Pan-India Pre-Booking Verification: Type or speak any Indian project, builder, or RERA ID.
 * 2. Family Sharing: Export the transparent Trust Report directly to PDF.
 */

import { type FormEvent, useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Building2,
  Check,
  ChevronRight,
  Download,
  ExternalLink,
  Info,
  Loader2,
  MessageSquareMore,
  Mic,
  Search,
  ShieldAlert,
} from 'lucide-react';
import { APP_CONFIG } from '../config/appConfig';
import { getLanguageConfig } from '../config/languages';
import type { TranslationBundle } from '../i18n/translations';
import { requestProjectCheck } from '../services/reraApiClient';
import type {
  AppLanguage,
  ProjectDisambiguationCandidate,
  ProjectTrustReport,
  RecentCheckSummary,
} from '../types/rera';
import { logFunctionCall } from '../utils/logger';
import { exportProjectReportToPdf } from '../utils/pdfExporter';
import { PaperCard, type PaperCardTone } from './PaperCard';
import { ProjectDisambiguationList } from './ProjectDisambiguationList';
import { ScoreBadge } from './ScoreBadge';
import { SkylineHeader } from './SkylineHeader';
import { SourceLinksList } from './SourceLinksList';
import { TrustScoreBreakdownCard } from './TrustScoreBreakdownCard';
import { TrustSeal } from './TrustSeal';

interface CheckProjectScreenProps {
  language: AppLanguage;
  t: TranslationBundle;
  recentChecks: RecentCheckSummary[];
  initialQuery?: string | null;
  onConsumeInitialQuery?: () => void;
  onReportGenerated: (report: ProjectTrustReport) => void;
  onOpenGuidanceSheet: () => void;
}

/**
 * Maps a report RiskScore to the Stitch PaperCard 3px semantic top strip tone.
 */
function scoreToPaperTone(score: ProjectTrustReport['score']): PaperCardTone {
  if (score === 'green') return 'safe';
  if (score === 'red') return 'risky';
  return 'check';
}

/**
 * Renders the final Stitch Check a Project & Trust Report screens with skyline banners,
 * overlapping cards, zero pre-search state pill, and 2-column desktop layouts.
 *
 * @param props - Language, translations, real recent checks, optional queued query, and callbacks.
 * @returns Check a Project / Trust Report screen element.
 */
export function CheckProjectScreen({
  language,
  t,
  recentChecks,
  initialQuery,
  onConsumeInitialQuery,
  onReportGenerated,
  onOpenGuidanceSheet,
}: CheckProjectScreenProps) {
  const prefersReducedMotion = useReducedMotion();
  const [query, setQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isListeningDictation, setIsListeningDictation] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [dictationNotice, setDictationNotice] = useState<string | null>(null);
  const [candidates, setCandidates] = useState<ProjectDisambiguationCandidate[] | null>(null);
  const [pendingQuery, setPendingQuery] = useState<string>('');
  const [report, setReport] = useState<ProjectTrustReport | null>(null);

  /**
   * Executes a live Search-grounded all-India RERA check for the supplied query string
   * or a user-selected multi-city disambiguation candidate.
   */
  const runProjectCheck = async (
    searchText: string,
    selectedCandidate?: ProjectDisambiguationCandidate
  ) => {
    const trimmed = searchText.trim();
    logFunctionCall('CheckProjectScreen.runProjectCheck', {
      query: trimmed,
      language,
      selectedCity: selectedCandidate?.city,
      selectedState: selectedCandidate?.state,
    });

    if (!trimmed) {
      setErrorMessage(t.project.emptyError);
      return;
    }

    setErrorMessage(null);
    setDictationNotice(null);
    setIsLoading(true);
    setReport(null);
    setCandidates(null);

    try {
      const response = await requestProjectCheck(trimmed, language, selectedCandidate);
      if (response.status === 'disambiguate') {
        setPendingQuery(response.query);
        setCandidates(response.candidates);
      } else {
        setReport(response.report);
        onReportGenerated(response.report);
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : t.common.errorTitle);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (initialQuery && initialQuery.trim()) {
      const target = initialQuery.trim();
      setQuery(target);
      onConsumeInitialQuery?.();
      void runProjectCheck(target);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQuery]);

  /**
   * Handles search form submission.
   */
  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    void runProjectCheck(query);
  };

  /**
   * Handles tapping one city/builder card when a project name matched multiple Indian cities.
   */
  const handleSelectCandidate = (candidate: ProjectDisambiguationCandidate) => {
    const baseQuery = pendingQuery || query || candidate.projectName;
    setQuery(`${candidate.projectName}, ${candidate.city}`);
    void runProjectCheck(baseQuery, candidate);
  };

  /**
   * Captures a spoken project or builder name using Web Speech Recognition only on tap.
   */
  const handleVoiceDictation = () => {
    logFunctionCall('CheckProjectScreen.handleVoiceDictation', { language });
    setDictationNotice(null);

    const SpeechRecognitionCtor =
      (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionLike }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionLike }).webkitSpeechRecognition;

    if (!SpeechRecognitionCtor) {
      setDictationNotice(t.project.micUnsupported);
      return;
    }

    try {
      const recognition = new SpeechRecognitionCtor();
      recognition.lang = getLanguageConfig(language).speechLocale;
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;

      setIsListeningDictation(true);

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        const spoken = event.results?.[0]?.[0]?.transcript?.trim();
        if (spoken) {
          setQuery(spoken);
        }
        setIsListeningDictation(false);
      };
      recognition.onerror = (event: { error?: string }) => {
        setIsListeningDictation(false);
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setDictationNotice(t.voice.micDeniedBody);
        } else {
          setDictationNotice(t.project.micUnsupported);
        }
      };
      recognition.onend = () => {
        setIsListeningDictation(false);
      };
      recognition.start();
    } catch {
      setIsListeningDictation(false);
      setDictationNotice(t.project.micUnsupported);
    }
  };

  /**
   * Triggers PDF generation and download for the active Trust Report.
   */
  const handleDownloadPdf = () => {
    if (!report) return;
    logFunctionCall('CheckProjectScreen.handleDownloadPdf', {
      projectName: report.projectName,
    });
    exportProjectReportToPdf(report);
  };

  /**
   * Resets the Trust Report view cleanly back to the project search view.
   */
  const handleCheckAnother = () => {
    logFunctionCall('CheckProjectScreen.handleCheckAnother', {});
    setReport(null);
    setCandidates(null);
    setErrorMessage(null);
  };

  const localeTag = getLanguageConfig(language).speechLocale;
  const disclaimerText = t.project.disclaimer;
  const projectHistory = recentChecks.filter((c) => c.kind === 'project');

  const foundLocationLabel = report
    ? report.detectedCity &&
      report.detectedState &&
      report.detectedCity.toLowerCase() !== report.detectedState.toLowerCase()
      ? `${report.detectedCity}, ${report.detectedState}`
      : report.detectedState || report.location
    : '';

  const whatWeCheckItems = [
    'RERA registration & validity status',
    'Occupancy Certificate (OC) & possession',
    'Buyer complaints & tribunal orders',
    'Construction timeline & extensions',
    'Builder delivery track record',
  ];

  return (
    <div className="w-full">
      {/* Full-Bleed Skyline Banner — Adapts seamlessly between Search (2/2b) and Trust Report (3/3b) */}
      <SkylineHeader variant="page">
        {!isLoading && report ? (
          <div className="flex flex-col gap-4 desktop:flex-row desktop:items-end desktop:justify-between">
            <div className="min-w-0 max-w-3xl">
              <p className="saathi-label saathi-wrap-anywhere font-mono text-[#5E5F5B]">
                {report.reraNumber} · {report.reraAuthorityName}
              </p>
              <h1 className="saathi-wrap-anywhere mt-1.5 font-display text-[2rem] font-bold leading-[1.12] tracking-[-0.025em] text-[#3E4A3D] desktop:text-[2.625rem]">
                {report.projectName}
              </h1>
              <p className="saathi-wrap-anywhere mt-2 text-[0.875rem] leading-[1.5] text-[#5E5F5B] sm:text-[0.9375rem]">
                {report.builderName}
                {foundLocationLabel ? ` · ${foundLocationLabel}` : ''} ·{' '}
                {t.project.checkedOnAuthorityLabel} {report.reraAuthorityName}
                {report.reraAuthorityUrl && (
                  <>
                    {' · '}
                    <a
                      href={report.reraAuthorityUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-[#3E4A3D] underline decoration-[#9AA68E] underline-offset-4 hover:text-[#2B2F2A]"
                    >
                      <span>{t.project.openOfficialPortal}</span>
                      <ExternalLink className="h-3 w-3 shrink-0" strokeWidth={1.6} aria-hidden="true" />
                    </a>
                  </>
                )}
              </p>
            </div>

            <motion.button
              type="button"
              onClick={handleCheckAnother}
              whileTap={prefersReducedMotion ? undefined : { scale: APP_CONFIG.motion.tapScale }}
              className="press-tactile inline-flex min-h-[2.75rem] shrink-0 items-center gap-2 self-start rounded-full bg-white/85 px-4 text-[0.8125rem] font-semibold text-[#3E4A3D] shadow-[0_6px_18px_-6px_rgba(43,47,42,0.10)] backdrop-blur-sm hover:bg-white desktop:self-end"
            >
              <ArrowLeft className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
              <span>{t.project.checkAnother}</span>
            </motion.button>
          </div>
        ) : (
          <div className="min-w-0 max-w-2xl">
            <h1 className="saathi-wrap-anywhere font-display text-[2rem] font-bold leading-[1.12] tracking-[-0.025em] text-[#3E4A3D] desktop:text-[2.75rem] desktop:font-light">
              {t.project.title}
            </h1>
            <p className="saathi-wrap-anywhere mt-2 text-[0.9375rem] leading-[1.55] text-[#5E5F5B] sm:text-[1rem]">
              {t.project.subtitle}
            </p>
          </div>
        )}
      </SkylineHeader>

      {/* Main Content overlapping bottom of Skyline by ~40px (-mt-10) */}
      <div className="saathi-container relative z-20 -mt-10 px-6 pb-8 desktop:px-8">
        {/* Search View (when no active report) */}
        {!report && (
          <section className="space-y-8">
            <div className="grid grid-cols-1 gap-6 desktop:grid-cols-12 desktop:items-stretch">
              {/* Left (col-span-7 on PC): Search RERA Records White Card — NO state pill! */}
              <div className="saathi-card min-w-0 p-6 desktop:col-span-7 desktop:p-7">
                <form onSubmit={handleSubmit} noValidate>
                  <label
                    htmlFor="project-query-input"
                    className="saathi-label saathi-wrap-anywhere mb-3 block"
                  >
                    {t.project.inputLabel}
                  </label>

                  <div className="relative flex w-full items-center rounded-full bg-[#EAE7DC] px-4 py-1">
                    <Search
                      className="h-5 w-5 shrink-0 text-[#7A7D76]"
                      strokeWidth={1.5}
                      aria-hidden="true"
                    />
                    <input
                      id="project-query-input"
                      type="text"
                      value={query}
                      onChange={(e) => {
                        setQuery(e.target.value);
                        if (errorMessage) setErrorMessage(null);
                      }}
                      placeholder={t.project.inputPlaceholder}
                      className="min-h-[3rem] w-full bg-transparent pr-12 pl-3 text-[0.9375rem] text-[#2B2F2A] placeholder:text-[#7A7D76] focus:outline-none sm:text-[1rem]"
                    />
                    <motion.button
                      type="button"
                      onClick={handleVoiceDictation}
                      whileTap={
                        prefersReducedMotion ? undefined : { scale: APP_CONFIG.motion.tapScale }
                      }
                      aria-label={t.project.speakInputAria}
                      className={`press-tactile absolute right-1.5 flex h-[2.75rem] w-[2.75rem] items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-[#3E4A3D] ${
                        isListeningDictation
                          ? 'bg-[#B5655F] text-white'
                          : 'text-[#3E4A3D] hover:bg-white/75'
                      }`}
                    >
                      <Mic className="h-[1.125rem] w-[1.125rem]" strokeWidth={1.5} aria-hidden="true" />
                    </motion.button>
                  </div>

                  <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
                    <motion.button
                      type="submit"
                      disabled={isLoading}
                      whileTap={
                        prefersReducedMotion ? undefined : { scale: APP_CONFIG.motion.tapScale }
                      }
                      className="press-tactile inline-flex min-h-[3.125rem] w-full items-center justify-center gap-2 rounded-full bg-[#3E4A3D] px-7 text-[0.9375rem] font-semibold text-white shadow-[0_10px_24px_-6px_rgba(62,74,61,0.35)] hover:bg-[#333E32] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3E4A3D] sm:w-auto sm:shrink-0"
                    >
                      {isLoading ? (
                        <Loader2 className="h-4 w-4 shrink-0 animate-spin" strokeWidth={1.75} aria-hidden="true" />
                      ) : (
                        <Search className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                      )}
                      <span className="saathi-wrap-anywhere">{t.project.checkButton}</span>
                    </motion.button>

                    <span className="hidden text-[0.8125rem] text-[#7A7D76] sm:inline">
                      {t.profile.allIndiaCoverage}
                    </span>
                  </div>
                </form>

                {dictationNotice && (
                  <p role="status" className="mt-3 text-[0.875rem] text-[#9A742B]">
                    {dictationNotice}
                  </p>
                )}

                {errorMessage && (
                  <div
                    role="alert"
                    className="mt-4 flex items-start gap-2.5 rounded-[20px] bg-[#F9E9E7] p-4 text-[#581C1A]"
                  >
                    <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#B5655F]" strokeWidth={1.5} aria-hidden="true" />
                    <p className="text-[0.875rem] leading-[1.5]">{errorMessage}</p>
                  </div>
                )}

                {/* Quick Chips: real recent project checks (or pan-India examples if empty) */}
                <div className="mt-5 border-t border-[#EAE7DC] pt-4">
                  <p className="saathi-label mb-2.5">
                    {projectHistory.length > 0 ? t.recentChecksTitle : t.project.quickExamplesLabel}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {(projectHistory.length > 0
                      ? projectHistory.slice(0, 4).map((h) => h.title)
                      : t.project.quickExamples.slice(0, 4)
                    ).map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => {
                          setQuery(chip);
                          void runProjectCheck(chip);
                        }}
                        className="press-tactile rounded-full bg-[#F4F3EE] px-3.5 py-1.5 text-[0.8125rem] font-medium text-[#3E4A3D] hover:bg-[#E9F5DA]"
                      >
                        {chip}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right (col-span-5 on PC): Stitch 2b "What We Check" Card */}
              <aside className="saathi-card hidden flex-col justify-center p-7 desktop:col-span-5 desktop:flex">
                <p className="saathi-label">WHAT WE CHECK</p>
                <h2 className="mt-2 font-display text-[1.25rem] font-semibold tracking-[-0.015em] text-[#2B2F2A]">
                  Five official checks in seconds
                </h2>
                <ul className="mt-4 space-y-3">
                  {whatWeCheckItems.map((item) => (
                    <li key={item} className="flex items-center gap-3 text-[0.875rem] text-[#5E5F5B]">
                      <span
                        aria-hidden="true"
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#E9F5DA] text-[#5E7A5A]"
                      >
                        <Check className="h-3.5 w-3.5" strokeWidth={2.2} />
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </aside>
            </div>

            {/* Loading or Disambiguation State */}
            <AnimatePresence mode="wait">
              {isLoading && (
                <motion.section
                  key="project-loading"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={APP_CONFIG.motion.reducedFade}
                  aria-live="polite"
                  className="saathi-card p-6"
                >
                  <div className="flex items-center gap-3 text-[#3E4A3D]">
                    <Loader2 className="h-5 w-5 animate-spin shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <p className="font-display text-[1rem] font-semibold">{t.project.checking}</p>
                  </div>
                  <div className="mt-5 space-y-3">
                    <div className="h-4 w-2/3 animate-pulse rounded-full bg-[#EAE7DC]" />
                    <div className="h-4 w-full animate-pulse rounded-full bg-[#F4F3EE]" />
                    <div className="h-4 w-5/6 animate-pulse rounded-full bg-[#F4F3EE]" />
                  </div>
                </motion.section>
              )}

              {!isLoading && candidates && candidates.length > 0 && (
                <ProjectDisambiguationList
                  key={`disambiguate-${pendingQuery}`}
                  query={pendingQuery}
                  candidates={candidates}
                  t={t}
                  onSelectCandidate={handleSelectCandidate}
                />
              )}
            </AnimatePresence>

            {/* Popular Pan-India Quick Examples (3-col Desktop Row / Stacked Mobile Cards — Stitch 2 & 2b) */}
            {!isLoading && (!candidates || candidates.length === 0) && (
              <div>
                <div className="mb-3 flex items-center justify-between gap-2 px-1">
                  <p className="saathi-label">{t.project.quickExamplesLabel}</p>
                  <span className="hidden text-[0.75rem] text-[#7A7D76] sm:inline">
                    {t.regionBadge}
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 desktop:grid-cols-3">
                  {t.project.quickExamples.map((example) => (
                    <motion.button
                      key={example}
                      type="button"
                      onClick={() => {
                        setQuery(example);
                        void runProjectCheck(example);
                      }}
                      whileTap={
                        prefersReducedMotion ? undefined : { scale: APP_CONFIG.motion.tapScale }
                      }
                      className="saathi-card-subtle press-tactile group flex min-h-[5.25rem] w-full min-w-0 items-center justify-between gap-3 p-5 text-left hover:shadow-[0_16px_34px_-8px_rgba(43,47,42,0.10)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3E4A3D]"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="saathi-label text-[0.625rem]">{t.cards.project.hint}</p>
                        <p className="saathi-wrap-anywhere mt-1 font-display text-[1rem] font-semibold leading-[1.3] text-[#2B2F2A] group-hover:text-[#3E4A3D]">
                          {example}
                        </p>
                      </div>
                      <ChevronRight
                        className="h-4 w-4 shrink-0 text-[#9AA68E] transition-transform group-hover:translate-x-0.5 group-hover:text-[#3E4A3D]"
                        strokeWidth={1.6}
                        aria-hidden="true"
                      />
                    </motion.button>
                  ))}
                </div>
              </div>
            )}

            {/* Real Recent Searches Card (Stitch 2b — shown when device has past project checks) */}
            {!isLoading && projectHistory.length > 0 && (
              <div className="saathi-card p-6 desktop:p-7">
                <p className="saathi-label mb-3">{t.recentChecksTitle}</p>
                <div className="divide-y divide-[#EAE7DC]">
                  {projectHistory.slice(0, 5).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setQuery(item.title);
                        void runProjectCheck(item.title);
                      }}
                      className="press-tactile flex w-full items-center justify-between gap-4 py-3.5 text-left hover:bg-[#F4F3EE]/50 first:pt-1 last:pb-1"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="saathi-wrap-anywhere line-clamp-2 font-display text-[1rem] font-semibold text-[#2B2F2A]">
                          {item.title}
                        </p>
                        <p className="mt-0.5 text-[0.8125rem] text-[#7A7D76] tabular-nums">
                          {new Date(item.checkedAt).toLocaleDateString(localeTag)}
                        </p>
                      </div>
                      <TrustSeal
                        score={item.score}
                        numericScore={item.numericScore}
                        confidence={item.confidence}
                        statusLabel={
                          item.confidence === 'low'
                            ? t.project.notEnoughVerifiedData
                            : t.scores[item.score].short
                        }
                        size="sm"
                      />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        {/* Trust Report View (Stitch 3 Mobile & 3b Desktop) */}
        {!isLoading && report && (
          <motion.article
            key={report.id}
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 18 }}
            animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 18 }}
            transition={
              prefersReducedMotion
                ? APP_CONFIG.motion.reducedFade
                : APP_CONFIG.motion.screenSpring
            }
            className="grid grid-cols-1 gap-7 desktop:grid-cols-12 desktop:items-start"
          >
            {/* LEFT COLUMN ON PC: Saathi Trust Seal Card + 2x2 Quiet White Stat Cards */}
            <div className="min-w-0 space-y-5 desktop:col-span-5">
              <div className="saathi-card min-w-0 p-6 desktop:p-7">
                <p className="saathi-label text-center">
                  {t.project.reportTitle} ·{' '}
                  <span className="tabular-nums">
                    {new Date(report.checkedAt).toLocaleDateString(localeTag)}
                  </span>
                </p>

                <div className="mt-1">
                  <ScoreBadge
                    score={report.score}
                    headline={report.scoreHeadline}
                    trustScore={report.trustScore}
                    t={t}
                  />
                </div>
              </div>

              {/* 2x2 Quiet White Stat Cards (Stitch 3 & 3b) */}
              <div className="grid grid-cols-2 gap-3.5 sm:gap-4">
                <div className="saathi-card min-w-0 p-4 sm:p-5">
                  <p className="saathi-label saathi-wrap-anywhere">{t.project.reraStatusLabel}</p>
                  <p
                    className={`saathi-wrap-anywhere mt-2 font-display text-[1rem] font-semibold leading-[1.3] ${
                      report.reraRegistrationFound ? 'text-[#2B2F2A]' : 'text-[#B5655F]'
                    }`}
                  >
                    {report.reraStatus}
                  </p>
                  <p className="saathi-wrap-anywhere mt-1.5 font-mono text-[0.75rem] leading-[1.4] text-[#7A7D76]">
                    {report.reraNumber}
                  </p>
                </div>

                <div className="saathi-card min-w-0 p-4 sm:p-5">
                  <p className="saathi-label saathi-wrap-anywhere">{t.project.possessionLabel}</p>
                  <p className="saathi-wrap-anywhere mt-2 font-display text-[1rem] font-semibold leading-[1.3] text-[#2B2F2A]">
                    {report.promisedPossession}
                  </p>
                </div>

                <div className="saathi-card min-w-0 p-4 sm:p-5">
                  <p className="saathi-label saathi-wrap-anywhere">{t.project.complaintsLabel}</p>
                  <p className="saathi-wrap-anywhere mt-2 font-display text-[1rem] font-semibold leading-[1.3] tabular-nums text-[#2B2F2A]">
                    {report.extractedFacts?.complaints_total === 0
                      ? '0'
                      : report.extractedFacts?.complaints_pending !== null &&
                          report.extractedFacts?.complaints_pending !== undefined
                        ? report.extractedFacts.complaints_total !== null
                          ? `${report.extractedFacts.complaints_pending} pending / ${report.extractedFacts.complaints_total}`
                          : `${report.extractedFacts.complaints_pending} pending`
                        : report.complaintsAndNews.length > 0
                          ? `${report.complaintsAndNews.length}`
                          : t.project.notAvailablePoints}
                  </p>
                </div>

                <div className="saathi-card min-w-0 p-4 sm:p-5">
                  <p className="saathi-label saathi-wrap-anywhere">{t.project.possessionVsTodayLabel}</p>
                  <p className="saathi-wrap-anywhere mt-2 font-display text-[0.9375rem] font-semibold leading-[1.35] text-[#2B2F2A]">
                    {report.possessionStatusVsToday}
                  </p>
                </div>
              </div>

              {/* Mobile Download Report CTA */}
              <motion.button
                type="button"
                onClick={handleDownloadPdf}
                whileTap={
                  prefersReducedMotion ? undefined : { scale: APP_CONFIG.motion.tapScale }
                }
                className="press-tactile inline-flex min-h-[3.25rem] w-full items-center justify-center gap-2 rounded-full bg-[#3E4A3D] px-6 text-[0.9375rem] font-semibold text-white shadow-[0_12px_28px_-8px_rgba(62,74,61,0.4)] hover:bg-[#333E32] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3E4A3D] desktop:hidden"
              >
                <Download className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                <span>{t.project.downloadPdf}</span>
              </motion.button>
            </div>

            {/* RIGHT COLUMN ON PC: Why This Score, Alerts, Summary, Blush Questions, Complaints/Red Flags, Sources + Download */}
            <div className="min-w-0 space-y-6 desktop:col-span-7">
              {/* Transparent 5-Factor Deterministic Trust Score Breakdown ("Why this score") */}
              {report.trustScore && (
                <TrustScoreBreakdownCard trustScore={report.trustScore} t={t} />
              )}

              {/* Prominent Red Warning When No RERA Registration Was Found */}
              {!report.reraRegistrationFound && (
                <PaperCard tone="risky">
                  <div role="alert" className="flex items-start gap-3">
                    <ShieldAlert
                      className="mt-0.5 h-5 w-5 shrink-0 text-[#B5655F]"
                      strokeWidth={1.5}
                      aria-hidden="true"
                    />
                    <div>
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F9E9E7] px-3 py-1 text-[0.75rem] font-semibold text-[#581C1A]">
                        {t.project.noReraBadge}
                      </span>
                      <p className="mt-2.5 text-[0.9375rem] leading-[1.55] text-[#581C1A]">
                        {t.project.noReraWarningBody}
                      </p>
                    </div>
                  </div>
                </PaperCard>
              )}

              {/* Honest Notice When State RERA Portal Exposes Limited Public Data */}
              {report.portalPublicDataLimited && report.portalDataNote && (
                <PaperCard tone="check">
                  <div role="note" className="flex items-start gap-3">
                    <Info
                      className="mt-0.5 h-5 w-5 shrink-0 text-[#C9A15B]"
                      strokeWidth={1.5}
                      aria-hidden="true"
                    />
                    <div>
                      <p className="font-display text-[1rem] font-semibold text-[#422C00]">
                        {t.project.limitedPortalDataTitle}
                      </p>
                      <p className="mt-1.5 text-[0.875rem] leading-[1.55] text-[#5E5F5B]">
                        {report.portalDataNote}
                      </p>
                    </div>
                  </div>
                </PaperCard>
              )}

              {/* Blush "Questions to Ask the Builder" Card (Matches Stitch 3b) */}
              {report.questionsForBuilder.length > 0 && (
                <section className="rounded-[24px] bg-[#EFD3CE] p-6 text-[#3D2C29]">
                  <div className="flex items-center gap-2">
                    <MessageSquareMore className="h-5 w-5 shrink-0 text-[#3D2C29]" strokeWidth={1.5} aria-hidden="true" />
                    <h3 className="text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-[#3D2C29]">
                      {t.project.questionsLabel}
                    </h3>
                  </div>
                  <ol className="mt-4 space-y-2.5">
                    {report.questionsForBuilder.map((question, idx) => (
                      <li
                        key={idx}
                        className="rounded-2xl bg-white/85 px-4 py-3 text-[0.9375rem] leading-[1.5] text-[#2B2F2A]"
                      >
                        <span className="font-semibold text-[#3E4A3D]">{idx + 1}.</span> {question}
                      </li>
                    ))}
                  </ol>
                </section>
              )}

              {/* Summary & Builder Track Record Paper Card */}
              <PaperCard tone={scoreToPaperTone(report.score)}>
                <p className="saathi-label">{t.project.reportTitle}</p>
                <p className="mt-2.5 text-[1rem] leading-[1.6] text-[#2B2F2A]">
                  {report.summary}
                </p>

                <div className="mt-5 rounded-[18px] bg-[#F4F3EE] p-4">
                  <div className="flex items-center gap-2 text-[#3E4A3D]">
                    <Building2 className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                    <h3 className="font-display text-[0.9375rem] font-semibold text-[#2B2F2A]">
                      {t.project.builderRecordLabel}
                    </h3>
                  </div>
                  <p className="mt-2 text-[0.9375rem] leading-[1.55] text-[#5E5F5B]">
                    {report.builderTrackRecord}
                  </p>
                </div>
              </PaperCard>

              {/* Complaints & Red Flags Paper Cards */}
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <PaperCard tone={report.complaintsAndNews.length > 0 ? 'check' : 'safe'}>
                  <h3 className="font-display text-[1.0625rem] font-semibold text-[#2B2F2A]">
                    {t.project.complaintsLabel}
                  </h3>
                  {report.complaintsAndNews.length > 0 ? (
                    <ul className="mt-3 space-y-2.5 text-[0.9375rem] leading-[1.55] text-[#5E5F5B]">
                      {report.complaintsAndNews.map((item, idx) => (
                        <li key={idx} className="flex items-start gap-2.5">
                          <span
                            className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#C9A15B]"
                            aria-hidden="true"
                          />
                          <span className="saathi-wrap-anywhere">{item}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2.5 text-[0.9375rem] text-[#5E5F5B]">
                      {t.project.noComplaintsFound}
                    </p>
                  )}
                </PaperCard>

                <PaperCard tone={report.redFlags.length > 0 ? 'risky' : 'safe'}>
                  <h3 className="flex items-center gap-2 font-display text-[1.0625rem] font-semibold text-[#2B2F2A]">
                    <AlertTriangle
                      className="h-4 w-4 shrink-0 text-[#B5655F]"
                      strokeWidth={1.5}
                      aria-hidden="true"
                    />
                    <span>{t.project.redFlagsLabel}</span>
                  </h3>
                  {report.redFlags.length > 0 ? (
                    <ul className="mt-3 space-y-2.5 text-[0.9375rem] leading-[1.55] text-[#5E5F5B]">
                      {report.redFlags.map((item, idx) => (
                        <li key={idx} className="flex items-start gap-2.5">
                          <span
                            className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#B5655F]"
                            aria-hidden="true"
                          />
                          <span className="saathi-wrap-anywhere">{item}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2.5 text-[0.9375rem] text-[#5E5F5B]">
                      {t.project.noRedFlagsFound}
                    </p>
                  )}
                </PaperCard>
              </div>

              {/* Sources + Download Report + Official Portal Card (Stitch 3b) */}
              <div className="saathi-card space-y-5 p-6">
                <SourceLinksList sources={report.sources} heading={t.project.sourcesLabel} />

                <div className="flex flex-wrap items-center gap-3 border-t border-[#EAE7DC] pt-4">
                  <motion.button
                    type="button"
                    onClick={handleDownloadPdf}
                    whileTap={
                      prefersReducedMotion ? undefined : { scale: APP_CONFIG.motion.tapScale }
                    }
                    className="press-tactile inline-flex min-h-[2.875rem] items-center justify-center gap-2 rounded-full bg-[#3E4A3D] px-6 text-[0.875rem] font-semibold text-white shadow-[0_10px_24px_-6px_rgba(62,74,61,0.35)] hover:bg-[#333E32]"
                  >
                    <Download className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                    <span>{t.project.downloadPdf}</span>
                  </motion.button>

                  {report.reraAuthorityUrl ? (
                    <a
                      href={report.reraAuthorityUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="press-tactile inline-flex min-h-[2.875rem] items-center gap-1.5 rounded-full bg-[#EAE7DC] px-5 text-[0.8125rem] font-semibold text-[#3E4A3D] hover:bg-[#DDDAD0]"
                    >
                      <span>{report.reraAuthorityName}</span>
                      <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={onOpenGuidanceSheet}
                      className="press-tactile inline-flex min-h-[2.875rem] items-center rounded-full bg-[#EAE7DC] px-5 text-[0.8125rem] font-semibold text-[#3E4A3D] hover:bg-[#DDDAD0]"
                    >
                      {t.project.openOfficialPortal}
                    </button>
                  )}
                </div>

                <p className="text-[0.8125rem] leading-[1.5] text-[#7A7D76]">{disclaimerText}</p>
              </div>
            </div>
          </motion.article>
        )}
      </div>
    </div>
  );
}

/**
 * Minimal browser Web Speech Recognition interface for optional project voice dictation.
 */
interface SpeechRecognitionEventLike {
  results?: ArrayLike<ArrayLike<{ transcript?: string }>>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
}
