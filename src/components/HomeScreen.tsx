/**
 * Feature: RERA Saathi Home Screen (Final Google Stitch Skyline & Responsive Layout)
 *
 * Matches Stitch Screen 1 (Mobile) and Screen 1b (Desktop) while keeping 100% real data:
 * - Phone (<768px) & Tablet (768–1199px):
 *   - 422px full-bleed golden-hour skyline hero with Manrope Light 40px heading and tagline.
 *   - Floating Last Checked Trust Seal card overlapping bottom of skyline by ~40px (`-mt-10`).
 *   - 2×2 white quick-action feature tiles with `#E9F5DA` sage circles.
 *   - Soft Blush (`#EFD3CE`) Agreement callout card + additional saved local checks.
 * - PC (>=1200px):
 *   - 600px full-bleed skyline hero with Manrope Light 64px headline, tagline, quick search
 *     pill (wired directly to Check a Project), and Last Checked Trust Seal card on the right.
 *   - 4 tall feature tiles in one row overlapping the softened bottom edge of the hero.
 *   - 2-column section: Recent Checks (real device history) left + Blush Agreement card right.
 *   - Editorial "How Saathi Checks" (`01 / 02 / 03`) 3-card row + soft `#EAE7DC` "Before You Pay"
 *     4-point buyer checklist strip.
 *
 * Use Cases:
 * 1. Immediate Pan-India Verification: Jump straight into checking any Indian RERA project
 *    from the hero search pill or open Voice, Agreement Reader, or Plot Check in one tap.
 * 2. Real Device History: Surfaces real past project and plot checks stored locally.
 */

import { type FormEvent, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  FileSearch,
  MapPin,
  Mic,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { APP_CONFIG } from '../config/appConfig';
import type { TranslationBundle } from '../i18n/translations';
import type { RecentCheckSummary, ScreenId } from '../types/rera';
import { logFunctionCall } from '../utils/logger';
import { SkylineHeader } from './SkylineHeader';
import { TrustSeal } from './TrustSeal';

interface HomeScreenProps {
  t: TranslationBundle;
  recentChecks: RecentCheckSummary[];
  onSelectScreen: (screen: ScreenId) => void;
  onQuickProjectSearch: (query: string) => void;
}

/**
 * Renders the final Stitch Home Screen with skyline hero, overlapping Last Checked card,
 * responsive quick-action tiles, real Recent Checks, Blush agreement card, and desktop guides.
 *
 * @param props - Active translations, real device checks, navigation & quick-search callbacks.
 * @returns Home screen view.
 */
export function HomeScreen({
  t,
  recentChecks,
  onSelectScreen,
  onQuickProjectSearch,
}: HomeScreenProps) {
  const prefersReducedMotion = useReducedMotion();
  const [heroQuery, setHeroQuery] = useState('');

  const cards: Array<{
    id: Extract<ScreenId, 'voice' | 'project' | 'agreement' | 'plot'>;
    title: string;
    subtitle: string;
    hint: string;
    icon: typeof Mic;
  }> = [
    {
      id: 'voice',
      title: t.cards.voice.title,
      subtitle: t.cards.voice.subtitle,
      hint: t.cards.voice.hint,
      icon: Mic,
    },
    {
      id: 'project',
      title: t.cards.project.title,
      subtitle: t.cards.project.subtitle,
      hint: t.cards.project.hint,
      icon: ShieldCheck,
    },
    {
      id: 'agreement',
      title: t.cards.agreement.title,
      subtitle: t.cards.agreement.subtitle,
      hint: t.cards.agreement.hint,
      icon: FileSearch,
    },
    {
      id: 'plot',
      title: t.cards.plot.title,
      subtitle: t.cards.plot.subtitle,
      hint: t.cards.plot.hint,
      icon: MapPin,
    },
  ];

  const latestCheck = recentChecks[0] ?? null;
  const remainingChecks = recentChecks.slice(1);

  /**
   * Navigates into the selected feature screen and logs the interaction.
   */
  const handleCardClick = (screenId: ScreenId) => {
    logFunctionCall('HomeScreen.handleCardClick', { screenId });
    onSelectScreen(screenId);
  };

  /**
   * Submits the Desktop Home hero search pill straight into Check a Project.
   */
  const handleHeroSearchSubmit = (event: FormEvent) => {
    event.preventDefault();
    logFunctionCall('HomeScreen.handleHeroSearchSubmit', { query: heroQuery.trim() });
    onQuickProjectSearch(heroQuery);
  };

  /**
   * Renders the floating Last Checked Trust Seal card (shared between Mobile overlap & PC hero).
   */
  const renderLastCheckedCard = () => {
    if (latestCheck) {
      return (
        <motion.button
          type="button"
          onClick={() =>
            handleCardClick(latestCheck.kind === 'project' ? 'project' : 'plot')
          }
          whileTap={
            prefersReducedMotion ? undefined : { scale: APP_CONFIG.motion.tapScale }
          }
          className="saathi-card press-tactile flex w-full items-center justify-between gap-4 p-6 text-left shadow-[0_16px_40px_-8px_rgba(43,47,42,0.10)] hover:shadow-[0_20px_44px_-8px_rgba(43,47,42,0.13)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3E4A3D]"
        >
          <div className="min-w-0 flex-1">
            <p className="saathi-label saathi-wrap-anywhere">{t.recentChecksTitle}</p>
            <h2 className="saathi-wrap-anywhere mt-1.5 line-clamp-2 font-display text-[1.25rem] font-semibold leading-[1.25] tracking-[-0.015em] text-[#3E4A3D]">
              {latestCheck.title}
            </h2>
            <p className="saathi-wrap-anywhere mt-1 text-[0.875rem] text-[#5E5F5B]">
              {latestCheck.kind === 'project'
                ? t.cards.project.title
                : t.cards.plot.title}
            </p>
          </div>
          <TrustSeal
            score={latestCheck.score}
            numericScore={latestCheck.numericScore}
            confidence={latestCheck.confidence}
            statusLabel={
              latestCheck.confidence === 'low'
                ? t.project.notEnoughVerifiedData
                : t.scores[latestCheck.score].short
            }
            size="md"
          />
        </motion.button>
      );
    }

    return (
      <motion.button
        type="button"
        onClick={() => handleCardClick('project')}
        whileTap={
          prefersReducedMotion ? undefined : { scale: APP_CONFIG.motion.tapScale }
        }
        className="saathi-card press-tactile flex w-full items-center justify-between gap-4 p-6 text-left shadow-[0_16px_40px_-8px_rgba(43,47,42,0.10)] hover:shadow-[0_20px_44px_-8px_rgba(43,47,42,0.13)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3E4A3D]"
      >
        <div className="min-w-0 flex-1">
          <p className="saathi-label">{t.regionBadge}</p>
          <h2 className="mt-1.5 font-display text-[1.25rem] font-semibold leading-[1.25] tracking-[-0.015em] text-[#3E4A3D]">
            {t.cards.project.title}
          </h2>
          <p className="mt-1 text-[0.875rem] leading-[1.45] text-[#5E5F5B]">
            {t.cards.project.hint}
          </p>
        </div>
        <TrustSeal
          score="green"
          statusLabel={t.scores.green.short}
          size="md"
        />
      </motion.button>
    );
  };

  return (
    <div className="w-full">
      {/* Full-Bleed Golden-Hour Skyline Hero */}
      <SkylineHeader variant="home">
        <div className="grid grid-cols-1 gap-8 desktop:grid-cols-12 desktop:items-center">
          {/* Left Hero Copy + Desktop Search Bar */}
          <div className="min-w-0 desktop:col-span-7">
            <h1 className="saathi-wrap-anywhere font-display text-[2.5rem] font-light leading-[1.08] tracking-[-0.03em] text-[#3E4A3D] desktop:text-[4rem] desktop:leading-[1.05]">
              {t.appName}
            </h1>
            <p className="mt-2 font-sans text-[1rem] font-medium text-[#3E4A3D] desktop:mt-3 desktop:text-[1.5rem] desktop:font-normal">
              {t.tagline}
            </p>
            <p className="mt-2.5 hidden max-w-xl text-[1rem] leading-[1.55] text-[#5E5F5B] desktop:block">
              {t.homeIntro}
            </p>

            {/* Desktop Hero Quick Search Pill (Stitch 1b) */}
            <form
              onSubmit={handleHeroSearchSubmit}
              className="mt-7 hidden max-w-[34rem] items-center rounded-full bg-white p-1.5 pl-4 shadow-[0_16px_40px_-8px_rgba(43,47,42,0.10)] desktop:flex"
            >
              <Search
                className="h-5 w-5 shrink-0 text-[#7A7D76]"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              <label htmlFor="home-hero-project-search" className="sr-only">
                {t.project.inputLabel}
              </label>
              <input
                id="home-hero-project-search"
                type="text"
                value={heroQuery}
                onChange={(e) => setHeroQuery(e.target.value)}
                placeholder={t.project.inputPlaceholder}
                className="min-h-[3rem] flex-1 bg-transparent px-3 text-[0.9375rem] text-[#2B2F2A] placeholder:text-[#7A7D76] focus:outline-none"
              />
              <motion.button
                type="submit"
                whileTap={
                  prefersReducedMotion ? undefined : { scale: APP_CONFIG.motion.tapScale }
                }
                className="press-tactile inline-flex min-h-[3rem] items-center justify-center rounded-full bg-[#3E4A3D] px-6 text-[0.9375rem] font-semibold text-white hover:bg-[#333E32] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3E4A3D]"
              >
                {t.nav.check}
              </motion.button>
            </form>
          </div>

          {/* Desktop Right Hero: Floating Last Checked Card inside the Skyline Hero */}
          <div className="hidden desktop:col-span-5 desktop:block">
            {renderLastCheckedCard()}
          </div>
        </div>
      </SkylineHeader>

      {/* Main Content Container */}
      <div className="saathi-container px-6 pb-8 desktop:px-8">
        {/* Phone & Tablet: Floating Last Checked Card overlapping bottom of skyline by ~40px */}
        <div className="relative z-20 -mt-10 desktop:hidden">
          {renderLastCheckedCard()}
        </div>

        {/* Four Quick-Action Feature Tiles: 2x2 on Phone/Tablet, 1x4 overlapping hero on Desktop */}
        <section
          aria-label="Property verification tools"
          className="relative z-20 mt-6 grid grid-cols-2 gap-4 md:gap-5 desktop:-mt-12 desktop:grid-cols-4 desktop:gap-6"
        >
          {cards.map((card, index) => {
            const Icon = card.icon;
            return (
              <motion.button
                key={card.id}
                type="button"
                onClick={() => handleCardClick(card.id)}
                initial={
                  prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 14 }
                }
                animate={
                  prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }
                }
                transition={
                  prefersReducedMotion
                    ? APP_CONFIG.motion.reducedFade
                    : {
                        ...APP_CONFIG.motion.screenSpring,
                        delay: index * 0.04,
                      }
                }
                whileTap={
                  prefersReducedMotion ? undefined : { scale: APP_CONFIG.motion.tapScale }
                }
                className="saathi-card press-tactile group flex min-h-[11.25rem] w-full min-w-0 flex-col justify-between p-5 text-left transition-shadow hover:shadow-[0_18px_38px_-8px_rgba(43,47,42,0.10)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3E4A3D] md:min-h-[13rem] md:p-6"
              >
                <span
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#E9F5DA] text-[#293322]"
                  aria-hidden="true"
                >
                  <Icon className="h-5 w-5" strokeWidth={1.5} />
                </span>

                <div className="mt-4 min-w-0 flex-1">
                  <h2 className="saathi-wrap-anywhere font-display text-[1rem] font-semibold leading-[1.28] tracking-[-0.015em] text-[#3E4A3D] sm:text-[1.125rem]">
                    {card.title}
                  </h2>
                  <p className="saathi-wrap-anywhere mt-1.5 text-[0.8125rem] leading-[1.45] text-[#5E5F5B] md:text-[0.875rem]">
                    {card.subtitle}
                  </p>
                </div>

                <div className="mt-3 flex items-center justify-between gap-2">
                  <span className="saathi-wrap-anywhere text-[0.75rem] font-medium text-[#5E7A5A]">
                    {card.hint}
                  </span>
                  <ArrowRight
                    className="h-4 w-4 shrink-0 text-[#9AA68E] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-[#3E4A3D]"
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                </div>
              </motion.button>
            );
          })}
        </section>

        {/* Mid Section: Mobile Blush Agreement Card + Desktop 2-Col (Recent Checks Left | Blush Agreement Card Right) */}
        <section className="mt-7 grid grid-cols-1 gap-6 desktop:mt-9 desktop:grid-cols-12 desktop:items-stretch">
          {/* Desktop Left Column (col-span-7): Recent Checks Card (real device history) */}
          <div className="saathi-card hidden flex-col justify-between p-7 desktop:col-span-7 desktop:flex">
            <div>
              <div className="flex items-center justify-between gap-4">
                <h2 className="saathi-label">{t.recentChecksTitle}</h2>
                <button
                  type="button"
                  onClick={() => handleCardClick('documents')}
                  className="text-[0.8125rem] font-medium text-[#5E5F5B] transition-colors hover:text-[#2B2F2A]"
                >
                  {t.nav.documents}
                </button>
              </div>

              {recentChecks.length > 0 ? (
                <div className="mt-4 divide-y divide-[#EAE7DC]">
                  {recentChecks.slice(0, 4).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() =>
                        handleCardClick(item.kind === 'project' ? 'project' : 'plot')
                      }
                      className="press-tactile flex w-full items-center justify-between gap-4 py-3.5 text-left transition-colors hover:bg-[#F4F3EE]/50 first:pt-1 last:pb-1"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="saathi-wrap-anywhere line-clamp-1 font-display text-[1rem] font-semibold text-[#2B2F2A]">
                          {item.title}
                        </p>
                        <p className="mt-0.5 text-[0.8125rem] text-[#7A7D76]">
                          {item.kind === 'project'
                            ? t.cards.project.title
                            : t.cards.plot.title}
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
              ) : (
                <div className="mt-5 space-y-4">
                  <p className="text-[0.9375rem] leading-[1.55] text-[#5E5F5B]">
                    {t.documents.emptyChecksBody}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {t.project.quickExamples.slice(0, 4).map((example) => (
                      <button
                        key={example}
                        type="button"
                        onClick={() => onQuickProjectSearch(example)}
                        className="press-tactile rounded-full bg-[#F4F3EE] px-4 py-2 text-[0.8125rem] font-medium text-[#3E4A3D] hover:bg-[#E9F5DA]"
                      >
                        {example}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Soft Blush Agreement Callout Card (Full width on Mobile/Tablet; Right col-span-5 on Desktop) */}
          <div className="desktop:col-span-5">
            {/* Mobile & Tablet compact Blush pill card (Stitch 1) */}
            <motion.button
              type="button"
              onClick={() => handleCardClick('agreement')}
              whileTap={
                prefersReducedMotion ? undefined : { scale: APP_CONFIG.motion.tapScale }
              }
              className="press-tactile flex min-h-[4.5rem] w-full items-center justify-between gap-4 rounded-[24px] bg-[#EFD3CE] px-6 py-4 text-left text-[#3D2C29] hover:brightness-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3E4A3D] desktop:hidden"
            >
              <div className="min-w-0">
                <p className="font-display text-[0.9375rem] font-semibold leading-[1.35]">
                  {t.cards.agreement.title}
                </p>
                <p className="mt-0.5 text-[0.8125rem] text-[#3D2C29]/85">
                  {t.cards.agreement.subtitle}
                </p>
              </div>
              <ChevronRight
                className="h-5 w-5 shrink-0 text-[#3D2C29]"
                strokeWidth={1.5}
                aria-hidden="true"
              />
            </motion.button>

            {/* Desktop rich Blush Agreement card (Stitch 1b) */}
            <div className="hidden h-full flex-col justify-between rounded-[24px] bg-[#EFD3CE] p-7 text-[#3D2C29] desktop:flex">
              <div>
                <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-[#3D2C29]/75">
                  {t.cards.agreement.hint}
                </p>
                <h2 className="mt-2 font-display text-[1.375rem] font-semibold leading-[1.25] tracking-[-0.015em] text-[#3D2C29]">
                  {t.cards.agreement.title}
                </h2>
                <p className="mt-2 text-[0.9375rem] leading-[1.55] text-[#3D2C29]/85">
                  {t.cards.agreement.subtitle}
                </p>

                <div className="mt-4 space-y-2.5">
                  <div className="rounded-2xl bg-white/75 px-4 py-3 text-[0.8125rem] font-medium text-[#3D2C29]">
                    {t.agreement.uploadTitle}
                  </div>
                  <div className="rounded-2xl bg-white/75 px-4 py-3 text-[0.8125rem] text-[#3D2C29]/90">
                    {t.agreement.uploadHint}
                  </div>
                </div>
              </div>

              <div className="mt-5">
                <motion.button
                  type="button"
                  onClick={() => handleCardClick('agreement')}
                  whileTap={
                    prefersReducedMotion ? undefined : { scale: APP_CONFIG.motion.tapScale }
                  }
                  className="press-tactile inline-flex min-h-[2.75rem] items-center gap-2 rounded-full bg-[#3E4A3D] px-5 text-[0.875rem] font-semibold text-white hover:bg-[#333E32]"
                >
                  <span>{t.cards.agreement.title}</span>
                  <ArrowRight className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                </motion.button>
              </div>
            </div>
          </div>
        </section>

        {/* Mobile/Tablet Additional Saved Checks */}
        {remainingChecks.length > 0 && (
          <section className="mt-7 desktop:hidden">
            <h2 className="saathi-label mb-3 px-1">{t.recentChecksTitle}</h2>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {remainingChecks.map((item) => (
                <motion.button
                  key={item.id}
                  type="button"
                  onClick={() =>
                    handleCardClick(item.kind === 'project' ? 'project' : 'plot')
                  }
                  whileTap={
                    prefersReducedMotion ? undefined : { scale: APP_CONFIG.motion.tapScale }
                  }
                  className="saathi-card-subtle press-tactile flex min-h-[4rem] items-center justify-between gap-3 px-5 py-3.5 text-left hover:shadow-[0_12px_28px_-8px_rgba(43,47,42,0.09)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3E4A3D]"
                >
                  <div className="min-w-0 flex-1">
                    <p className="saathi-wrap-anywhere line-clamp-2 font-display text-[0.9375rem] font-semibold leading-[1.3] text-[#2B2F2A]">
                      {item.title}
                    </p>
                    <p className="saathi-wrap-anywhere mt-0.5 text-[0.8125rem] text-[#7A7D76]">
                      {item.kind === 'project' ? t.cards.project.title : t.cards.plot.title}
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
                </motion.button>
              ))}
            </div>
          </section>
        )}

        {/* Desktop Editorial Section: "How Saathi Checks" (Stitch 1b) */}
        <section className="mt-10 hidden desktop:block">
          <h2 className="saathi-label mb-4 px-1">HOW SAATHI CHECKS</h2>
          <div className="grid grid-cols-3 gap-6">
            {[
              {
                num: '01',
                title: 'Search or upload',
                body: 'Enter a RERA ID, builder name, or drop your Builder Buyer Agreement PDF.',
              },
              {
                num: '02',
                title: 'We read official records',
                body: 'Saathi cross-checks state RERA filings, possession dates, and court orders.',
              },
              {
                num: '03',
                title: 'Get a clear Trust Report',
                body: 'See a plain-language score, flagged clauses, and next steps before you pay.',
              },
            ].map((step) => (
              <div key={step.num} className="saathi-card p-7">
                <p className="font-display text-[2.75rem] font-light leading-none tracking-[-0.03em] text-[#9AA68E]">
                  {step.num}
                </p>
                <h3 className="mt-4 font-display text-[1.125rem] font-semibold text-[#2B2F2A]">
                  {step.title}
                </h3>
                <p className="mt-2 text-[0.875rem] leading-[1.55] text-[#5E5F5B]">
                  {step.body}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Desktop Soft Strip: "Before You Pay" 4-Item Buyer Checklist (Stitch 1b) */}
        <section className="mt-8 hidden rounded-[24px] bg-[#EAE7DC] px-7 py-6 desktop:block">
          <p className="saathi-label">BEFORE YOU PAY</p>
          <div className="mt-4 grid grid-cols-4 gap-5">
            {t.guidanceSteps.slice(0, 4).map((step, idx) => (
              <div key={idx} className="flex items-center gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-[#3E4A3D] shadow-[0_2px_8px_rgba(43,47,42,0.06)]">
                  <CheckCircle2 className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                </span>
                <p className="text-[0.8125rem] font-medium leading-[1.4] text-[#2B2F2A]">
                  {step}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
