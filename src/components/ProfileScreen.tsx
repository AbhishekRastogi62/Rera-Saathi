/**
 * Feature: Profile & Multi-Language Preferences Screen (Final Stitch 7 Mobile & 8b Desktop)
 *
 * Matches Stitch Screen 7 (Mobile) and Screen 8b (Desktop) while offering the full
 * 10-language Google selector for Indian home buyers and NRIs, real device check
 * counters (`recentChecks`), official RERA verification links, and the Blush disclaimer:
 * - Skyline banner at top (`SkylineHeader variant="page"`) with overlapping `-mt-10` layout.
 * - PC (>=1200px): Left (`col-span-4`) has the centered Avatar + real activity counters +
 *   Blush disclaimer; Right (`col-span-8`) has My Activity spanning top + Preferences (with
 *   10-language grid) and Privacy & Help side by side!
 *
 * Use Cases:
 * 1. Choose Any of 10 Indian Languages: Pick English, Hindi, Marathi, Gujarati, Tamil,
 *    Telugu, Kannada, Malayalam, Bengali, or Punjabi from a calm pill grid.
 * 2. Access Official Verification Guidance: Jump straight into state RERA guidance.
 */

import { motion, useReducedMotion } from 'motion/react';
import { Check, ChevronRight, Globe, Loader2, ShieldCheck } from 'lucide-react';
import { APP_CONFIG } from '../config/appConfig';
import { SUPPORTED_LANGUAGES } from '../config/languages';
import type { TranslationBundle } from '../i18n/translations';
import type { AppLanguage, RecentCheckSummary, ScreenId } from '../types/rera';
import { logFunctionCall } from '../utils/logger';
import { SkylineHeader } from './SkylineHeader';

interface ProfileScreenProps {
  language: AppLanguage;
  isTranslating?: boolean;
  t: TranslationBundle;
  recentChecks: RecentCheckSummary[];
  onChangeLanguage: (lang: AppLanguage) => void;
  onSelectScreen: (screen: ScreenId) => void;
  onOpenGuidanceSheet: () => void;
}

/**
 * Renders the final Stitch Profile & Preferences screen with skyline banner, avatar stats
 * card, real activity counts, 10-language selector, and official verification links.
 *
 * @param props - Active language, translating flag, translations, local checks, and app callbacks.
 * @returns Profile screen element.
 */
export function ProfileScreen({
  language,
  isTranslating = false,
  t,
  recentChecks,
  onChangeLanguage,
  onSelectScreen,
  onOpenGuidanceSheet,
}: ProfileScreenProps) {
  const prefersReducedMotion = useReducedMotion();

  const projectCount = recentChecks.filter((c) => c.kind === 'project').length;
  const plotCount = recentChecks.filter((c) => c.kind === 'plot').length;
  const totalCount = recentChecks.length;

  /**
   * Selects a language from the 10-language grid and logs the action.
   */
  const handleSelectLanguage = (nextLang: AppLanguage) => {
    logFunctionCall('ProfileScreen.handleSelectLanguage', { nextLang });
    onChangeLanguage(nextLang);
  };

  return (
    <div className="w-full">
      {/* Full-Bleed Skyline Banner */}
      <SkylineHeader variant="page">
        <div className="min-w-0 max-w-2xl">
          <h1 className="saathi-wrap-anywhere font-display text-[2rem] font-bold leading-[1.12] tracking-[-0.025em] text-[#3E4A3D] desktop:text-[2.75rem] desktop:font-light">
            {t.profile.title}
          </h1>
          <p className="saathi-wrap-anywhere mt-2 text-[0.9375rem] leading-[1.55] text-[#5E5F5B] sm:text-[1rem]">
            {t.profile.allLanguagesHint}
          </p>
        </div>
      </SkylineHeader>

      {/* Main Content overlapping bottom of Skyline (-mt-10) */}
      <div className="saathi-container relative z-20 -mt-10 px-6 pb-8 desktop:px-8">
        <div className="grid grid-cols-1 gap-7 desktop:grid-cols-12 desktop:items-start">
          {/* LEFT COLUMN ON PC (col-span-4): Centered Avatar + Real Stats + Blush Disclaimer */}
          <div className="space-y-5 desktop:col-span-4">
            <section className="saathi-card flex flex-col items-center p-6 text-center">
              <span
                aria-hidden="true"
                className="flex h-16 w-16 items-center justify-center rounded-full bg-[#E9F5DA] text-[#3E4A3D]"
              >
                <ShieldCheck className="h-7 w-7" strokeWidth={1.5} />
              </span>
              <h2 className="mt-3.5 font-display text-[1.25rem] font-semibold leading-[1.25] text-[#2B2F2A]">
                {t.appName}
              </h2>
              <p className="mt-1 text-[0.8125rem] text-[#5E5F5B]">{t.regionBadge}</p>
              <span className="mt-2.5 inline-flex items-center rounded-full bg-[#E9F5DA] px-3 py-1 text-[0.75rem] font-semibold text-[#293322] tabular-nums">
                {totalCount}{' '}
                {totalCount === 1 ? t.profile.checksSavedSingular : t.profile.checksSavedPlural}
              </span>

              {/* Real Device Check Breakdown (Matches Stitch 8b 3-column stat bar) */}
              <div className="mt-5 grid w-full grid-cols-3 gap-2 border-t border-[#EAE7DC] pt-4">
                <div>
                  <p className="font-display text-[1.125rem] font-semibold tabular-nums text-[#2B2F2A]">
                    {projectCount}
                  </p>
                  <p className="saathi-label mt-0.5 text-[0.625rem]">{t.documents.reports}</p>
                </div>
                <div>
                  <p className="font-display text-[1.125rem] font-semibold tabular-nums text-[#2B2F2A]">
                    {plotCount}
                  </p>
                  <p className="saathi-label mt-0.5 text-[0.625rem]">{t.documents.plots}</p>
                </div>
                <div>
                  <p className="font-display text-[1.125rem] font-semibold tabular-nums text-[#2B2F2A]">
                    {totalCount}
                  </p>
                  <p className="saathi-label mt-0.5 text-[0.625rem]">{t.documents.all}</p>
                </div>
              </div>
            </section>

            {/* Soft Blush Mandatory Guidance Disclaimer */}
            <section className="rounded-[24px] bg-[#EFD3CE] p-5 text-[#3D2C29]">
              <p className="text-[0.8125rem] font-medium leading-[1.55]">
                {t.project.disclaimer}
              </p>
            </section>

            <p className="px-1 text-center text-[0.75rem] text-[#7A7D76] desktop:text-left">
              Saathi · {t.profile.allIndiaCoverage}
            </p>
          </div>

          {/* RIGHT COLUMN ON PC (col-span-8): My Activity + Preferences & Help Grid */}
          <div className="space-y-6 desktop:col-span-8">
            {/* My Activity Card */}
            <section className="saathi-card overflow-hidden">
              <p className="saathi-label px-6 pt-5 pb-2">{t.profile.myActivity}</p>
              <div className="divide-y divide-[#EAE7DC]">
                <motion.button
                  type="button"
                  onClick={() => onSelectScreen('project')}
                  whileTap={
                    prefersReducedMotion ? undefined : { scale: APP_CONFIG.motion.tapScale }
                  }
                  className="press-tactile flex min-h-[3.5rem] w-full items-center justify-between px-6 py-3.5 text-left hover:bg-[#F4F3EE]/60"
                >
                  <span className="text-[0.9375rem] font-medium text-[#2B2F2A]">
                    {t.cards.project.title}
                  </span>
                  <span className="inline-flex items-center gap-2 text-[0.875rem] font-medium tabular-nums text-[#7A7D76]">
                    <span>{projectCount}</span>
                    <ChevronRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                  </span>
                </motion.button>

                <motion.button
                  type="button"
                  onClick={() => onSelectScreen('agreement')}
                  whileTap={
                    prefersReducedMotion ? undefined : { scale: APP_CONFIG.motion.tapScale }
                  }
                  className="press-tactile flex min-h-[3.5rem] w-full items-center justify-between px-6 py-3.5 text-left hover:bg-[#F4F3EE]/60"
                >
                  <span className="text-[0.9375rem] font-medium text-[#2B2F2A]">
                    {t.cards.agreement.title}
                  </span>
                  <ChevronRight className="h-4 w-4 text-[#7A7D76]" strokeWidth={1.5} aria-hidden="true" />
                </motion.button>

                <motion.button
                  type="button"
                  onClick={() => onSelectScreen('plot')}
                  whileTap={
                    prefersReducedMotion ? undefined : { scale: APP_CONFIG.motion.tapScale }
                  }
                  className="press-tactile flex min-h-[3.5rem] w-full items-center justify-between px-6 py-3.5 text-left hover:bg-[#F4F3EE]/60"
                >
                  <span className="text-[0.9375rem] font-medium text-[#2B2F2A]">
                    {t.cards.plot.title}
                  </span>
                  <span className="inline-flex items-center gap-2 text-[0.875rem] font-medium tabular-nums text-[#7A7D76]">
                    <span>{plotCount}</span>
                    <ChevronRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                  </span>
                </motion.button>
              </div>
            </section>

            {/* Preferences + Privacy & Help Side-by-Side on Desktop (Stitch 8b) */}
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              {/* Preferences with 10-Language Google Selector */}
              <section className="saathi-card divide-y divide-[#EAE7DC] overflow-hidden">
                <div className="p-6">
                  <p className="saathi-label mb-3">{t.profile.preferences}</p>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Globe className="h-4 w-4 text-[#3E4A3D]" strokeWidth={1.6} aria-hidden="true" />
                      <span className="text-[0.9375rem] font-semibold text-[#2B2F2A]">
                        {t.profile.language}
                      </span>
                    </div>
                    {isTranslating && (
                      <span className="inline-flex items-center gap-1.5 text-[0.75rem] font-medium text-[#5E7A5A]">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                        <span>{t.profile.translatingUi}</span>
                      </span>
                    )}
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-2">
                    {SUPPORTED_LANGUAGES.map((entry) => {
                      const isSelected = language === entry.code;
                      return (
                        <motion.button
                          key={entry.code}
                          type="button"
                          onClick={() => handleSelectLanguage(entry.code)}
                          whileTap={
                            prefersReducedMotion ? undefined : { scale: APP_CONFIG.motion.tapScale }
                          }
                          aria-pressed={isSelected}
                          className={`press-tactile flex min-h-[2.75rem] items-center justify-between rounded-2xl px-3 py-2 text-left text-[0.8125rem] transition-colors ${
                            isSelected
                              ? 'bg-[#3E4A3D] font-semibold text-white'
                              : 'bg-[#F4F3EE] font-medium text-[#2B2F2A] hover:bg-[#E9F5DA]'
                          }`}
                        >
                          <span className="min-w-0 truncate">
                            <span className="block leading-tight">{entry.nativeName}</span>
                            <span
                              className={`block text-[0.6875rem] leading-tight ${
                                isSelected ? 'text-white/75' : 'text-[#7A7D76]'
                              }`}
                            >
                              {entry.englishName}
                            </span>
                          </span>
                          {isSelected && (
                            <Check className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                          )}
                        </motion.button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex min-h-[3.5rem] items-center justify-between px-6 py-4">
                  <span className="text-[0.875rem] font-medium text-[#2B2F2A]">
                    {t.profile.coverage}
                  </span>
                  <span className="text-[0.8125rem] text-[#5E5F5B]">
                    {t.profile.allIndiaCoverage}
                  </span>
                </div>
              </section>

              {/* Privacy & Official Verification Help */}
              <section className="saathi-card h-fit overflow-hidden">
                <p className="saathi-label px-6 pt-5 pb-2">{t.profile.verificationHelp}</p>
                <div className="divide-y divide-[#EAE7DC]">
                  <motion.button
                    type="button"
                    onClick={() => {
                      logFunctionCall('ProfileScreen.openGuidanceSheet', {});
                      onOpenGuidanceSheet();
                    }}
                    whileTap={
                      prefersReducedMotion ? undefined : { scale: APP_CONFIG.motion.tapScale }
                    }
                    className="press-tactile flex min-h-[3.5rem] w-full items-center justify-between px-6 py-4 text-left hover:bg-[#F4F3EE]/60"
                  >
                    <span className="text-[0.9375rem] font-medium text-[#2B2F2A]">
                      {t.helpTitle}
                    </span>
                    <ChevronRight className="h-4 w-4 text-[#7A7D76]" strokeWidth={1.5} aria-hidden="true" />
                  </motion.button>

                  <a
                    href={APP_CONFIG.portals.upReraUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="press-tactile flex min-h-[3.5rem] w-full items-center justify-between px-6 py-4 text-left hover:bg-[#F4F3EE]/60"
                  >
                    <span className="text-[0.9375rem] font-medium text-[#2B2F2A]">
                      {t.officialUpRera}
                    </span>
                    <ChevronRight className="h-4 w-4 text-[#7A7D76]" strokeWidth={1.5} aria-hidden="true" />
                  </a>

                  <a
                    href={APP_CONFIG.portals.upBhulekhUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="press-tactile flex min-h-[3.5rem] w-full items-center justify-between px-6 py-4 text-left hover:bg-[#F4F3EE]/60"
                  >
                    <span className="text-[0.9375rem] font-medium text-[#2B2F2A]">
                      {t.officialUpBhulekh}
                    </span>
                    <ChevronRight className="h-4 w-4 text-[#7A7D76]" strokeWidth={1.5} aria-hidden="true" />
                  </a>
                </div>
              </section>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
