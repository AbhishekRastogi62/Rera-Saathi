/**
 * Feature: "Why This Score" Deterministic Trust Score Breakdown Card
 *
 * Renders the transparent, evidence-backed 5-factor breakdown inside the Project Trust
 * Report so Indian home buyers and NRIs can inspect every single point awarded by the
 * pure TypeScript scoring engine:
 * - Legal status (25 pts)
 * - Completion (25 pts)
 * - Complaints (20 pts)
 * - Builder record (15 pts)
 * - Compliance (15 pts)
 *
 * Each factor displays its exact points (`earned / max` or "Not available" when omitted),
 * factual detail, and a clickable source link explicitly tagged "Official" (RERA/gov/NCLT/
 * official developer) or "Third-party". When confidence is Low, lists every missing or
 * unverified official fact right below the heading.
 *
 * Use Cases:
 * 1. Full Transparency: Show exactly why a ready OC project scored 90+ or why a delayed
 *    project dropped into Check/Risky.
 * 2. Low-Confidence Honesty: Tell buyers clearly what official records were missing instead
 *    of showing an unreliable number.
 */

import { AlertCircle, CheckCircle2, ExternalLink, ShieldCheck } from 'lucide-react';
import type { TranslationBundle } from '../i18n/translations';
import type { ComputedTrustScore, TrustScoreConfidence } from '../types/rera';
import { PaperCard, type PaperCardTone } from './PaperCard';

interface TrustScoreBreakdownCardProps {
  trustScore: ComputedTrustScore;
  t: TranslationBundle;
}

/**
 * Returns Stitch pill classes and localized label for the Trust Score confidence tier.
 */
function getConfidenceBadge(
  confidence: TrustScoreConfidence,
  t: TranslationBundle
): { label: string; badgeClass: string } {
  if (confidence === 'high') {
    return {
      label: t.project.confidenceHigh,
      badgeClass: 'bg-[#E6EFE4] text-[#1D361C]',
    };
  }
  if (confidence === 'medium') {
    return {
      label: t.project.confidenceMedium,
      badgeClass: 'bg-[#FAF1E1] text-[#422C00]',
    };
  }
  return {
    label: t.project.confidenceLow,
    badgeClass: 'bg-[#F9E9E7] text-[#581C1A]',
  };
}

/**
 * Maps a deterministic ComputedTrustScore to the matching Stitch PaperCard top strip tone.
 */
function getCardTone(trustScore: ComputedTrustScore): PaperCardTone {
  if (trustScore.confidence === 'low') return 'check';
  if (trustScore.riskScore === 'green') return 'safe';
  if (trustScore.riskScore === 'red') return 'risky';
  return 'check';
}

/**
 * Renders the "Why this score" 5-factor breakdown card with points, confidence badge,
 * missing-facts list (for Low confidence), and Official / Third-party source badges.
 *
 * @param props - Deterministic ComputedTrustScore and active TranslationBundle.
 * @returns Styled Stitch PaperCard displaying full scoring transparency.
 */
export function TrustScoreBreakdownCard({ trustScore, t }: TrustScoreBreakdownCardProps) {
  const confidenceBadge = getConfidenceBadge(trustScore.confidence, t);

  return (
    <PaperCard tone={getCardTone(trustScore)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[#3E4A3D]">
          <ShieldCheck className="h-5 w-5 shrink-0" strokeWidth={1.6} aria-hidden="true" />
          <h3 className="font-display text-[1.125rem] font-semibold text-[#2B2F2A]">
            {t.project.whyThisScoreTitle}
          </h3>
        </div>
        <span
          className={`inline-flex items-center rounded-full px-3 py-1 text-[0.75rem] font-semibold ${confidenceBadge.badgeClass}`}
        >
          {confidenceBadge.label} · {trustScore.officialFactorCount}/5
        </span>
      </div>

      {/* Low-Confidence Missing Facts Notice */}
      {trustScore.confidence === 'low' && trustScore.missingFactors.length > 0 && (
        <div
          role="note"
          className="mt-4 rounded-[18px] bg-[#FAF1E1] p-4 text-[#422C00]"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#9A742B]" strokeWidth={1.6} aria-hidden="true" />
            <div>
              <p className="font-display text-[0.875rem] font-semibold">
                {t.project.notEnoughVerifiedData}
              </p>
              <p className="mt-1 text-[0.8125rem] text-[#422C00]/85">
                {t.project.missingFactsHeading}:
              </p>
              <ul className="mt-2 space-y-1 text-[0.8125rem] leading-[1.45]">
                {trustScore.missingFactors.map((missing, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#C9A15B]" aria-hidden="true" />
                    <span>{missing}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* 5-Factor Scoring Breakdown Rows */}
      <ul className="mt-5 space-y-3">
        {trustScore.factors.map((factor) => {
          const isIncluded = factor.included && factor.earnedPoints !== null;
          const pointsRatio = isIncluded ? (factor.earnedPoints ?? 0) / factor.maxPoints : 0;
          const pointsClass = !isIncluded
            ? 'bg-[#EAE7DC] text-[#5E5F5B]'
            : pointsRatio >= 0.8
              ? 'bg-[#E6EFE4] text-[#1D361C]'
              : pointsRatio >= 0.45
                ? 'bg-[#FAF1E1] text-[#422C00]'
                : 'bg-[#F9E9E7] text-[#581C1A]';

          return (
            <li
              key={factor.id}
              className="rounded-[18px] bg-[#F4F3EE]/85 p-4"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="font-display text-[0.9375rem] font-semibold text-[#2B2F2A]">
                  {factor.label}
                </span>
                <span
                  className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 font-display text-[0.75rem] font-semibold tabular-nums ${pointsClass}`}
                >
                  {isIncluded
                    ? `${factor.earnedPoints} / ${factor.maxPoints}`
                    : t.project.notAvailablePoints}
                </span>
              </div>

              <p className="saathi-wrap-anywhere mt-1.5 text-[0.875rem] leading-[1.5] text-[#5E5F5B]">
                {factor.detail}
              </p>

              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                {factor.sourceUrl ? (
                  <>
                    <span
                      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-[0.6875rem] font-semibold ${
                        factor.isOfficial
                          ? 'bg-[#E9F5DA] text-[#293322]'
                          : 'bg-[#EAE7DC] text-[#5E5F5B]'
                      }`}
                    >
                      {factor.isOfficial && (
                        <CheckCircle2 className="h-3 w-3 shrink-0 text-[#5E7A5A]" strokeWidth={2} aria-hidden="true" />
                      )}
                      <span>
                        {factor.isOfficial ? t.project.officialBadge : t.project.thirdPartyBadge}
                      </span>
                    </span>
                    <a
                      href={factor.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="saathi-wrap-anywhere inline-flex min-w-0 max-w-full items-center gap-1 text-[0.8125rem] font-medium text-[#3E4A3D] underline decoration-[#9AA68E] underline-offset-4 hover:text-[#293322]"
                    >
                      <span className="saathi-wrap-anywhere">
                        {factor.sourceTitle || factor.sourceUrl}
                      </span>
                      <ExternalLink className="h-3 w-3 shrink-0" strokeWidth={1.6} aria-hidden="true" />
                    </a>
                  </>
                ) : (
                  <span className="text-[0.75rem] text-[#7A7D76]">{t.project.noSourceFound}</span>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </PaperCard>
  );
}
