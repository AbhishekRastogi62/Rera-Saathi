/**
 * Feature: Global Stitch Footer (Desktop & Mobile Guidance Bar)
 *
 * Renders the calm, minimal footer shown at the bottom of every Stitch desktop screen:
 * - Left: Signature `Saathi.` wordmark with subtle Sage dot plus `About`, `Privacy`, and
 *   `Help` action links wired to the official verification guidance sheet and Profile screen.
 * - Right: Mandatory all-India RERA verification reminder ("For guidance only. Always
 *   verify on your state's official RERA portal.").
 *
 * Includes generous bottom spacing below 1200px so the floating frosted bottom navigation
 * bar never overlaps footer text on phone or tablet.
 *
 * Use Cases:
 * 1. Continuous Legal Trust Signal: Keeps the official RERA verification reminder visible.
 * 2. Quick Help & Official Portals Access: Lets desktop and mobile users open guidance
 *    and state portal links from the bottom of any page.
 */

import type { TranslationBundle } from '../i18n/translations';
import type { ScreenId } from '../types/rera';
import { logFunctionCall } from '../utils/logger';

interface SiteFooterProps {
  t: TranslationBundle;
  onNavigate: (screen: ScreenId) => void;
  onOpenGuidanceSheet: () => void;
}

/**
 * Renders the global Stitch footer with brand lockup, About/Privacy/Help triggers,
 * and mandatory official RERA verification notice.
 *
 * @param props - Active translations, screen navigation handler, and guidance sheet trigger.
 * @returns Styled site footer element.
 */
export function SiteFooter({ t, onNavigate, onOpenGuidanceSheet }: SiteFooterProps) {
  /**
   * Opens the official guidance and portals bottom sheet and logs the user click.
   */
  const handleOpenHelp = (source: 'about' | 'privacy' | 'help') => {
    logFunctionCall('SiteFooter.handleOpenHelp', { source });
    if (source === 'privacy') {
      onNavigate('profile');
      return;
    }
    onOpenGuidanceSheet();
  };

  return (
    <footer className="mt-12 w-full border-t border-[#DDDAD0]/70 bg-[#F4F3EE] pb-28 desktop:pb-8">
      <div className="saathi-container flex flex-col gap-4 px-6 py-7 sm:flex-row sm:items-center sm:justify-between desktop:px-8">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="font-display text-[1rem] font-semibold tracking-[-0.02em] text-[#3E4A3D] hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3E4A3D]"
          >
            Saathi<span className="text-[#9AA68E]">.</span>
          </button>

          <nav aria-label="Footer links" className="flex items-center gap-5 text-[0.8125rem] text-[#7A7D76]">
            <button
              type="button"
              onClick={() => handleOpenHelp('about')}
              className="transition-colors hover:text-[#2B2F2A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3E4A3D]"
            >
              About
            </button>
            <button
              type="button"
              onClick={() => handleOpenHelp('privacy')}
              className="transition-colors hover:text-[#2B2F2A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3E4A3D]"
            >
              Privacy
            </button>
            <button
              type="button"
              onClick={() => handleOpenHelp('help')}
              className="transition-colors hover:text-[#2B2F2A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3E4A3D]"
            >
              Help
            </button>
          </nav>
        </div>

        <p className="saathi-wrap-anywhere text-[0.8125rem] leading-[1.45] text-[#7A7D76] sm:text-right">
          {t.project.disclaimer}
        </p>
      </div>
    </footer>
  );
}
