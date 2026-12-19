/**
 * Feature: Documents History Screen (Final Stitch 7b Desktop & 8 Mobile Layout)
 *
 * Displays ONLY real client-side `recentChecks` stored in localStorage while matching
 * Stitch Screen 8 (Mobile) and Screen 7b (Desktop):
 * - Skyline banner at top (`SkylineHeader variant="page"`) with overlapping `-mt-10` content.
 * - Mobile/Tablet (<1200px): Soft segmented 4-tab bar + stacked Paper Cards.
 * - PC (>=1200px): Left `col-span-3` vertical Categories card (`All / Agreements / Plots /
 *   Reports` with real counts) + Right `col-span-9` 2-column grid of saved Paper Cards.
 *
 * Use Cases:
 * 1. Review Recent Reports: Revisit checked RERA projects and non-RERA plots on this device.
 * 2. Quick Tool Launch: Jump straight into scanning an agreement or starting a new check.
 */

import { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ChevronRight, FileSearch, MapPin, Search } from 'lucide-react';
import { APP_CONFIG } from '../config/appConfig';
import { getLanguageConfig } from '../config/languages';
import type { TranslationBundle } from '../i18n/translations';
import type { AppLanguage, RecentCheckSummary, ScreenId } from '../types/rera';
import { logFunctionCall } from '../utils/logger';
import { PaperCard, type PaperCardTone } from './PaperCard';
import { SkylineHeader } from './SkylineHeader';
import { TrustSeal } from './TrustSeal';

interface DocumentsScreenProps {
  language: AppLanguage;
  t: TranslationBundle;
  recentChecks: RecentCheckSummary[];
  onSelectScreen: (screen: ScreenId) => void;
}

type DocCategory = 'all' | 'agreements' | 'plots' | 'reports';

/**
 * Maps a RiskScore to the matching Stitch PaperCard top strip tone.
 */
function scoreToTone(score: RecentCheckSummary['score']): PaperCardTone {
  if (score === 'green') return 'safe';
  if (score === 'red') return 'risky';
  return 'check';
}

/**
 * Renders the final Stitch Documents screen with skyline banner, desktop vertical category
 * filter card, mobile segmented tabs, and real local checks grid.
 *
 * @param props - Active language, translations, local recent checks, and navigation callback.
 * @returns Documents screen element.
 */
export function DocumentsScreen({
  language,
  t,
  recentChecks,
  onSelectScreen,
}: DocumentsScreenProps) {
  const prefersReducedMotion = useReducedMotion();
  const [category, setCategory] = useState<DocCategory>('all');
  const localeTag = getLanguageConfig(language).speechLocale;

  const reportsCount = recentChecks.filter((item) => item.kind === 'project').length;
  const plotsCount = recentChecks.filter((item) => item.kind === 'plot').length;

  const tabs: Array<{ id: DocCategory; label: string; count: number }> = [
    { id: 'all', label: t.documents.all, count: recentChecks.length },
    { id: 'agreements', label: t.documents.agreements, count: 0 },
    { id: 'plots', label: t.documents.plots, count: plotsCount },
    { id: 'reports', label: t.documents.reports, count: reportsCount },
  ];

  const filteredChecks = recentChecks.filter((item) => {
    if (category === 'all') return true;
    if (category === 'reports') return item.kind === 'project';
    if (category === 'plots') return item.kind === 'plot';
    return false;
  });

  /**
   * Switches the active document filter tab and logs the interaction.
   */
  const handleSelectTab = (next: DocCategory) => {
    logFunctionCall('DocumentsScreen.handleSelectTab', { next });
    setCategory(next);
  };

  return (
    <div className="w-full">
      {/* Full-Bleed Skyline Banner */}
      <SkylineHeader variant="page">
        <div className="min-w-0 max-w-2xl">
          <h1 className="saathi-wrap-anywhere font-display text-[2rem] font-bold leading-[1.12] tracking-[-0.025em] text-[#3E4A3D] desktop:text-[2.75rem] desktop:font-light">
            {t.documents.title}
          </h1>
          <p className="saathi-wrap-anywhere mt-2 text-[0.9375rem] leading-[1.55] text-[#5E5F5B] sm:text-[1rem]">
            {t.recentChecksTitle}
          </p>
        </div>
      </SkylineHeader>

      {/* Main Content overlapping bottom of Skyline (-mt-10) */}
      <div className="saathi-container relative z-20 -mt-10 px-6 pb-8 desktop:px-8">
        {/* Phone & Tablet Soft Segmented Filter Tabs */}
        <div
          role="tablist"
          aria-label={t.documents.categoriesAria}
          className="mb-6 flex items-center gap-1 rounded-full bg-white/95 p-1 shadow-[0_10px_28px_-8px_rgba(43,47,42,0.10)] backdrop-blur-sm desktop:hidden"
        >
          {tabs.map((tab) => {
            const isActive = category === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => handleSelectTab(tab.id)}
                className={`press-tactile min-h-[2.75rem] min-w-0 flex-1 rounded-full px-1.5 text-[0.75rem] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3E4A3D] sm:px-3 sm:text-[0.8125rem] ${
                  isActive
                    ? 'bg-[#EAE7DC] font-semibold text-[#2B2F2A]'
                    : 'text-[#5E5F5B] hover:text-[#2B2F2A]'
                }`}
              >
                <span className="block truncate">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Desktop 2-Column Layout (col-span-3 Categories Left | col-span-9 Cards Right — Stitch 7b) */}
        <div className="grid grid-cols-1 gap-7 desktop:grid-cols-12 desktop:items-start">
          {/* Desktop Vertical Categories Card */}
          <aside className="saathi-card hidden p-5 desktop:col-span-3 desktop:block">
            <p className="saathi-label mb-3 px-2">{t.documents.categoriesAria}</p>
            <div role="tablist" aria-label={t.documents.categoriesAria} className="space-y-1.5">
              {tabs.map((tab) => {
                const isActive = category === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => handleSelectTab(tab.id)}
                    className={`press-tactile flex min-h-[2.75rem] w-full items-center justify-between rounded-full px-4 text-[0.875rem] transition-colors ${
                      isActive
                        ? 'bg-[#3E4A3D] font-semibold text-white'
                        : 'font-medium text-[#5E5F5B] hover:bg-[#F4F3EE] hover:text-[#2B2F2A]'
                    }`}
                  >
                    <span className="truncate">{tab.label}</span>
                    <span
                      className={`tabular-nums text-[0.75rem] ${
                        isActive ? 'text-white/85' : 'text-[#7A7D76]'
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Cards Grid / Empty State */}
          <section className="min-w-0 desktop:col-span-9">
            {filteredChecks.length > 0 ? (
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                {filteredChecks.map((item) => (
                  <motion.button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      logFunctionCall('DocumentsScreen.openCheck', { id: item.id, kind: item.kind });
                      onSelectScreen(item.kind === 'project' ? 'project' : 'plot');
                    }}
                    whileTap={
                      prefersReducedMotion ? undefined : { scale: APP_CONFIG.motion.tapScale }
                    }
                    className="press-tactile block w-full rounded-[24px] text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3E4A3D]"
                  >
                    <PaperCard tone={scoreToTone(item.score)}>
                      <p className="saathi-label tabular-nums">
                        {new Date(item.checkedAt).toLocaleDateString(localeTag, {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}{' '}
                        · {item.kind === 'project' ? t.documents.reports : t.documents.plots}
                      </p>

                      <h2 className="saathi-wrap-anywhere mt-2 line-clamp-2 font-display text-[1.125rem] font-semibold leading-[1.3] tracking-[-0.015em] text-[#2B2F2A]">
                        {item.title}
                      </h2>

                      <div className="mt-4 flex items-center justify-between gap-3">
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
                        <span className="inline-flex items-center gap-1 text-[0.8125rem] font-medium text-[#5E5F5B]">
                          <span>Open</span>
                          <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
                        </span>
                      </div>
                    </PaperCard>
                  </motion.button>
                ))}
              </div>
            ) : (
              <PaperCard tone="sage">
                <p className="saathi-label">
                  {category === 'agreements'
                    ? t.cards.agreement.title
                    : category === 'plots'
                      ? t.cards.plot.title
                      : t.cards.project.title}
                </p>
                <h2 className="mt-2 font-display text-[1.25rem] font-semibold leading-[1.3] text-[#2B2F2A]">
                  {category === 'agreements'
                    ? t.documents.emptyAgreementsTitle
                    : t.documents.emptyChecksTitle}
                </h2>
                <p className="mt-2 text-[0.9375rem] leading-[1.55] text-[#5E5F5B]">
                  {category === 'agreements'
                    ? t.cards.agreement.subtitle
                    : t.documents.emptyChecksBody}
                </p>

                <div className="mt-6 flex flex-wrap gap-3">
                  <motion.button
                    type="button"
                    onClick={() => onSelectScreen('project')}
                    whileTap={
                      prefersReducedMotion ? undefined : { scale: APP_CONFIG.motion.tapScale }
                    }
                    className="press-tactile inline-flex min-h-[2.875rem] items-center gap-2 rounded-full bg-[#3E4A3D] px-5 text-[0.875rem] font-semibold text-white hover:bg-[#333E32]"
                  >
                    <Search className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                    <span>{t.cards.project.title}</span>
                  </motion.button>
                  <motion.button
                    type="button"
                    onClick={() => onSelectScreen('agreement')}
                    whileTap={
                      prefersReducedMotion ? undefined : { scale: APP_CONFIG.motion.tapScale }
                    }
                    className="press-tactile inline-flex min-h-[2.875rem] items-center gap-2 rounded-full bg-[#EAE7DC] px-5 text-[0.875rem] font-medium text-[#2B2F2A] hover:bg-[#DDDAD0]"
                  >
                    <FileSearch className="h-4 w-4 text-[#3E4A3D]" strokeWidth={1.6} aria-hidden="true" />
                    <span>{t.cards.agreement.title}</span>
                  </motion.button>
                  <motion.button
                    type="button"
                    onClick={() => onSelectScreen('plot')}
                    whileTap={
                      prefersReducedMotion ? undefined : { scale: APP_CONFIG.motion.tapScale }
                    }
                    className="press-tactile inline-flex min-h-[2.875rem] items-center gap-2 rounded-full bg-[#EAE7DC] px-5 text-[0.875rem] font-medium text-[#2B2F2A] hover:bg-[#DDDAD0]"
                  >
                    <MapPin className="h-4 w-4 text-[#3E4A3D]" strokeWidth={1.6} aria-hidden="true" />
                    <span>{t.cards.plot.title}</span>
                  </motion.button>
                </div>
              </PaperCard>
            )}

            {/* Quick Blush link to scan an agreement right away */}
            <motion.button
              type="button"
              onClick={() => onSelectScreen('agreement')}
              whileTap={prefersReducedMotion ? undefined : { scale: APP_CONFIG.motion.tapScale }}
              className="press-tactile mt-6 flex min-h-[4rem] w-full items-center justify-between gap-4 rounded-[24px] bg-[#EFD3CE] px-6 py-4 text-left text-[#3D2C29] hover:brightness-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3E4A3D]"
            >
              <span className="text-[0.9375rem] font-medium leading-[1.4]">
                {t.cards.agreement.title} — {t.cards.agreement.hint}
              </span>
              <ChevronRight className="h-5 w-5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
            </motion.button>
          </section>
        </div>
      </div>
    </div>
  );
}
