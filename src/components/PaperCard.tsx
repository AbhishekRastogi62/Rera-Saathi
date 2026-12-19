/**
 * Feature: Signature Paper Card Component with 3px Semantic Top Strip
 *
 * This purely visual card wrapper implements the Stitch "Paper Card" pattern: a calm
 * pure-white surface (#FFFFFF) with 24px corners, generous 24px internal padding, soft
 * ambient elevation, zero hard borders, and a crisp 3px top accent strip colored by
 * semantic status (Safe #5E7A5A, Check #C9A15B, Risky #B5655F, or Neutral Sage #9AA68E).
 *
 * Use Cases:
 * 1. Read my Agreement: Each flagged risky clause rendered as a scannable Paper Card.
 * 2. Trust Report & Plot Risk Report: Structured findings, complaints, red flags, and questions.
 * 3. Documents History: Saved local project/plot checks presented with status strip.
 */

import type { ReactNode } from 'react';

export type PaperCardTone = 'safe' | 'check' | 'risky' | 'sage' | 'none';

interface PaperCardProps {
  /** Top 3px semantic accent strip tone. */
  tone?: PaperCardTone;
  /** Optional extra layout classes. */
  className?: string;
  /** Card body content. */
  children: ReactNode;
}

const STRIP_COLORS: Record<PaperCardTone, string> = {
  safe: 'bg-[#5E7A5A]',
  check: 'bg-[#C9A15B]',
  risky: 'bg-[#B5655F]',
  sage: 'bg-[#9AA68E]',
  none: 'bg-transparent',
};

/**
 * Renders a white rounded-[24px] Stitch Paper Card with an optional 3px semantic top strip.
 *
 * @param props - Semantic strip tone, optional classes, and child content.
 * @returns Styled Paper Card container.
 */
export function PaperCard({ tone = 'none', className = '', children }: PaperCardProps) {
  return (
    <div
      className={`saathi-card relative overflow-hidden bg-white ${className}`}
    >
      {tone !== 'none' && (
        <div
          aria-hidden="true"
          className={`h-[3px] w-full ${STRIP_COLORS[tone]}`}
        />
      )}
      <div className="p-6">{children}</div>
    </div>
  );
}
