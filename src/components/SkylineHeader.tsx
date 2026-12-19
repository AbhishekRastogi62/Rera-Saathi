/**
 * Feature: Full-Bleed Architectural Skyline Header (Stitch Mobile & Desktop Hero/Banner)
 *
 * This reusable visual shell renders the golden-hour modern Indian residential skyline
 * (`/hero-skyline.jpg`) seamlessly across the top of every screen in RERA Saathi:
 * - `variant="home"`: Tall architectural hero (~422px on phone, ~600px on PC >=1200px)
 *   showing the warm golden skyline behind the greeting, tagline, and Desktop quick search.
 * - `variant="page"`: Soft atmospheric banner (~248px on phone, ~320px on PC >=1200px)
 *   with a gentler light scrim so page headings, RERA IDs, and project metadata remain
 *   razor-crisp while melting into the `#F4F3EE` warm-paper background with zero hard edge.
 *
 * Use Cases:
 * 1. Home Hero Backdrop: Establishes instant calm real-estate editorial presence.
 * 2. Consistent Sub-Screen Continuity: Every feature screen shares the same skyline horizon
 *    with top content cards overlapping its softened bottom edge by ~40px (`-mt-10`).
 */

import type { ReactNode } from 'react';
import { APP_CONFIG } from '../config/appConfig';

interface SkylineHeaderProps {
  /** Visual height & scrim intensity: tall hero for Home, lighter banner for other screens. */
  variant?: 'home' | 'page';
  /** Screen title, eyebrow, subtitle, or hero grid rendered over the calm upper sky. */
  children: ReactNode;
}

/**
 * Renders the full-width skyline header with desaturated golden-hour photography,
 * readable light scrim, and seamless gradient fade into `#F4F3EE`.
 *
 * @param props - Header variant ('home' | 'page') and foreground content slot.
 * @returns Full-bleed skyline header section.
 */
export function SkylineHeader({ variant = 'page', children }: SkylineHeaderProps) {
  const isHome = variant === 'home';

  return (
    <section
      className={`relative w-full overflow-hidden bg-[#F4F3EE] ${
        isHome
          ? 'min-h-[422px] desktop:min-h-[600px]'
          : 'min-h-[260px] desktop:min-h-[328px]'
      }`}
    >
      {/* Photorealistic Indian Residential Skyline — object-cover object-bottom keeps towers visible */}
      <img
        src={APP_CONFIG.assets.heroSkylinePath}
        alt=""
        aria-hidden="true"
        loading={isHome ? 'eager' : 'lazy'}
        decoding="async"
        className={`saathi-skyline-img pointer-events-none absolute inset-0 h-full w-full object-cover object-bottom select-none ${
          isHome ? 'opacity-65 desktop:opacity-60' : 'opacity-85 desktop:opacity-75'
        }`}
      />

      {/* Lighter fade gradient from rgba(244,243,238,0.15) at top to solid #F4F3EE at bottom */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 ${
          isHome
            ? 'bg-[linear-gradient(to_bottom,rgba(244,243,238,0.88)_0%,rgba(244,243,238,0.45)_46%,rgba(244,243,238,0.86)_82%,#F4F3EE_100%)]'
            : 'bg-[linear-gradient(to_bottom,rgba(244,243,238,0.15)_0%,rgba(244,243,238,0.32)_48%,rgba(244,243,238,0.82)_80%,#F4F3EE_100%)]'
        }`}
      />

      {/* Gentle left-side ivory wash on desktop so hero headline & subtitle always read crisply */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 hidden desktop:block ${
          isHome
            ? 'bg-gradient-to-r from-[#F4F3EE]/82 via-[#F4F3EE]/38 to-transparent'
            : 'bg-gradient-to-r from-[#F4F3EE]/65 via-[#F4F3EE]/25 to-transparent'
        }`}
      />

      {/* Foreground Content Container (cleared below transparent top nav + space for -mt-10 card overlap) */}
      <div
        className={`saathi-container relative z-10 px-6 desktop:px-8 ${
          isHome
            ? 'pt-[5.5rem] pb-20 desktop:pt-[8.25rem] desktop:pb-24'
            : 'pt-[5.25rem] pb-16 [text-shadow:0_1px_12px_rgba(244,243,238,0.95),0_0_4px_rgba(244,243,238,0.9)] desktop:pt-[6.75rem] desktop:pb-20'
        }`}
      >
        {children}
      </div>
    </section>
  );
}
