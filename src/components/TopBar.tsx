/**
 * Feature: Unified Stitch Skyline Top Navigation Bar (Phone, Tablet & Desktop)
 *
 * Renders the signature transparent-over-skyline top navigation bar from the final
 * Google Stitch designs across all viewports (and softly frosts on scroll):
 * - Phone (<768px) & Tablet (768–1199px):
 *   - Order: Back button (only on inner screens) · "Saathi." logo · flexible space ·
 *     `EN | हिं` toggle · Help button.
 *   - All controls are 40px tall with 8px gaps and 20px side margins so everything fits
 *     on one clean horizontal row at 360px, 390px, and 430px without wrapping or overflow.
 * - PC (>=1200px):
 *   - Left: "RERA · ALL-INDIA / Saathi." lockup (clickable to return Home).
 *   - Centre: `Home`, `Check`, `Documents`, `Profile` navigation links.
 *   - Right: `EN | हिं` pill + Deep Olive `Read my Agreement` CTA button.
 *
 * Use Cases:
 * 1. Compact Mobile Navigation: Single-row header on phones down to 360px width.
 * 2. Instant Bilingual Switching: Toggle English / Hindi directly via the EN | हिं pill
 *    while keeping all 10 Indian languages available on the Profile screen.
 */

import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ChevronLeft, ExternalLink, HelpCircle } from 'lucide-react';
import { APP_CONFIG } from '../config/appConfig';
import type { TranslationBundle } from '../i18n/translations';
import type { AppLanguage, ScreenId } from '../types/rera';
import { logFunctionCall } from '../utils/logger';
import { SaathiLogo } from './SaathiLogo';

interface TopBarProps {
  activeScreen: ScreenId;
  language: AppLanguage;
  isTranslating?: boolean;
  t: TranslationBundle;
  onNavigate: (screen: ScreenId) => void;
  onChangeLanguage: (lang: AppLanguage) => void;
}

/**
 * Renders the unified Stitch top navigation bar overlaid smoothly on the skyline hero
 * (gaining soft frosted glass automatically when scrolling down).
 *
 * @param props - Active screen, active language, translating flag, translations, and handlers.
 * @returns Fixed top navigation header.
 */
export function TopBar({
  activeScreen,
  language,
  t,
  onNavigate,
  onChangeLanguage,
}: TopBarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    /**
     * Tracks page scroll offset to transition the top bar seamlessly from transparent
     * over the skyline into a soft frosted-glass bar.
     */
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 24);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    /**
     * Closes the official portals help popover when clicking outside or pressing Escape.
     */
    const handleOutsideClick = (event: MouseEvent) => {
      const target = event.target as Node;
      if (menuContainerRef.current && !menuContainerRef.current.contains(target)) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  const desktopNavLinks: Array<{ id: ScreenId; label: string }> = [
    { id: 'home', label: t.nav.home },
    { id: 'project', label: t.nav.check },
    { id: 'documents', label: t.nav.documents },
    { id: 'profile', label: t.nav.profile },
  ];

  /**
   * Switches active UI language via the EN | हिं toggle pill.
   */
  const handleSelectLanguage = (nextLang: AppLanguage) => {
    logFunctionCall('TopBar.handleSelectLanguage', { nextLang });
    onChangeLanguage(nextLang);
  };

  /**
   * Toggles the origin-anchored official portals help popover.
   */
  const handleToggleMenu = () => {
    logFunctionCall('TopBar.handleToggleMenu', { nextOpen: !menuOpen });
    setMenuOpen((prev) => !prev);
  };

  /**
   * Navigates via back button, logo, desktop top nav links, or the primary CTA.
   */
  const handleNavClick = (screen: ScreenId) => {
    logFunctionCall('TopBar.handleNavClick', { screen });
    onNavigate(screen);
  };

  return (
    <header
      className={`fixed top-0 right-0 left-0 z-40 w-full transition-colors duration-200 ${
        isScrolled ? 'frosted-glass shadow-[0_8px_24px_-12px_rgba(43,47,42,0.10)]' : 'bg-transparent'
      }`}
    >
      <div className="saathi-container flex min-h-[4rem] flex-nowrap items-center gap-2 px-5 py-2.5 desktop:min-h-[5rem] desktop:px-8">
        {/* Back button (only on inner screens, phone/tablet) · Saathi. logo */}
        <div className="flex shrink-0 flex-nowrap items-center gap-2">
          {activeScreen !== 'home' && (
            <motion.button
              type="button"
              onClick={() => handleNavClick('home')}
              whileTap={prefersReducedMotion ? undefined : { scale: APP_CONFIG.motion.tapScale }}
              className="press-tactile inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/85 text-[#3E4A3D] shadow-[0_2px_10px_rgba(43,47,42,0.06)] backdrop-blur-sm hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3E4A3D] desktop:hidden"
              aria-label={t.backHome}
            >
              <ChevronLeft className="h-4 w-4 shrink-0" strokeWidth={1.8} aria-hidden="true" />
            </motion.button>
          )}

          <SaathiLogo
            size="sm"
            onClick={activeScreen !== 'home' ? () => handleNavClick('home') : undefined}
            ariaLabel="RERA Saathi Home"
          />
        </div>

        {/* Flexible space on phone/tablet */}
        <div className="min-w-[4px] flex-1 desktop:hidden" aria-hidden="true" />

        {/* Center zone (PC >=1200px): Stitch Desktop Top Navigation Links */}
        <nav
          aria-label={t.nav.desktopNavAria}
          className="hidden flex-1 items-center justify-center gap-8 desktop:flex"
        >
          {desktopNavLinks.map((item) => {
            const isActive =
              activeScreen === item.id ||
              (item.id === 'home' && (activeScreen === 'voice' || activeScreen === 'plot'));
            return (
              <motion.button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                whileTap={prefersReducedMotion ? undefined : { scale: APP_CONFIG.motion.tapScale }}
                aria-current={activeScreen === item.id ? 'page' : undefined}
                className={`press-tactile relative whitespace-nowrap px-1 py-2 text-[0.9375rem] transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#3E4A3D] ${
                  isActive
                    ? 'font-semibold text-[#3E4A3D]'
                    : 'font-medium text-[#5E5F5B] hover:text-[#2B2F2A]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute right-0 bottom-0.5 left-0 mx-auto h-0.5 w-4 rounded-full bg-[#3E4A3D]"
                  />
                )}
              </motion.button>
            );
          })}
        </nav>

        {/* Right zone: 40px EN | हिं toggle · 8px gap · 40px Help button (phone) / CTA (PC) */}
        <div className="flex shrink-0 flex-nowrap items-center gap-2">
          {/* Compact 40px Translucent EN | हिं Toggle Pill */}
          <div
            role="group"
            aria-label={t.profile.language}
            className="relative inline-flex h-10 shrink-0 items-center rounded-full bg-white/85 p-0.5 shadow-[0_2px_10px_rgba(43,47,42,0.06)] backdrop-blur-sm"
          >
            {(['en', 'hi'] as const).map((langOption) => {
              const isActive = language === langOption;
              return (
                <motion.button
                  key={langOption}
                  type="button"
                  onClick={() => handleSelectLanguage(langOption)}
                  whileTap={
                    prefersReducedMotion ? undefined : { scale: APP_CONFIG.motion.tapScale }
                  }
                  aria-pressed={isActive}
                  className={`relative z-10 inline-flex h-9 min-w-[2.125rem] shrink-0 items-center justify-center rounded-full px-2.5 text-[0.75rem] font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3E4A3D] ${
                    isActive ? 'text-[#2B2F2A]' : 'text-[#5E5F5B] hover:text-[#2B2F2A]'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="active-lang-thumb"
                      transition={
                        prefersReducedMotion
                          ? APP_CONFIG.motion.reducedFade
                          : APP_CONFIG.motion.screenSpring
                      }
                      className="absolute inset-0 -z-10 rounded-full bg-[#EAE7DC]"
                    />
                  )}
                  <span className="whitespace-nowrap">{langOption === 'en' ? 'EN' : 'हिं'}</span>
                </motion.button>
              );
            })}
          </div>

          {/* 40px Official Portals Help Button (Phone/Tablet) */}
          <div ref={menuContainerRef} className="relative shrink-0 desktop:hidden">
            <motion.button
              type="button"
              onClick={handleToggleMenu}
              whileTap={prefersReducedMotion ? undefined : { scale: APP_CONFIG.motion.tapScale }}
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              aria-label={t.menuLabel}
              className="press-tactile flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/85 text-[#3E4A3D] shadow-[0_2px_10px_rgba(43,47,42,0.06)] backdrop-blur-sm hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3E4A3D]"
            >
              <HelpCircle className="h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />
            </motion.button>

            <AnimatePresence>
              {menuOpen && (
                <motion.div
                  role="menu"
                  initial={
                    prefersReducedMotion
                      ? { opacity: 0 }
                      : { opacity: 0, scale: 0.88, y: -4 }
                  }
                  animate={
                    prefersReducedMotion
                      ? { opacity: 1 }
                      : { opacity: 1, scale: 1, y: 0 }
                  }
                  exit={
                    prefersReducedMotion
                      ? { opacity: 0 }
                      : { opacity: 0, scale: 0.88, y: -4 }
                  }
                  transition={
                    prefersReducedMotion
                      ? APP_CONFIG.motion.reducedFade
                      : APP_CONFIG.motion.popoverSpring
                  }
                  style={{ transformOrigin: 'top right' }}
                  className="frosted-sheet saathi-card absolute right-0 mt-2.5 w-[18rem] max-w-[calc(100vw-2.5rem)] p-4"
                >
                  <p className="px-2 pt-1 font-display text-[1rem] font-semibold text-[#2B2F2A]">
                    {t.helpTitle}
                  </p>
                  <p className="px-2 pt-1 pb-2 text-[0.8125rem] leading-[1.45] text-[#5E5F5B]">
                    {t.helpSubtitle}
                  </p>
                  <div className="mt-1 flex flex-col gap-1.5">
                    <a
                      role="menuitem"
                      href={APP_CONFIG.portals.upReraUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => setMenuOpen(false)}
                      className="press-tactile flex min-h-[2.75rem] items-center justify-between rounded-2xl bg-[#F4F3EE] px-3 py-2 text-[0.875rem] font-medium text-[#3E4A3D] hover:bg-[#E9F5DA]"
                    >
                      <span>{t.officialUpRera}</span>
                      <ExternalLink className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                    </a>
                    <a
                      role="menuitem"
                      href={APP_CONFIG.portals.upBhulekhUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => setMenuOpen(false)}
                      className="press-tactile flex min-h-[2.75rem] items-center justify-between rounded-2xl bg-[#F4F3EE] px-3 py-2 text-[0.875rem] font-medium text-[#3E4A3D] hover:bg-[#E9F5DA]"
                    >
                      <span>{t.officialUpBhulekh}</span>
                      <ExternalLink className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                    </a>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* PC Deep Olive "Read my Agreement" Pill CTA */}
          <motion.button
            type="button"
            onClick={() => handleNavClick('agreement')}
            whileTap={prefersReducedMotion ? undefined : { scale: APP_CONFIG.motion.tapScale }}
            className="press-tactile hidden min-h-[2.625rem] items-center justify-center rounded-full bg-[#3E4A3D] px-5 text-[0.875rem] font-semibold text-white shadow-[0_8px_20px_-6px_rgba(62,74,61,0.38)] hover:bg-[#333E32] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3E4A3D] whitespace-nowrap desktop:inline-flex"
          >
            <span>{t.cards.agreement.title}</span>
          </motion.button>
        </div>
      </div>
    </header>
  );
}
