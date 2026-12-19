/**
 * Feature: Stitch Floating Frosted Bottom Navigation Bar (Phone & Tablet < 1200px)
 *
 * This purely presentational navigation dock renders the exact 5-tab floating frosted
 * bar from the Stitch mobile & tablet design:
 * - Home (`home`)
 * - Check (`project` — Check a Project)
 * - Scan (`agreement` — raised round Deep Olive #3E4A3D centre action button)
 * - Documents (`documents` — saved client-side recent checks)
 * - Profile (`profile` — local summary, language toggle, and help access)
 *
 * Hidden automatically on desktop (>=1200px) where the slim left sidebar replaces it.
 *
 * Use Cases:
 * 1. Thumb-Reach Mobile Navigation: 44px+ touch targets with tactile 0.97 press scaling.
 * 2. Tablet Navigation (768–1199px): Centered floating frosted pill dock at bottom.
 */

import { motion, useReducedMotion } from 'motion/react';
import { FileText, Home, ScanLine, Search, User } from 'lucide-react';
import { APP_CONFIG } from '../config/appConfig';
import type { TranslationBundle } from '../i18n/translations';
import type { ScreenId } from '../types/rera';
import { logFunctionCall } from '../utils/logger';

interface BottomNavBarProps {
  activeScreen: ScreenId;
  t: TranslationBundle;
  onNavigate: (screen: ScreenId) => void;
}

/**
 * Renders the 5-tab floating frosted bottom navigation bar for phone and tablet screens.
 *
 * @param props - Active screen ID, localized translations, and navigation callback.
 * @returns Floating bottom nav element hidden at >=1200px.
 */
export function BottomNavBar({ activeScreen, t, onNavigate }: BottomNavBarProps) {
  const prefersReducedMotion = useReducedMotion();

  const tabs: Array<{
    id: ScreenId;
    label: string;
    icon: typeof Home;
    isCenter?: boolean;
  }> = [
    { id: 'home', label: t.nav.home, icon: Home },
    { id: 'project', label: t.nav.check, icon: Search },
    { id: 'agreement', label: t.nav.scan, icon: ScanLine, isCenter: true },
    { id: 'documents', label: t.nav.documents, icon: FileText },
    { id: 'profile', label: t.nav.profile, icon: User },
  ];

  /**
   * Navigates to the tapped bottom-bar destination and logs the UI event.
   */
  const handleTabTap = (screen: ScreenId) => {
    logFunctionCall('BottomNavBar.handleTabTap', { screen });
    onNavigate(screen);
  };

  return (
    <nav
      aria-label={t.nav.primaryNavAria}
      className="pointer-events-none fixed right-0 bottom-0 left-0 z-40 flex justify-center px-4 pb-[max(0.875rem,env(safe-area-inset-bottom))] desktop:hidden"
    >
      <div className="frosted-dock pointer-events-auto grid w-full max-w-[448px] grid-cols-5 items-end rounded-[28px] px-2 pt-2 pb-2 md:max-w-[540px]">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive =
            activeScreen === tab.id ||
            (tab.id === 'home' && (activeScreen === 'voice' || activeScreen === 'plot'));

          if (tab.isCenter) {
            return (
              <div key={tab.id} className="flex flex-col items-center">
                <motion.button
                  type="button"
                  onClick={() => handleTabTap(tab.id)}
                  whileTap={
                    prefersReducedMotion ? undefined : { scale: APP_CONFIG.motion.tapScale }
                  }
                  aria-current={activeScreen === 'agreement' ? 'page' : undefined}
                  aria-label={tab.label}
                  className="press-tactile -mt-6 flex h-[3.25rem] w-[3.25rem] items-center justify-center rounded-full bg-[#3E4A3D] text-white shadow-[0_10px_24px_-4px_rgba(62,74,61,0.45)] hover:bg-[#333E32] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3E4A3D]"
                >
                  <Icon className="h-[1.35rem] w-[1.35rem]" strokeWidth={1.6} aria-hidden="true" />
                </motion.button>
                <span
                  className={`mt-1 text-[0.6875rem] font-medium leading-none ${
                    activeScreen === 'agreement' ? 'text-[#3E4A3D] font-semibold' : 'text-[#5E5F5B]'
                  }`}
                >
                  {tab.label}
                </span>
              </div>
            );
          }

          return (
            <motion.button
              key={tab.id}
              type="button"
              onClick={() => handleTabTap(tab.id)}
              whileTap={prefersReducedMotion ? undefined : { scale: APP_CONFIG.motion.tapScale }}
              aria-current={activeScreen === tab.id ? 'page' : undefined}
              className={`press-tactile flex min-h-[2.875rem] flex-col items-center justify-center gap-1 rounded-2xl px-1 py-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3E4A3D] ${
                isActive ? 'text-[#3E4A3D]' : 'text-[#7A7D76] hover:text-[#2B2F2A]'
              }`}
            >
              <Icon
                className="h-[1.25rem] w-[1.25rem]"
                strokeWidth={isActive ? 1.85 : 1.5}
                aria-hidden="true"
              />
              <span
                className={`max-w-full truncate text-[0.65rem] leading-none tracking-[-0.01em] ${
                  isActive ? 'font-semibold text-[#3E4A3D]' : 'font-medium'
                }`}
              >
                {tab.label}
              </span>
            </motion.button>
          );
        })}
      </div>
    </nav>
  );
}
