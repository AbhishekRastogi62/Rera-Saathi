/**
 * Feature: Multi-City Project Disambiguation Tappable Cards (Stitch Restyle)
 *
 * When a user searches for a project name that exists in more than one Indian city,
 * this component presents calm white Stitch cards showing each match's project name,
 * builder name, city, state, and resolved state RERA authority so the buyer can pick
 * the exact property before generating the Trust Report.
 *
 * Use Cases:
 * 1. Multi-City Collision Resolution: Prevents pulling the wrong state's RERA record.
 * 2. Instant Tactile Feedback: Every card is an accessible native <button> with 0.97 scale.
 */

import { motion, useReducedMotion } from 'motion/react';
import { Building2, ChevronRight, MapPin, ShieldCheck } from 'lucide-react';
import { APP_CONFIG } from '../config/appConfig';
import type { TranslationBundle } from '../i18n/translations';
import type { ProjectDisambiguationCandidate } from '../types/rera';
import { logFunctionCall } from '../utils/logger';

interface ProjectDisambiguationListProps {
  query: string;
  candidates: ProjectDisambiguationCandidate[];
  t: TranslationBundle;
  onSelectCandidate: (candidate: ProjectDisambiguationCandidate) => void;
}

/**
 * Renders Stitch-styled tappable project cards so a buyer can pick the intended Indian city and builder.
 *
 * @param props - Original query, candidate list, localized strings, and selection callback.
 * @returns Animated disambiguation card list section.
 */
export function ProjectDisambiguationList({
  query,
  candidates,
  t,
  onSelectCandidate,
}: ProjectDisambiguationListProps) {
  const prefersReducedMotion = useReducedMotion();

  /**
   * Logs and forwards the tapped candidate card to trigger its state-specific RERA check.
   */
  const handlePick = (candidate: ProjectDisambiguationCandidate) => {
    logFunctionCall('ProjectDisambiguationList.handlePick', {
      projectName: candidate.projectName,
      city: candidate.city,
      state: candidate.state,
      reraAuthorityName: candidate.reraAuthorityName,
    });
    onSelectCandidate(candidate);
  };

  return (
    <motion.section
      key={`disambiguate-${query}`}
      aria-labelledby="disambiguate-heading"
      initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
      animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
      exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
      transition={
        prefersReducedMotion
          ? APP_CONFIG.motion.reducedFade
          : APP_CONFIG.motion.screenSpring
      }
      className="mt-8"
    >
      <div className="px-1">
        <p className="saathi-label">{t.project.foundInLabel}</p>
        <h2
          id="disambiguate-heading"
          className="mt-1 font-display text-[1.375rem] font-semibold leading-[1.2] tracking-[-0.015em] text-[#2B2F2A]"
        >
          {t.project.disambiguateTitle}
        </h2>
        <p className="mt-1.5 text-[0.9375rem] leading-[1.5] text-[#5E5F5B]">
          {t.project.disambiguateSubtitle}
        </p>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
        {candidates.map((candidate) => (
          <motion.button
            key={candidate.id}
            type="button"
            onClick={() => handlePick(candidate)}
            whileTap={
              prefersReducedMotion ? undefined : { scale: APP_CONFIG.motion.tapScale }
            }
            className="saathi-card press-tactile group flex w-full items-center justify-between gap-4 p-6 text-left transition-shadow hover:shadow-[0_16px_36px_-8px_rgba(43,47,42,0.1)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3E4A3D]"
          >
            <div className="min-w-0 flex-1 space-y-2">
              <p className="saathi-wrap-anywhere font-display text-[1.125rem] font-semibold leading-[1.25] text-[#2B2F2A] group-hover:text-[#3E4A3D]">
                {candidate.projectName}
              </p>

              <p className="flex items-start gap-2 text-[0.875rem] text-[#5E5F5B]">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#5E7A5A]" strokeWidth={1.5} aria-hidden="true" />
                <span className="saathi-wrap-anywhere min-w-0">
                  {candidate.city}, {candidate.state}
                </span>
              </p>

              <p className="flex items-start gap-2 text-[0.875rem] text-[#7A7D76]">
                <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-[#9AA68E]" strokeWidth={1.5} aria-hidden="true" />
                <span className="saathi-wrap-anywhere min-w-0">{candidate.builderName}</span>
              </p>

              <span className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-[#E9F5DA] px-3 py-1 text-[0.75rem] font-semibold text-[#293322]">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                <span className="saathi-wrap-anywhere">{candidate.reraAuthorityName}</span>
              </span>
            </div>

            <ChevronRight
              className="h-5 w-5 shrink-0 text-[#9AA68E] transition-transform group-hover:translate-x-0.5 group-hover:text-[#3E4A3D]"
              strokeWidth={1.5}
              aria-hidden="true"
            />
          </motion.button>
        ))}
      </div>
    </motion.section>
  );
}
