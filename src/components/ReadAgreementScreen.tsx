/**
 * Feature: Read my Agreement — Multimodal Vision Analyzer Screen (Final Stitch Layout)
 *
 * Preserves 100% of Feature 4 logic (photo/PDF upload, camera capture, file validation,
 * Gemini Vision analysis, overall risk score, simple summary, key terms, risky clauses,
 * missing protections, and disclaimer) while matching Stitch Screens 5 (Mobile) & 5b (Desktop):
 * - Skyline banner at top (`SkylineHeader variant="page"`) with overlapping `-mt-10` grid.
 * - Left column (`col-span-5` on PC): Stamp-paper dashed upload panel + real Current Document
 *   summary card showing uploaded filename, size, and real risky/check clause counts.
 * - Right column (`col-span-7` on PC): Flagged Clauses header with working `All / Risky / Check`
 *   filter chips + 3px top-strip Paper Cards + Missing Protections + Blush disclaimer.
 *
 * Use Cases:
 * 1. Site Visit Brochure / Allotment Check: Snap a page directly at the builder's office.
 * 2. Full Draft PDF Review: Upload an agreement PDF to uncover risky clauses before signing.
 */

import { type ChangeEvent, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  FileText,
  Loader2,
  Upload,
  X,
} from 'lucide-react';
import { APP_CONFIG } from '../config/appConfig';
import type { TranslationBundle } from '../i18n/translations';
import { requestAgreementAnalysis } from '../services/reraApiClient';
import type { AgreementAnalysisResult, AppLanguage } from '../types/rera';
import { logFunctionCall } from '../utils/logger';
import { PaperCard } from './PaperCard';
import { ScoreBadge } from './ScoreBadge';
import { SkylineHeader } from './SkylineHeader';

interface ReadAgreementScreenProps {
  language: AppLanguage;
  t: TranslationBundle;
}

type ClauseFilter = 'all' | 'high' | 'medium';

/**
 * Reads a File object from the browser into raw Base64 bytes (without data URI prefix).
 *
 * @param file - User-selected image or PDF File.
 * @returns Promise resolving to Base64 payload string and optional image preview data URL.
 */
function readFileAsBase64(file: File): Promise<{ base64: string; dataUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result ?? '');
      const commaIdx = dataUrl.indexOf(',');
      const base64 = commaIdx !== -1 ? dataUrl.slice(commaIdx + 1) : dataUrl;
      resolve({ base64, dataUrl });
    };
    reader.onerror = () => reject(new Error('Could not read the selected file.'));
    reader.readAsDataURL(file);
  });
}

/**
 * Renders the final Stitch Read my Agreement screen with skyline banner, stamp-paper upload
 * card, real current-document summary, filterable flagged clause Paper Cards, and 2-col PC layout.
 *
 * @param props - Active language and bilingual translations.
 * @returns Agreement analyzer screen element.
 */
export function ReadAgreementScreen({ language, t }: ReadAgreementScreenProps) {
  const prefersReducedMotion = useReducedMotion();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  const [selectedFile, setSelectedFile] = useState<{
    name: string;
    mimeType: string;
    size: number;
    base64: string;
    previewUrl?: string;
  } | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<AgreementAnalysisResult | null>(null);
  const [clauseFilter, setClauseFilter] = useState<ClauseFilter>('all');

  /**
   * Validates and loads a user-selected photo or PDF file into component state.
   */
  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    logFunctionCall('ReadAgreementScreen.handleFileChange', {
      fileName: file.name,
      mimeType: file.type,
      size: file.size,
    });

    setErrorMessage(null);
    setAnalysis(null);
    setClauseFilter('all');

    if (file.size > APP_CONFIG.uploads.maxFileSizeBytes) {
      setErrorMessage(t.agreement.fileTooLargeError);
      return;
    }

    const allowed = APP_CONFIG.uploads.acceptedAgreementTypes as readonly string[];
    const mimeType =
      file.type || (file.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'image/jpeg');
    if (!allowed.includes(mimeType)) {
      setErrorMessage(t.agreement.uploadHint);
      return;
    }

    try {
      const { base64, dataUrl } = await readFileAsBase64(file);
      setSelectedFile({
        name: file.name,
        mimeType,
        size: file.size,
        base64,
        previewUrl: mimeType.startsWith('image/') ? dataUrl : undefined,
      });
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : t.common.errorTitle);
    }
  };

  /**
   * Submits the selected agreement photo or PDF to Gemini Vision for analysis.
   */
  const handleAnalyze = async () => {
    logFunctionCall('ReadAgreementScreen.handleAnalyze', {
      hasFile: Boolean(selectedFile),
      fileName: selectedFile?.name,
      language,
    });

    if (!selectedFile) {
      setErrorMessage(t.agreement.fileRequiredError);
      return;
    }

    setErrorMessage(null);
    setIsAnalyzing(true);
    setAnalysis(null);
    setClauseFilter('all');

    try {
      const result = await requestAgreementAnalysis({
        base64Data: selectedFile.base64,
        mimeType: selectedFile.mimeType,
        fileName: selectedFile.name,
        language,
      });
      setAnalysis(result);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : t.common.errorTitle);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const highCount = analysis
    ? analysis.riskyClauses.filter((c) => c.severity === 'high').length
    : 0;
  const checkCount = analysis
    ? analysis.riskyClauses.filter((c) => c.severity !== 'high').length
    : 0;
  const filteredClauses = analysis
    ? analysis.riskyClauses.filter((c) => {
        if (clauseFilter === 'high') return c.severity === 'high';
        if (clauseFilter === 'medium') return c.severity !== 'high';
        return true;
      })
    : [];

  return (
    <div className="w-full">
      {/* Full-Bleed Skyline Banner */}
      <SkylineHeader variant="page">
        <div className="min-w-0 max-w-2xl">
          <h1 className="saathi-wrap-anywhere font-display text-[2rem] font-bold leading-[1.12] tracking-[-0.025em] text-[#3E4A3D] desktop:text-[2.75rem] desktop:font-light">
            {t.agreement.title}
          </h1>
          <p className="saathi-wrap-anywhere mt-2 text-[0.9375rem] leading-[1.55] text-[#5E5F5B] sm:text-[1rem]">
            {t.agreement.subtitle}
          </p>
        </div>
      </SkylineHeader>

      {/* Main Content overlapping bottom of Skyline (-mt-10) */}
      <div className="saathi-container relative z-20 -mt-10 px-6 pb-8 desktop:px-8">
        <div className="grid grid-cols-1 gap-7 desktop:grid-cols-12 desktop:items-start">
          {/* LEFT COLUMN ON PC (col-span-5): Stamp-Paper Upload & Current Document Summary */}
          <section className="min-w-0 space-y-5 desktop:col-span-5">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              onChange={handleFileChange}
              className="hidden"
              aria-hidden="true"
            />
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleFileChange}
              className="hidden"
              aria-hidden="true"
            />

            {/* Stamp-Paper Upload Card (Stitch 5 & 5b) */}
            <div className="saathi-card relative overflow-hidden border border-dashed border-[#9AA68E] bg-white px-6 py-9 text-center">
              <svg
                viewBox="0 0 180 180"
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-1/2 h-40 w-40 -translate-x-1/2 -translate-y-1/2 text-[#3E4A3D] opacity-[0.05]"
              >
                <circle cx="90" cy="90" r="80" fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="3 6" />
                <circle cx="90" cy="90" r="62" fill="none" stroke="currentColor" strokeWidth="1.5" />
                <path d="M66 92 L82 108 L116 74" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
              </svg>

              <div className="relative z-10 flex flex-col items-center">
                <span
                  className="flex h-12 w-12 items-center justify-center rounded-full bg-[#E9F5DA] text-[#3E4A3D]"
                  aria-hidden="true"
                >
                  <Upload className="h-5 w-5" strokeWidth={1.6} />
                </span>
                <h2 className="mt-4 font-display text-[1.1875rem] font-semibold leading-[1.28] text-[#2B2F2A]">
                  {t.agreement.uploadTitle}
                </h2>
                <p className="mt-1.5 text-[0.8125rem] leading-[1.5] text-[#5E5F5B]">
                  {t.agreement.uploadHint}
                </p>

                <div className="mt-6 flex w-full flex-col justify-center gap-2.5 sm:flex-row sm:flex-wrap">
                  <motion.button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    whileTap={
                      prefersReducedMotion ? undefined : { scale: APP_CONFIG.motion.tapScale }
                    }
                    className="press-tactile inline-flex min-h-[2.875rem] w-full items-center justify-center gap-2 rounded-full bg-[#3E4A3D] px-5 text-[0.875rem] font-semibold text-white shadow-[0_8px_20px_-6px_rgba(62,74,61,0.35)] hover:bg-[#333E32] sm:w-auto sm:shrink-0"
                  >
                    <Upload className="h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />
                    <span className="saathi-wrap-anywhere">{t.agreement.chooseFileButton}</span>
                  </motion.button>

                  <motion.button
                    type="button"
                    onClick={() => cameraInputRef.current?.click()}
                    whileTap={
                      prefersReducedMotion ? undefined : { scale: APP_CONFIG.motion.tapScale }
                    }
                    className="press-tactile inline-flex min-h-[2.875rem] w-full items-center justify-center gap-2 rounded-full bg-[#EAE7DC] px-5 text-[0.875rem] font-semibold text-[#3E4A3D] hover:bg-[#DDDAD0] sm:w-auto sm:shrink-0"
                  >
                    <Camera className="h-4 w-4 shrink-0 text-[#3E4A3D]" strokeWidth={1.6} aria-hidden="true" />
                    <span className="saathi-wrap-anywhere">{t.agreement.takePhotoButton}</span>
                  </motion.button>
                </div>
              </div>
            </div>

            {/* Current Document Card (Shown whenever a real file is loaded — Stitch 5b) */}
            {selectedFile && (
              <div className="saathi-card space-y-4 p-6">
                <div className="flex items-center justify-between gap-2">
                  <p className="saathi-label">CURRENT DOCUMENT</p>
                  {analysis && (
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[0.6875rem] font-semibold uppercase ${
                        highCount > 0
                          ? 'bg-[#F9E9E7] text-[#581C1A]'
                          : 'bg-[#E6EFE4] text-[#1D361C]'
                      }`}
                    >
                      {highCount > 0
                        ? `${highCount} ${t.project.riskyLabel}`
                        : t.project.safeLabel}
                    </span>
                  )}
                </div>

                <div className="flex items-center justify-between gap-3 rounded-[18px] bg-[#F4F3EE] p-3.5">
                  <div className="flex min-w-0 items-center gap-3">
                    {selectedFile.previewUrl ? (
                      <img
                        src={selectedFile.previewUrl}
                        alt={selectedFile.name}
                        className="h-12 w-12 shrink-0 rounded-xl object-cover"
                      />
                    ) : (
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#E9F5DA] text-[#3E4A3D]">
                        <FileText className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="saathi-wrap-anywhere line-clamp-1 font-display text-[0.9375rem] font-semibold text-[#2B2F2A]">
                        {selectedFile.name}
                      </p>
                      <p className="mt-0.5 text-[0.75rem] text-[#7A7D76] tabular-nums">
                        {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB ·{' '}
                        {selectedFile.mimeType === 'application/pdf' ? 'PDF' : 'Image'}
                      </p>
                    </div>
                  </div>

                  <motion.button
                    type="button"
                    onClick={() => {
                      setSelectedFile(null);
                      setAnalysis(null);
                      setErrorMessage(null);
                    }}
                    whileTap={
                      prefersReducedMotion ? undefined : { scale: APP_CONFIG.motion.tapScale }
                    }
                    aria-label="Remove selected document"
                    className="press-tactile flex h-[2.5rem] w-[2.5rem] shrink-0 items-center justify-center rounded-full bg-[#EAE7DC] text-[#5E5F5B] hover:bg-[#DDDAD0] hover:text-[#2B2F2A]"
                  >
                    <X className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                  </motion.button>
                </div>

                {/* Real Risky / Check Counter Tiles when analyzed (Stitch 5b) */}
                {analysis && (
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-[18px] bg-[#F9E9E7] p-4">
                      <p className="font-display text-[1.5rem] font-semibold leading-none tabular-nums text-[#581C1A]">
                        {highCount}
                      </p>
                      <p className="mt-1.5 text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-[#581C1A]/85">
                        {t.agreement.highRiskLabel}
                      </p>
                    </div>
                    <div className="rounded-[18px] bg-[#FAF1E1] p-4">
                      <p className="font-display text-[1.5rem] font-semibold leading-none tabular-nums text-[#422C00]">
                        {checkCount}
                      </p>
                      <p className="mt-1.5 text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-[#422C00]/85">
                        {t.agreement.watchOutLabel}
                      </p>
                    </div>
                  </div>
                )}

                <motion.button
                  type="button"
                  onClick={handleAnalyze}
                  disabled={isAnalyzing}
                  whileTap={
                    prefersReducedMotion ? undefined : { scale: APP_CONFIG.motion.tapScale }
                  }
                  className="press-tactile inline-flex min-h-[3.125rem] w-full items-center justify-center gap-2 rounded-full bg-[#3E4A3D] px-6 text-[0.9375rem] font-semibold text-white shadow-[0_10px_24px_-6px_rgba(62,74,61,0.38)] hover:bg-[#333E32] disabled:opacity-60"
                >
                  {isAnalyzing ? (
                    <Loader2 className="h-5 w-5 animate-spin" strokeWidth={1.6} aria-hidden="true" />
                  ) : (
                    <FileText className="h-5 w-5" strokeWidth={1.6} aria-hidden="true" />
                  )}
                  <span>{isAnalyzing ? t.agreement.analyzing : t.agreement.analyzeButton}</span>
                </motion.button>
              </div>
            )}

            {errorMessage && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-[20px] bg-[#F9E9E7] p-4 text-[#581C1A]"
              >
                <AlertCircle
                  className="mt-0.5 h-5 w-5 shrink-0 text-[#B5655F]"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                <p className="text-[0.875rem] leading-[1.5]">{errorMessage}</p>
              </div>
            )}
          </section>

          {/* RIGHT COLUMN ON PC (col-span-7): Loading, Calm Guidance, or Filterable Flagged Clauses */}
          <div className="min-w-0 desktop:col-span-7">
            <AnimatePresence mode="wait">
              {isAnalyzing && (
                <motion.section
                  key="agreement-loading"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={APP_CONFIG.motion.reducedFade}
                  aria-live="polite"
                  className="saathi-card p-6"
                >
                  <div className="flex items-center gap-3 text-[#3E4A3D]">
                    <Loader2 className="h-5 w-5 animate-spin shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <p className="font-display text-[1rem] font-semibold">{t.agreement.analyzing}</p>
                  </div>
                  <div className="mt-5 space-y-3">
                    <div className="h-4 w-3/4 animate-pulse rounded-full bg-[#EAE7DC]" />
                    <div className="h-4 w-full animate-pulse rounded-full bg-[#F4F3EE]" />
                    <div className="h-4 w-5/6 animate-pulse rounded-full bg-[#F4F3EE]" />
                  </div>
                </motion.section>
              )}

              {!isAnalyzing && !analysis && (
                <motion.section
                  key="agreement-idle-guide"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={APP_CONFIG.motion.reducedFade}
                  className="space-y-4"
                >
                  <p className="saathi-label px-1">{t.agreement.riskyClausesTitle}</p>
                  <PaperCard tone="sage">
                    <h3 className="font-display text-[1.125rem] font-semibold text-[#2B2F2A]">
                      {t.agreement.summaryTitle}
                    </h3>
                    <p className="mt-2 text-[0.9375rem] leading-[1.55] text-[#5E5F5B]">
                      {t.cards.agreement.subtitle}
                    </p>
                    <p className="mt-4 rounded-[18px] bg-[#EFD3CE]/70 p-4 text-[0.8125rem] font-medium leading-[1.5] text-[#3D2C29]">
                      {t.project.disclaimer}
                    </p>
                  </PaperCard>
                </motion.section>
              )}

              {!isAnalyzing && analysis && (
                <motion.article
                  key={analysis.analyzedAt}
                  initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 18 }}
                  animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
                  exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 18 }}
                  transition={
                    prefersReducedMotion
                      ? APP_CONFIG.motion.reducedFade
                      : APP_CONFIG.motion.screenSpring
                  }
                  className="space-y-6"
                >
                  {/* Flagged Clauses Header + Stitch 5b Filter Pills */}
                  <div>
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-1">
                      <h3 className="saathi-label">{t.agreement.riskyClausesTitle}</h3>

                      {analysis.riskyClauses.length > 0 && (
                        <div className="flex items-center gap-1.5" role="group" aria-label="Filter clauses">
                          {(
                            [
                              { id: 'all', label: `${t.documents.all} (${analysis.riskyClauses.length})` },
                              { id: 'high', label: `${t.project.riskyLabel} (${highCount})` },
                              { id: 'medium', label: `${t.project.checkLabel} (${checkCount})` },
                            ] as const
                          ).map((chip) => (
                            <button
                              key={chip.id}
                              type="button"
                              onClick={() => setClauseFilter(chip.id)}
                              className={`press-tactile rounded-full px-3 py-1 text-[0.75rem] font-semibold transition-colors ${
                                clauseFilter === chip.id
                                  ? 'bg-[#3E4A3D] text-white'
                                  : 'bg-white text-[#5E5F5B] hover:bg-[#EAE7DC]'
                              }`}
                            >
                              {chip.label}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {analysis.riskyClauses.length === 0 ? (
                      <PaperCard tone="safe">
                        <div className="flex items-start gap-3 text-[#1D361C]">
                          <CheckCircle2
                            className="mt-0.5 h-5 w-5 shrink-0 text-[#5E7A5A]"
                            strokeWidth={1.5}
                            aria-hidden="true"
                          />
                          <p className="text-[0.9375rem] leading-[1.55]">
                            {t.agreement.noRiskyClauses}
                          </p>
                        </div>
                      </PaperCard>
                    ) : (
                      <ul className="space-y-4">
                        {filteredClauses.map((clause, idx) => {
                          const isHigh = clause.severity === 'high';
                          return (
                            <li key={idx}>
                              <PaperCard tone={isHigh ? 'risky' : 'check'}>
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  {clause.clauseReference ? (
                                    <p className="saathi-label">{clause.clauseReference}</p>
                                  ) : (
                                    <span />
                                  )}
                                  <span
                                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[0.6875rem] font-semibold uppercase tracking-[0.08em] ${
                                      isHigh
                                        ? 'bg-[#F9E9E7] text-[#581C1A]'
                                        : 'bg-[#FAF1E1] text-[#422C00]'
                                    }`}
                                  >
                                    <span
                                      className={`h-1.5 w-1.5 rounded-full ${
                                        isHigh ? 'bg-[#B5655F]' : 'bg-[#C9A15B]'
                                      }`}
                                      aria-hidden="true"
                                    />
                                    <span>
                                      {isHigh ? t.project.riskyLabel : t.project.checkLabel}
                                    </span>
                                  </span>
                                </div>

                                <h4 className="saathi-wrap-anywhere mt-2.5 font-display text-[1.125rem] font-semibold leading-[1.3] tracking-[-0.015em] text-[#2B2F2A]">
                                  {clause.title}
                                </h4>

                                <p className="saathi-wrap-anywhere mt-2 text-[0.9375rem] leading-[1.55] text-[#5E5F5B]">
                                  {clause.explanation}
                                </p>

                                {clause.buyerAdvice && (
                                  <div className="mt-4 rounded-[16px] bg-[#E9F5DA]/65 px-4 py-3 text-[0.875rem] font-medium leading-[1.5] text-[#293322]">
                                    <span className="font-semibold">
                                      {t.agreement.whatToAskLabel}:
                                    </span>{' '}
                                    {clause.buyerAdvice}
                                  </div>
                                )}
                              </PaperCard>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>

                  {/* Overall Risk Trust Seal & Plain Summary */}
                  <div className="saathi-card p-6">
                    <ScoreBadge
                      score={analysis.overallRisk}
                      title={analysis.documentType}
                      headline={t.agreement.summaryTitle}
                      t={t}
                    />

                    <p className="mt-5 text-[1rem] leading-[1.6] text-[#2B2F2A]">
                      {analysis.simpleSummary}
                    </p>

                    {analysis.keyTerms.length > 0 && (
                      <div className="mt-6">
                        <h3 className="saathi-label">{t.agreement.keyTermsTitle}</h3>
                        <dl className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                          {analysis.keyTerms.map((term, idx) => (
                            <div key={idx} className="rounded-[18px] bg-[#F4F3EE] p-4">
                              <dt className="saathi-label">{term.label}</dt>
                              <dd className="saathi-wrap-anywhere mt-1.5 font-display text-[0.9375rem] font-semibold text-[#2B2F2A]">
                                {term.value}
                              </dd>
                            </div>
                          ))}
                        </dl>
                      </div>
                    )}
                  </div>

                  {/* Missing Protections */}
                  {analysis.missingProtections.length > 0 && (
                    <PaperCard tone="sage">
                      <h3 className="font-display text-[1.0625rem] font-semibold text-[#2B2F2A]">
                        {t.agreement.missingProtectionsTitle}
                      </h3>
                      <ul className="mt-3 space-y-2 text-[0.9375rem] leading-[1.55] text-[#5E5F5B]">
                        {analysis.missingProtections.map((item, idx) => (
                          <li key={idx} className="flex items-start gap-2.5">
                            <span
                              className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#5E7A5A]"
                              aria-hidden="true"
                            />
                            <span className="saathi-wrap-anywhere">{item}</span>
                          </li>
                        ))}
                      </ul>
                    </PaperCard>
                  )}

                  {/* Mandatory Disclaimer */}
                  <p className="rounded-[24px] bg-[#EFD3CE]/80 p-5 text-[0.8125rem] font-medium leading-[1.55] text-[#3D2C29]">
                    {t.project.disclaimer}
                  </p>
                </motion.article>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
}
