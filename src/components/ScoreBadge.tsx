/**
 * Feature: Stitch Trust Seal & Accessible Risk Banner
 *
 * This reusable visual header renders the signature Stitch Trust Seal paired with
 * accessible plain-language status labels for Project Trust Reports, Agreement
 * Analyses, and Plot Risk Reports. When a deterministic ComputedTrustScore is passed
 * (Check a Project), it displays the exact numeric score (0–98), Safe/Check/Risky label,
 * and confidence level — or "—" with "Not enough verified data" when confidence is Low.
 *
 * Use Cases:
 * 1. Project Trust Report Header: Centered architectural Trust Seal with real score & confidence.
 * 2. Agreement Overall Risk Summary: Highlights safe, check, or risky contract status.
 * 3. Plot Risk Report Header: Highlights unauthorised colony or clean sector status.
 */

import { motion, useReducedMotion } from 'motion/react';
import { APP_CONFIG } from '../config/appConfig';
import type { TranslationBundle } from '../i18n/translations';
import type { ComputedTrustScore, RiskScore } from '../types/rera';
import { TrustSeal } from './TrustSeal';

interface ScoreBadgeProps {
  score: RiskScore;
  headline: string;
  title?: string;
  subtitle?: string;
  eyebrow?: string;
  trustScore?: ComputedTrustScore;
  t: TranslationBundle;
}

const HEADLINE_COLORS: Record<RiskScore, string> = {
  green: 'text-[#5E7A5A]',
  amber: 'text-[#9A742B]',
  red: 'text-[#B5655F]',
};

/**
 * Resolves the exact localized status pill label from a deterministic ComputedTrustScore.
 */
function resolveTrustStatusLabel(
  trustScore: ComputedTrustScore | undefined,
  score: RiskScore,
  t: TranslationBundle
): string {
  if (!trustScore) {
    return t.scores[score].short;
  }
  if (trustScore.confidence === 'low' || trustScore.numericScore === null) {
    return t.project.notEnoughVerifiedData;
  }
  if (trustScore.numericScore >= APP_CONFIG.trustScore.safeMinScore) {
    return t.project.safeLabel;
  }
  if (trustScore.numericScore >= APP_CONFIG.trustScore.checkMinScore) {
    return t.project.checkLabel;
  }
  return t.project.riskyLabel;
}

/**
 * Resolves the localized confidence caption for the Trust Seal.
 */
function resolveConfidenceLabel(
  trustScore: ComputedTrustScore | undefined,
  t: TranslationBundle
): string | undefined {
  if (!trustScore) return undefined;
  if (trustScore.confidence === 'high') return t.project.confidenceHigh;
  if (trustScore.confidence === 'medium') return t.project.confidenceMedium;
  return t.project.confidenceLow;
}

/**
 * Displays the Stitch Trust Seal alongside the subject title, subtitle, and plain-language headline.
 *
 * @param props - Risk score, optional subject title, concise headline, optional trustScore, and translations.
 * @returns Animated score presentation section.
 */
export function ScoreBadge({
  score,
  headline,
  title,
  subtitle,
  eyebrow,
  trustScore,
  t,
}: ScoreBadgeProps) {
  const prefersReducedMotion = useReducedMotion();
  const statusLabel = resolveTrustStatusLabel(trustScore, score, t);
  const confidenceLabel = resolveConfidenceLabel(trustScore, t);

  return (
    <motion.div
      initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.98 }}
      animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
      transition={
        prefersReducedMotion
          ? APP_CONFIG.motion.reducedFade
          : APP_CONFIG.motion.screenSpring
      }
      className="flex min-w-0 flex-col items-center text-center"
    >
      {(eyebrow || title || subtitle) && (
        <div className="w-full min-w-0 text-left">
          {eyebrow && (
            <p className="saathi-label saathi-wrap-anywhere font-mono tracking-[0.1em] text-[#7A7D76]">
              {eyebrow}
            </p>
          )}
          {title && (
            <h2 className="saathi-wrap-anywhere mt-1 font-display text-[1.625rem] font-bold leading-[1.18] tracking-[-0.02em] text-[#2B2F2A] sm:text-[2rem]">
              {title}
            </h2>
          )}
          {subtitle && (
            <p className="saathi-wrap-anywhere mt-1.5 text-[0.9375rem] leading-[1.45] text-[#5E5F5B]">
              {subtitle}
            </p>
          )}
        </div>
      )}

      <div className="my-6">
        <TrustSeal
          score={score}
          statusLabel={statusLabel}
          numericScore={trustScore ? trustScore.numericScore : undefined}
          confidence={trustScore?.confidence}
          confidenceLabel={confidenceLabel}
          size="lg"
        />
      </div>

      <p
        className={`saathi-wrap-anywhere max-w-md text-[0.9375rem] font-semibold leading-[1.45] ${HEADLINE_COLORS[score]}`}
      >
        {headline}
      </p>
    </motion.div>
  );
}
