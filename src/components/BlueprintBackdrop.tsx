/**
 * Feature: Subtle Architectural Blueprint Line-Art Backdrop
 *
 * This purely visual decorative SVG renders faint architectural skyline and measurement
 * grid lines at 5% opacity behind hero headings, echoing the Stitch "Calm Architectural
 * Paper" aesthetic without ever competing with foreground typography or contrast.
 *
 * Use Cases:
 * 1. Home Screen Hero: Positioned gently behind the "RERA Saathi" greeting and tagline.
 */

interface BlueprintBackdropProps {
  /** Optional positioning overrides. */
  className?: string;
}

/**
 * Renders decorative 5%-opacity architectural skyline blueprint lines behind hero headings.
 *
 * @param props - Optional positioning classes.
 * @returns Non-interactive decorative SVG backdrop.
 */
export function BlueprintBackdrop({ className = '' }: BlueprintBackdropProps) {
  return (
    <svg
      viewBox="0 0 420 140"
      fill="none"
      aria-hidden="true"
      className={`pointer-events-none select-none text-[#3E4A3D] opacity-[0.06] ${className}`}
    >
      {/* Subtle architectural datum grid lines */}
      <line x1="0" y1="128" x2="420" y2="128" stroke="currentColor" strokeWidth="1" />
      <line x1="0" y1="96" x2="420" y2="96" stroke="currentColor" strokeWidth="0.75" strokeDasharray="4 6" />
      <line x1="0" y1="64" x2="420" y2="64" stroke="currentColor" strokeWidth="0.75" strokeDasharray="4 6" />
      <line x1="60" y1="10" x2="60" y2="128" stroke="currentColor" strokeWidth="0.75" strokeDasharray="3 5" />
      <line x1="180" y1="10" x2="180" y2="128" stroke="currentColor" strokeWidth="0.75" strokeDasharray="3 5" />
      <line x1="300" y1="10" x2="300" y2="128" stroke="currentColor" strokeWidth="0.75" strokeDasharray="3 5" />

      {/* Minimalist residential towers silhouette */}
      <rect x="78" y="48" width="52" height="80" stroke="currentColor" strokeWidth="1.25" />
      <line x1="78" y1="68" x2="130" y2="68" stroke="currentColor" strokeWidth="0.9" />
      <line x1="78" y1="88" x2="130" y2="88" stroke="currentColor" strokeWidth="0.9" />
      <line x1="78" y1="108" x2="130" y2="108" stroke="currentColor" strokeWidth="0.9" />

      <rect x="148" y="22" width="66" height="106" stroke="currentColor" strokeWidth="1.25" />
      <rect x="164" y="12" width="34" height="10" stroke="currentColor" strokeWidth="1.1" />
      <line x1="148" y1="46" x2="214" y2="46" stroke="currentColor" strokeWidth="0.9" />
      <line x1="148" y1="70" x2="214" y2="70" stroke="currentColor" strokeWidth="0.9" />
      <line x1="148" y1="94" x2="214" y2="94" stroke="currentColor" strokeWidth="0.9" />
      <line x1="181" y1="22" x2="181" y2="128" stroke="currentColor" strokeWidth="0.9" />

      <rect x="232" y="58" width="54" height="70" stroke="currentColor" strokeWidth="1.25" />
      <line x1="232" y1="80" x2="286" y2="80" stroke="currentColor" strokeWidth="0.9" />
      <line x1="232" y1="104" x2="286" y2="104" stroke="currentColor" strokeWidth="0.9" />

      <rect x="304" y="36" width="58" height="92" stroke="currentColor" strokeWidth="1.25" />
      <line x1="304" y1="60" x2="362" y2="60" stroke="currentColor" strokeWidth="0.9" />
      <line x1="304" y1="84" x2="362" y2="84" stroke="currentColor" strokeWidth="0.9" />
      <line x1="304" y1="108" x2="362" y2="108" stroke="currentColor" strokeWidth="0.9" />
    </svg>
  );
}
