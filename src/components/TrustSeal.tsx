/**
 * Feature: Signature Architectural Trust Seal Visual Component
 *
 * This component renders RERA Saathi's round Trust Seal:
 * - Outer dotted ring of fine architectural tick marks in Sage (#9AA68E)
 * - Inner delicate ring surrounding a centered Manrope SemiBold numeric score (0–98 from
 *   the deterministic TypeScript Trust Score engine, or "—" when confidence is Low and
 *   no numeric score may be displayed)
 * - Status pill directly underneath (`Safe` / `Check` / `Risky` / `Not enough verified data`)
 *   and an optional quiet confidence caption (`High confidence` / `Medium confidence` / `Low confidence`).
 *
 * Use Cases:
 * 1. Project Trust Report Hero: Large 168px centered Trust Seal with real 0–98 score or "—".
 * 2. Home "Last Checked" Card & Documents List: Compact 64px or 36px Trust Seal badge.
 * 3. Plot / Agreement Risk Reports: Preserves clean visual presentation when numericScore is omitted.
 */

import { APP_CONFIG } from '../config/appConfig';
import type { RiskScore, TrustScoreConfidence } from '../types/rera';

interface TrustSealProps {
  /** Tri-state semantic color score ('green' | 'amber' | 'red'). */
  score: RiskScore;
  /** Short status label shown in the pill below the seal (e.g. Safe, Check, Risky, or Not enough verified data). */
  statusLabel: string;
  /** Deterministic numeric Trust Score (0–98) or null when Low confidence suppresses the number. */
  numericScore?: number | null;
  /** Optional confidence tier from the deterministic Trust Score engine. */
  confidence?: TrustScoreConfidence;
  /** Optional quiet confidence text shown below the pill (e.g. "High confidence"). */
  confidenceLabel?: string;
  /** Visual scale variant: large for reports, md for Home hero card, sm for list rows. */
  size?: 'lg' | 'md' | 'sm';
  /** Whether to render the tinted status pill below the seal. */
  showPill?: boolean;
}

/**
 * Resolves the canonical RiskScore color band from an explicit numeric score using
 * APP_CONFIG.trustScore cutoffs (>=85 green/Safe, 60-84 amber/Check, <60 red/Risky).
 *
 * @param score - Fallback tri-state semantic color score.
 * @param numericScore - Optional deterministic numeric Trust Score (0-98).
 * @returns Effective RiskScore matching Fix 6 score bands.
 */
function resolveEffectiveBand(
  score: RiskScore,
  numericScore?: number | null
): RiskScore {
  if (typeof numericScore === 'number' && Number.isFinite(numericScore)) {
    if (numericScore >= APP_CONFIG.trustScore.safeMinScore) return 'green';
    if (numericScore >= APP_CONFIG.trustScore.checkMinScore) return 'amber';
    return 'red';
  }
  return score;
}

/**
 * Maps a RiskScore (plus optional Low-confidence neutral state) to Stitch Trust Seal colors.
 *
 * @param score - Semantic green, amber, or red RiskScore.
 * @param isLowConfidence - True when confidence is Low and numeric score is suppressed.
 * @returns Visual palette classes and band-aligned fallback display number.
 */
export function getTrustSealVisuals(
  score: RiskScore,
  isLowConfidence = false
): {
  fallbackNumber: number;
  accentHex: string;
  pillBg: string;
  pillText: string;
  dotColor: string;
  miniRingBg: string;
  miniRingBorder: string;
} {
  if (isLowConfidence) {
    return {
      fallbackNumber: 0,
      accentHex: '#9AA68E',
      pillBg: 'bg-[#EAE7DC]',
      pillText: 'text-[#424640]',
      dotColor: 'bg-[#7A7D76]',
      miniRingBg: 'bg-[#EAE7DC]',
      miniRingBorder: 'border-[#9AA68E]/60',
    };
  }
  if (score === 'green') {
    return {
      fallbackNumber: 88,
      accentHex: '#5E7A5A',
      pillBg: 'bg-[#E6EFE4]',
      pillText: 'text-[#1D361C]',
      dotColor: 'bg-[#5E7A5A]',
      miniRingBg: 'bg-[#E9F5DA]',
      miniRingBorder: 'border-[#9AA68E]/60',
    };
  }
  if (score === 'red') {
    return {
      fallbackNumber: 38,
      accentHex: '#B5655F',
      pillBg: 'bg-[#F9E9E7]',
      pillText: 'text-[#581C1A]',
      dotColor: 'bg-[#B5655F]',
      miniRingBg: 'bg-[#F9E9E7]',
      miniRingBorder: 'border-[#B5655F]/45',
    };
  }
  return {
    fallbackNumber: 72,
    accentHex: '#C9A15B',
    pillBg: 'bg-[#FAF1E1]',
    pillText: 'text-[#422C00]',
    dotColor: 'bg-[#C9A15B]',
    miniRingBg: 'bg-[#FAF1E1]',
    miniRingBorder: 'border-[#C9A15B]/50',
  };
}

/**
 * Renders the circular Sage tick-mark Trust Seal with deterministic score readout (or "—" on
 * Low confidence), small "/100", and band-matched status pill below.
 *
 * @param props - RiskScore, localized status text, optional numericScore/confidence, and size.
 * @returns Trust Seal visual widget.
 */
export function TrustSeal({
  score,
  statusLabel,
  numericScore,
  confidence,
  confidenceLabel,
  size = 'lg',
  showPill = true,
}: TrustSealProps) {
  const isSuppressed = confidence === 'low' || numericScore === null;
  const effectiveBand = resolveEffectiveBand(score, numericScore);
  const visuals = getTrustSealVisuals(effectiveBand, isSuppressed);
  const resolvedNumber = isSuppressed
    ? null
    : typeof numericScore === 'number'
      ? numericScore
      : visuals.fallbackNumber;

  if (size === 'sm') {
    return (
      <div className="inline-flex shrink-0 items-center gap-2">
        <span
          aria-hidden="true"
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border ${visuals.miniRingBg} ${visuals.miniRingBorder} font-display text-[0.8125rem] font-semibold tabular-nums text-[#3E4A3D]`}
        >
          {resolvedNumber !== null ? resolvedNumber : '—'}
        </span>
        {showPill && (
          <span
            className={`inline-flex max-w-[8.5rem] items-center gap-1.5 rounded-full px-2.5 py-1 text-[0.6875rem] font-semibold uppercase tracking-[0.06em] ${visuals.pillBg} ${visuals.pillText}`}
          >
            <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${visuals.dotColor}`} aria-hidden="true" />
            <span className="truncate">{statusLabel}</span>
          </span>
        )}
      </div>
    );
  }

  const isLarge = size === 'lg';
  const sealBox = isLarge ? 'h-[10.5rem] w-[10.5rem]' : 'h-[5.25rem] w-[5.25rem]';
  const scoreFont = isLarge ? 'text-[2.75rem]' : 'text-[1.25rem]';

  return (
    <div className="inline-flex shrink-0 flex-col items-center">
      <div
        className={`relative flex items-center justify-center rounded-full bg-white ${sealBox}`}
        aria-label={
          resolvedNumber !== null
            ? `${resolvedNumber} out of 100 — ${statusLabel}`
            : statusLabel
        }
      >
        {/* Architectural Sage fine dotted tick-mark ring */}
        <svg
          viewBox="0 0 180 180"
          className="pointer-events-none absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
          <circle
            cx="90"
            cy="90"
            r="84"
            fill="none"
            stroke="#9AA68E"
            strokeWidth={isLarge ? '2' : '3'}
            strokeDasharray={isLarge ? '2 6.2' : '3 6.5'}
            strokeLinecap="round"
            opacity="0.85"
          />
          <circle
            cx="90"
            cy="90"
            r="72"
            fill="none"
            stroke="#DDDAD0"
            strokeWidth={isLarge ? '1.25' : '2'}
          />
          {resolvedNumber !== null && (
            <circle
              cx="90"
              cy="90"
              r="72"
              fill="none"
              stroke={visuals.accentHex}
              strokeWidth={isLarge ? '2.5' : '3.5'}
              strokeDasharray={`${Math.round((resolvedNumber / 100) * 452)} 452`}
              strokeLinecap="round"
              transform="rotate(-90 90 90)"
              opacity="0.78"
            />
          )}
        </svg>

        <div className="relative z-10 flex items-baseline justify-center">
          <span
            className={`font-display font-semibold leading-none tracking-[-0.04em] tabular-nums text-[#3E4A3D] ${scoreFont}`}
          >
            {resolvedNumber !== null ? resolvedNumber : '—'}
          </span>
          {resolvedNumber !== null && (
            <span
              className={`ml-0.5 font-display font-medium tabular-nums text-[#7A7D76] ${
                isLarge ? 'text-[0.875rem]' : 'text-[0.625rem]'
              }`}
            >
              /100
            </span>
          )}
        </div>
      </div>

      {showPill && (
        <span
          className={`mt-2.5 inline-flex max-w-full items-center gap-1.5 rounded-full px-3.5 py-1 text-center text-[0.75rem] font-semibold uppercase tracking-[0.06em] ${visuals.pillBg} ${visuals.pillText}`}
        >
          <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${visuals.dotColor}`} aria-hidden="true" />
          <span className="saathi-wrap-anywhere">{statusLabel}</span>
        </span>
      )}

      {isLarge && confidenceLabel && (
        <span className="mt-1.5 text-[0.75rem] font-medium text-[#7A7D76]">
          {confidenceLabel}
        </span>
      )}
    </div>
  );
}
