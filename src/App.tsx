/**
 * Feature: RERA Saathi Root Application Shell & Responsive Stitch Orchestrator
 *
 * This module preserves 100% of RERA Saathi's existing state, handlers, persistence,
 * multi-language translation loading, and MotionConfig springs while wrapping the UI
 * in the final Google Stitch responsive frame:
 * - Phone (<768px) & Tablet (768–1199px): Full-bleed skyline headers with transparent
 *   overlay TopBar and the floating frosted 5-tab BottomNavBar.
 * - PC (>=1200px): Full-bleed skyline headers with TopBar desktop navigation (`Home`,
 *   `Check`, `Documents`, `Profile`, `EN | हिं`, 10-language Globe picker, and Deep Olive
 *   `Scan agreement` CTA), 1200px centered content grid, and global Stitch SiteFooter.
 *
 * Use Cases:
 * 1. Seamless Cross-Device Navigation: Identical warm-paper skyline aesthetic across phone,
 *    tablet, and desktop without any left sidebar crowding the viewport.
 * 2. Quick Hero Search Routing: Submitting a project from the Desktop Home hero search bar
 *    routes directly into Check a Project and triggers a real all-India RERA check.
 */

import { useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from 'motion/react';
import { BottomNavBar } from './components/BottomNavBar';
import { CheckPlotScreen } from './components/CheckPlotScreen';
import { CheckProjectScreen } from './components/CheckProjectScreen';
import { DisclaimerBottomSheet } from './components/DisclaimerBottomSheet';
import { DocumentsScreen } from './components/DocumentsScreen';
import { HomeScreen } from './components/HomeScreen';
import { ProfileScreen } from './components/ProfileScreen';
import { ReadAgreementScreen } from './components/ReadAgreementScreen';
import { SiteFooter } from './components/SiteFooter';
import { TalkToSaathiScreen } from './components/TalkToSaathiScreen';
import { TopBar } from './components/TopBar';
import { APP_CONFIG } from './config/appConfig';
import {
  getTranslations,
  mergeTranslatedBundle,
  type TranslationBundle,
} from './i18n/translations';
import { requestUiTranslation } from './services/reraApiClient';
import type {
  AppLanguage,
  PlotRiskReport,
  ProjectTrustReport,
  RecentCheckSummary,
  ScreenId,
} from './types/rera';
import { ensureLanguageFontLoaded } from './utils/fontLoader';
import { logFunctionCall } from './utils/logger';
import {
  loadCachedUiBundle,
  loadRecentChecks,
  loadSavedLanguage,
  saveCachedUiBundle,
  saveLanguagePreference,
  saveRecentCheck,
} from './utils/storage';

/**
 * Root React component for RERA Saathi.
 *
 * @returns Full responsive application shell with Stitch skyline top nav, animated views,
 *   global footer, mobile floating bottom dock, and official guidance bottom sheet.
 */
export default function App() {
  const prefersReducedMotion = useReducedMotion();
  const [language, setLanguage] = useState<AppLanguage>(() => loadSavedLanguage());
  const [uiBundles, setUiBundles] = useState<
    Partial<Record<AppLanguage, TranslationBundle>>
  >({});
  const [isTranslatingUi, setIsTranslatingUi] = useState(false);
  const [activeScreen, setActiveScreen] = useState<ScreenId>('home');
  const [queuedProjectQuery, setQueuedProjectQuery] = useState<string | null>(null);
  const [recentChecks, setRecentChecks] = useState<RecentCheckSummary[]>(() =>
    loadRecentChecks()
  );
  const [guidanceSheetOpen, setGuidanceSheetOpen] = useState(false);

  const t = getTranslations(language, uiBundles[language]);

  useEffect(() => {
    document.documentElement.lang = language;
    ensureLanguageFontLoaded(language);

    if (language === 'en' || language === 'hi' || uiBundles[language]) {
      setIsTranslatingUi(false);
      return;
    }

    const cached = loadCachedUiBundle(language);
    if (cached) {
      setUiBundles((prev) => ({ ...prev, [language]: cached }));
      setIsTranslatingUi(false);
      return;
    }

    let cancelled = false;
    setIsTranslatingUi(true);

    requestUiTranslation(language)
      .then((partialBundle) => {
        if (cancelled) return;
        const merged = mergeTranslatedBundle(partialBundle);
        saveCachedUiBundle(language, merged);
        setUiBundles((prev) => ({ ...prev, [language]: merged }));
      })
      .catch((error) => {
        logFunctionCall('App.uiTranslationFallback', {
          language,
          message: error instanceof Error ? error.message : String(error),
        });
      })
      .finally(() => {
        if (!cancelled) {
          setIsTranslatingUi(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [language, uiBundles]);

  /**
   * Changes the active UI language and persists it in localStorage.
   */
  const handleLanguageChange = (nextLang: AppLanguage) => {
    logFunctionCall('App.handleLanguageChange', { nextLang });
    setLanguage(nextLang);
    saveLanguagePreference(nextLang);
  };

  /**
   * Navigates to a target screen and scrolls cleanly to the top.
   */
  const handleNavigate = (screen: ScreenId) => {
    logFunctionCall('App.handleNavigate', { from: activeScreen, to: screen });
    setActiveScreen(screen);
    window.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
  };

  /**
   * Routes a quick search entered on the Desktop Home hero straight into Check a Project.
   */
  const handleQuickProjectSearch = (searchQuery: string) => {
    const trimmed = searchQuery.trim();
    logFunctionCall('App.handleQuickProjectSearch', { query: trimmed });
    if (trimmed) {
      setQueuedProjectQuery(trimmed);
    }
    setActiveScreen('project');
    window.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
  };

  /**
   * Persists a completed Project Trust Report into the device's recent checks list.
   */
  const handleProjectReportGenerated = (report: ProjectTrustReport) => {
    logFunctionCall('App.handleProjectReportGenerated', {
      projectName: report.projectName,
      score: report.score,
      numericScore: report.trustScore?.numericScore ?? null,
      confidence: report.trustScore?.confidence ?? null,
    });
    const updated = saveRecentCheck({
      id: report.id,
      kind: 'project',
      title: report.projectName,
      score: report.score,
      numericScore: report.trustScore?.numericScore,
      confidence: report.trustScore?.confidence,
      checkedAt: report.checkedAt,
    });
    setRecentChecks(updated);
  };

  /**
   * Persists a completed Plot Risk Report into the device's recent checks list.
   */
  const handlePlotReportGenerated = (report: PlotRiskReport) => {
    logFunctionCall('App.handlePlotReportGenerated', {
      locationLabel: report.locationLabel,
      score: report.score,
    });
    const updated = saveRecentCheck({
      id: report.id,
      kind: 'plot',
      title: report.locationLabel,
      score: report.score,
      checkedAt: report.checkedAt,
    });
    setRecentChecks(updated);
  };

  const isSubScreen = activeScreen !== 'home';
  const enterExitOffset = isSubScreen ? 18 : -14;

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex min-h-screen w-full flex-col overflow-x-clip bg-[#F4F3EE] text-[#2B2F2A]">
        {/* Transparent-over-skyline Top Navigation Bar (Phone, Tablet & PC) */}
        <TopBar
          activeScreen={activeScreen}
          language={language}
          isTranslating={isTranslatingUi}
          t={t}
          onNavigate={handleNavigate}
          onChangeLanguage={handleLanguageChange}
        />

        <main className="relative w-full flex-1">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.div
              key={activeScreen}
              initial={
                prefersReducedMotion
                  ? { opacity: 0 }
                  : { opacity: 0, x: enterExitOffset }
              }
              animate={
                prefersReducedMotion ? { opacity: 1 } : { opacity: 1, x: 0 }
              }
              exit={
                prefersReducedMotion
                  ? { opacity: 0 }
                  : { opacity: 0, x: enterExitOffset }
              }
              transition={
                prefersReducedMotion
                  ? APP_CONFIG.motion.reducedFade
                  : APP_CONFIG.motion.screenSpring
              }
              className="w-full"
            >
              {activeScreen === 'home' && (
                <HomeScreen
                  t={t}
                  recentChecks={recentChecks}
                  onSelectScreen={handleNavigate}
                  onQuickProjectSearch={handleQuickProjectSearch}
                />
              )}
              {activeScreen === 'voice' && (
                <TalkToSaathiScreen language={language} t={t} />
              )}
              {activeScreen === 'project' && (
                <CheckProjectScreen
                  language={language}
                  t={t}
                  recentChecks={recentChecks}
                  initialQuery={queuedProjectQuery}
                  onConsumeInitialQuery={() => setQueuedProjectQuery(null)}
                  onReportGenerated={handleProjectReportGenerated}
                  onOpenGuidanceSheet={() => setGuidanceSheetOpen(true)}
                />
              )}
              {activeScreen === 'agreement' && (
                <ReadAgreementScreen language={language} t={t} />
              )}
              {activeScreen === 'plot' && (
                <CheckPlotScreen
                  language={language}
                  t={t}
                  onReportGenerated={handlePlotReportGenerated}
                />
              )}
              {activeScreen === 'documents' && (
                <DocumentsScreen
                  language={language}
                  t={t}
                  recentChecks={recentChecks}
                  onSelectScreen={handleNavigate}
                />
              )}
              {activeScreen === 'profile' && (
                <ProfileScreen
                  language={language}
                  isTranslating={isTranslatingUi}
                  t={t}
                  recentChecks={recentChecks}
                  onChangeLanguage={handleLanguageChange}
                  onSelectScreen={handleNavigate}
                  onOpenGuidanceSheet={() => setGuidanceSheetOpen(true)}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>

        {/* Global Stitch Footer */}
        <SiteFooter
          t={t}
          onNavigate={handleNavigate}
          onOpenGuidanceSheet={() => setGuidanceSheetOpen(true)}
        />

        {/* Floating Frosted Bottom Bar (Phone & Tablet < 1200px) */}
        <BottomNavBar
          activeScreen={activeScreen}
          t={t}
          onNavigate={handleNavigate}
        />

        <DisclaimerBottomSheet
          open={guidanceSheetOpen}
          t={t}
          onClose={() => setGuidanceSheetOpen(false)}
        />
      </div>
    </MotionConfig>
  );
}
