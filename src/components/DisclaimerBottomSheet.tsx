/**
 * Feature: Stitch Frosted Glass Verification Bottom Sheet
 *
 * This component preserves the swipe-dismissible frosted-glass bottom sheet while
 * restyling its palette, typography, and buttons to the Stitch Calm Architectural Paper
 * system (warm off-white/white glass, Deep Olive primary CTA, soft-panel secondary CTA,
 * Manrope headings, and reduced-motion/transparency accessibility).
 *
 * Use Cases:
 * 1. Official Portal Verification Steps: Guides home buyers step-by-step on verifying
 *    a registration number on official state RERA portals or checking khatauni on UP Bhulekh.
 */

import { AnimatePresence, motion, type PanInfo, useReducedMotion } from 'motion/react';
import { ExternalLink, X } from 'lucide-react';
import { APP_CONFIG } from '../config/appConfig';
import type { TranslationBundle } from '../i18n/translations';
import { logFunctionCall } from '../utils/logger';

interface DisclaimerBottomSheetProps {
  open: boolean;
  t: TranslationBundle;
  onClose: () => void;
}

/**
 * Renders a swipe-dismissible frosted-glass bottom sheet with official verification steps.
 *
 * @param props - Visibility state, translations, and close callback.
 * @returns Animated bottom sheet overlay.
 */
export function DisclaimerBottomSheet({
  open,
  t,
  onClose,
}: DisclaimerBottomSheetProps) {
  const prefersReducedMotion = useReducedMotion();

  /**
   * Dismisses the sheet when the user swipes/flicks downward past velocity or distance threshold.
   */
  const handleDragEnd = (_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    logFunctionCall('DisclaimerBottomSheet.handleDragEnd', {
      offsetY: Math.round(info.offset.y),
      velocityY: Math.round(info.velocity.y),
    });
    if (info.offset.y > 90 || info.velocity.y > 420) {
      onClose();
    }
  };

  const steps = t.guidanceSteps;

  return (
    <AnimatePresence>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="portal-sheet-title"
          className="fixed inset-0 z-50 flex items-end justify-center"
        >
          {/* Dimmed warm backdrop */}
          <motion.button
            type="button"
            aria-label={t.common.close}
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={APP_CONFIG.motion.reducedFade}
            className="fixed inset-0 bg-[#2B2F2A]/35"
          />

          {/* Frosted Glass Bottom Sheet */}
          <motion.div
            initial={prefersReducedMotion ? { opacity: 0 } : { y: '100%' }}
            animate={prefersReducedMotion ? { opacity: 1 } : { y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { y: '100%' }}
            transition={
              prefersReducedMotion
                ? APP_CONFIG.motion.reducedFade
                : APP_CONFIG.motion.screenSpring
            }
            drag={prefersReducedMotion ? false : 'y'}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.08, bottom: 0.55 }}
            dragTransition={{ bounceStiffness: 340, bounceDamping: 22 }}
            onDragEnd={handleDragEnd}
            className="frosted-sheet relative z-10 w-full max-w-[540px] rounded-t-[28px] px-6 pt-3 pb-8"
          >
            {/* Swipe grab handle */}
            <div className="mx-auto mb-5 h-1.5 w-10 rounded-full bg-[#DDDAD0]" aria-hidden="true" />

            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="portal-sheet-title"
                  className="font-display text-[1.375rem] font-semibold leading-[1.2] tracking-[-0.015em] text-[#2B2F2A]"
                >
                  {t.helpTitle}
                </h2>
                <p className="mt-1 text-[0.9375rem] text-[#5E5F5B]">{t.helpSubtitle}</p>
              </div>
              <motion.button
                type="button"
                onClick={onClose}
                whileTap={
                  prefersReducedMotion ? undefined : { scale: APP_CONFIG.motion.tapScale }
                }
                aria-label={t.common.close}
                className="press-tactile flex h-[2.75rem] w-[2.75rem] shrink-0 items-center justify-center rounded-full bg-[#EAE7DC] text-[#3E4A3D] hover:bg-[#DDDAD0]"
              >
                <X className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
              </motion.button>
            </div>

            <ol className="mt-5 space-y-3.5 text-[0.9375rem] leading-[1.55] text-[#2B2F2A]">
              {steps.map((step, idx) => (
                <li key={idx} className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#E9F5DA] font-display text-[0.75rem] font-semibold tabular-nums text-[#293322]">
                    {idx + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>

            <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <a
                href={APP_CONFIG.portals.upReraUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="press-tactile inline-flex min-h-[3rem] items-center justify-center gap-2 rounded-full bg-[#3E4A3D] px-5 py-2.5 text-[0.9375rem] font-semibold text-white hover:bg-[#333E32]"
              >
                <span>{t.officialUpRera}</span>
                <ExternalLink className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
              </a>
              <a
                href={APP_CONFIG.portals.upBhulekhUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="press-tactile inline-flex min-h-[3rem] items-center justify-center gap-2 rounded-full bg-[#EAE7DC] px-5 py-2.5 text-[0.9375rem] font-semibold text-[#3E4A3D] hover:bg-[#E9F5DA]"
              >
                <span>{t.officialUpBhulekh}</span>
                <ExternalLink className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
              </a>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
