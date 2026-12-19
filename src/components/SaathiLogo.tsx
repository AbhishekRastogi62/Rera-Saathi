/**
 * Feature: Signature "Saathi." Typographic Brand Lockup
 *
 * This purely visual component renders the RERA Saathi wordmark following the Stitch
 * design system: a tiny uppercase muted eyebrow ("RERA · ALL-INDIA") stacked cleanly
 * above "Saathi" in Manrope SemiBold Deep Olive (#3E4A3D) with the full stop rendered
 * in Sage (#9AA68E).
 *
 * Use Cases:
 * 1. Top Navigation Bar: Compact lockup on phones, tablets, and desktop sub-screens.
 * 2. Desktop Left Sidebar: Anchor brand lockup at the top of the slim sidebar (>=1200px).
 */

interface SaathiLogoProps {
  /** Optional size variant for compact header vs roomy desktop sidebar. */
  size?: 'sm' | 'md';
  /** Optional click handler to return Home when rendered as a button wrapper. */
  onClick?: () => void;
  /** Accessible label when clickable. */
  ariaLabel?: string;
}

/**
 * Renders the text-only "Saathi." signature brand mark with "RERA · ALL-INDIA" eyebrow.
 *
 * @param props - Size variant and optional home-navigation click handler.
 * @returns Styled typographic logo element.
 */
export function SaathiLogo({ size = 'sm', onClick, ariaLabel }: SaathiLogoProps) {
  const wordmarkClass =
    size === 'md'
      ? 'whitespace-nowrap font-display text-[1.625rem] font-semibold leading-none tracking-[-0.03em] text-[#3E4A3D]'
      : 'whitespace-nowrap font-display text-[1.375rem] font-semibold leading-none tracking-[-0.03em] text-[#3E4A3D]';

  const content = (
    <span className="inline-flex shrink-0 flex-col items-start text-left select-none">
      <span className="whitespace-nowrap text-[10px] font-medium uppercase leading-none tracking-[0.12em] text-[#7A7D76]">
        RERA · ALL-INDIA
      </span>
      <span className={`mt-1 ${wordmarkClass}`}>
        Saathi<span className="text-[#9AA68E]">.</span>
      </span>
    </span>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={ariaLabel || 'RERA Saathi Home'}
        className="press-tactile inline-flex h-10 shrink-0 items-center rounded-xl px-0 py-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3E4A3D]"
      >
        {content}
      </button>
    );
  }

  return content;
}
