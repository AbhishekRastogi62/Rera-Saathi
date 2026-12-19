/**
 * Feature: Desktop Slim Left Sidebar Navigation (>= 1200px)
 *
 * On PC viewports (1200px and wider), this calm left sidebar replaces the mobile
 * floating bottom bar while preserving the exact warm off-white & deep-olive Stitch
 * aesthetic:
 * - "Saathi." text logo with "RERA · ALL-INDIA" eyebrow at top
 * - Complete navigation list: Home, Check a Project, Talk to Saathi, Read my Agreement,
 *   Check a Plot, Documents, and Profile
 * - Dedicated Deep Olive (#3E4A3D) "Scan" primary pill button routing to Read my Agreement
 *
 * Use Cases:
 * 1. Desktop Workspace Navigation: Persistent one-click switching across all 7 screens
 *    without cluttering the centered 1100px reading column.
 */

import { motion, useReducedMotion } from 'motion/react';
import {
  FileSearch,
  FileText,
  Home,
  MapPin,
  Mic,
  ScanLine,
  Search,
  User,
} from 'lucide-react';
import { APP_CONFIG } from '../config/appConfig';
import type { TranslationBundle } from '../i18n/translations';
import type { ScreenId } from '../types/rera';
import { logFunctionCall } from '../utils/logger';
import { SaathiLogo } from './SaathiLogo';

interface DesktopSidebarProps {
  activeScreen: ScreenId;
  t: TranslationBundle;
  onNavigate: (screen: ScreenId) => void;
}

/**
 * Renders the slim left navigation sidebar displayed exclusively at >=1200px.
 *
 * @param props - Active screen ID, translations, and navigation handler.
 * @returns Fixed desktop sidebar navigation aside element.
 */
export function DesktopSidebar({
  activeScreen,
  t,
  onNavigate,
}: DesktopSidebarProps) {
  const prefersReducedMotion = useReducedMotion();
  const navItems: Array<{
    id: ScreenId;
    label: string;
    icon: typeof Home;
  }> = [
    { id: 'home', label: t.nav.home, icon: Home },
    { id: 'project', label: t.cards.project.title, icon: Search },
    { id: 'voice', label: t.cards.voice.title, icon: Mic },
    { id: 'agreement', label: t.cards.agreement.title, icon: FileSearch },
    { id: 'plot', label: t.cards.plot.title, icon: MapPin },
    { id: 'documents', label: t.nav.documents, icon: FileText },
    { id: 'profile', label: t.nav.profile, icon: User },
  ];

  /**
   * Handles desktop sidebar navigation selection.
   */
  const handleSelect = (screen: ScreenId) => {
    logFunctionCall('DesktopSidebar.handleSelect', { screen });
    onNavigate(screen);
  };

  return (
    <aside
      aria-label={t.nav.desktopNavAria}
      className="hidden desktop:flex desktop:w-[248px] desktop:shrink-0 desktop:flex-col desktop:justify-between desktop:sticky desktop:top-0 desktop:h-screen desktop:bg-[#F4F3EE] desktop:px-5 desktop:py-7"
    >
      <div>
        <div className="px-3 pb-8">
          <SaathiLogo size="md" onClick={() => handleSelect('home')} ariaLabel={t.backHome} />
        </div>

        <nav className="flex flex-col gap-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeScreen === item.id;
            return (
              <motion.button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                whileTap={
                  prefersReducedMotion ? undefined : { scale: APP_CONFIG.motion.tapScale }
                }
                aria-current={isActive ? 'page' : undefined}
                className={`press-tactile flex min-h-[2.875rem] w-full items-center gap-3 rounded-2xl px-3.5 py-2.5 text-left text-[0.9375rem] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3E4A3D] ${
                  isActive
                    ? 'bg-white font-semibold text-[#3E4A3D] shadow-[0_6px_20px_-6px_rgba(43,47,42,0.08)]'
                    : 'font-medium text-[#5E5F5B] hover:bg-[#EAE7DC]/75 hover:text-[#2B2F2A]'
                }`}
              >
                <Icon
                  className={`h-[1.125rem] w-[1.125rem] shrink-0 ${
                    isActive ? 'text-[#3E4A3D]' : 'text-[#7A7D76]'
                  }`}
                  strokeWidth={isActive ? 1.85 : 1.5}
                  aria-hidden="true"
                />
                <span className="truncate">{item.label}</span>
              </motion.button>
            );
          })}
        </nav>

        <div className="mt-7 px-1">
          <motion.button
            type="button"
            onClick={() => handleSelect('agreement')}
            whileTap={prefersReducedMotion ? undefined : { scale: APP_CONFIG.motion.tapScale }}
            className="press-tactile flex min-h-[3.125rem] w-full items-center justify-center gap-2 rounded-full bg-[#3E4A3D] px-5 text-[0.9375rem] font-semibold text-white shadow-[0_10px_24px_-6px_rgba(62,74,61,0.35)] hover:bg-[#333E32] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3E4A3D]"
          >
            <ScanLine className="h-[1.125rem] w-[1.125rem]" strokeWidth={1.6} aria-hidden="true" />
            <span>{t.nav.scan}</span>
          </motion.button>
        </div>
      </div>

      <p className="px-3 text-[0.75rem] leading-[1.45] text-[#7A7D76]">
        {t.tagline}
      </p>
    </aside>
  );
}
