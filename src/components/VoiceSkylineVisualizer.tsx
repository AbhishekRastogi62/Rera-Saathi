/**
 * Feature: Signature Talk to Saathi Voice Skyline Visualizer
 *
 * This purely visual component renders the Stitch architectural skyline voice indicator:
 * 8 rounded vertical bars shaped like a quiet city skyline in Sage (#9AA68E), with one
 * warm Blush (#EFD3CE) accent bar. It reacts organically to the existing Gemini Live
 * voice session state (`idle` | `connecting` | `listening` | `speaking`) and live
 * `audioLevel` while honoring `prefers-reduced-motion`.
 *
 * Use Cases:
 * 1. Talk to Saathi Voice Stage: Visual centerpiece above live bilingual captions.
 */

import { motion, useReducedMotion } from 'motion/react';

export type VoiceSkylineStatus = 'idle' | 'connecting' | 'listening' | 'speaking';

interface VoiceSkylineVisualizerProps {
  /** Existing live voice session status from useLiveVoiceSession. */
  status: VoiceSkylineStatus;
  /** Existing normalized microphone audio level (0..1). */
  audioLevel: number;
}

const SKYLINE_BARS = [
  { base: 24, active: 36, blush: false },
  { base: 44, active: 62, blush: false },
  { base: 72, active: 92, blush: false },
  { base: 52, active: 78, blush: true },
  { base: 86, active: 104, blush: false },
  { base: 64, active: 84, blush: false },
  { base: 40, active: 58, blush: false },
  { base: 22, active: 34, blush: false },
];

/**
 * Renders the 8-bar Sage & Blush skyline visualizer driven by existing live voice state.
 *
 * @param props - Current voice status and real-time audio level.
 * @returns Animated skyline bar cluster.
 */
export function VoiceSkylineVisualizer({ status, audioLevel }: VoiceSkylineVisualizerProps) {
  const prefersReducedMotion = useReducedMotion();
  const isAnimatedState = status === 'listening' || status === 'speaking';
  const clampedLevel = Math.min(1, Math.max(0, audioLevel));

  return (
    <div
      aria-hidden="true"
      className="flex h-[7.25rem] items-end justify-center gap-2.5 px-2"
    >
      {SKYLINE_BARS.map((bar, index) => {
        const listeningHeight = Math.round(
          bar.base + (bar.active - bar.base) * (0.25 + clampedLevel * 0.85)
        );
        const shouldPulseListening = status === 'listening' && clampedLevel < 0.08;

        return (
          <motion.span
            key={index}
            animate={
              prefersReducedMotion || !isAnimatedState
                ? { height: bar.base, opacity: isAnimatedState ? 1 : 0.78 }
                : status === 'speaking'
                  ? {
                      height: [bar.base, bar.active, Math.round(bar.base * 0.78), bar.active],
                      opacity: 1,
                    }
                  : shouldPulseListening
                    ? {
                        height: [bar.base, Math.round((bar.base + bar.active) / 2), bar.base],
                        opacity: 1,
                      }
                    : {
                        height: listeningHeight,
                        opacity: 1,
                      }
            }
            transition={
              prefersReducedMotion
                ? { duration: 0 }
                : status === 'speaking' || shouldPulseListening
                  ? {
                      duration: 1.05 + (index % 3) * 0.14,
                      repeat: Infinity,
                      ease: 'easeInOut',
                      delay: index * 0.06,
                    }
                  : { duration: 0.14, ease: 'easeOut' }
            }
            className={`w-[0.55rem] rounded-full ${
              bar.blush ? 'bg-[#EFD3CE]' : isAnimatedState ? 'bg-[#3E4A3D]' : 'bg-[#9AA68E]'
            }`}
            style={{ height: `${bar.base}px` }}
          />
        );
      })}
    </div>
  );
}
