/**
 * Feature: Talk to Saathi — Live Voice & Grounded Text Consultation Screen (Final Stitch Layout)
 *
 * Preserves 100% of Feature 1 logic (Gemini Live API two-way voice via useLiveVoiceSession,
 * live bilingual captions, mic-denied recovery, sample questions, and Search-grounded text
 * fallback with source citations) while matching Stitch Screens 4 (Mobile) & 4b (Desktop):
 * - Skyline banner at top (`SkylineHeader variant="page"`) with overlapping `-mt-10` Voice
 *   Skyline card below.
 * - PC (>=1200px): 2-column layout — Left (`col-span-8`) houses the white Voice Skyline
 *   visualizer card, live bilingual conversation transcript, and frosted pill input composer;
 *   Right (`col-span-4`) houses the "Try Asking / Common buyer questions" clickable card.
 *
 * Use Cases:
 * 1. Voice-First Buyers: Speak naturally in Hindi, Hinglish, or English with real-time captions.
 * 2. Silent / Denied-Mic Usage: Tap a common buyer question or type directly for grounded answers.
 */

import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { AlertCircle, Loader2, Mic, MicOff, Send, Volume2 } from 'lucide-react';
import { APP_CONFIG } from '../config/appConfig';
import { useLiveVoiceSession } from '../hooks/useLiveVoiceSession';
import type { TranslationBundle } from '../i18n/translations';
import { requestSaathiTextReply } from '../services/reraApiClient';
import type { AppLanguage, SaathiMessage } from '../types/rera';
import { logFunctionCall } from '../utils/logger';
import { SkylineHeader } from './SkylineHeader';
import { SourceLinksList } from './SourceLinksList';
import { VoiceSkylineVisualizer } from './VoiceSkylineVisualizer';

interface TalkToSaathiScreenProps {
  language: AppLanguage;
  t: TranslationBundle;
}

/**
 * Renders the final Stitch Talk to Saathi screen with skyline banner, overlapping Voice
 * Skyline card, live transcript, frosted composer, and desktop "Try Asking" sidebar.
 *
 * @param props - Active language and bilingual translations.
 * @returns Talk to Saathi screen element.
 */
export function TalkToSaathiScreen({ language, t }: TalkToSaathiScreenProps) {
  const prefersReducedMotion = useReducedMotion();
  const [messages, setMessages] = useState<SaathiMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [isSendingText, setIsSendingText] = useState(false);
  const [textError, setTextError] = useState<string | null>(null);

  const liveUserDraftIdRef = useRef<string | null>(null);
  const liveSaathiDraftIdRef = useRef<string | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  const appendLiveCaption = useCallback(
    (role: 'user' | 'saathi', chunk: string) => {
      const refObj = role === 'user' ? liveUserDraftIdRef : liveSaathiDraftIdRef;
      const otherRef = role === 'user' ? liveSaathiDraftIdRef : liveUserDraftIdRef;
      otherRef.current = null;

      setMessages((prev) => {
        if (refObj.current) {
          const idx = prev.findIndex((m) => m.id === refObj.current);
          if (idx !== -1) {
            const updated = [...prev];
            updated[idx] = {
              ...updated[idx],
              text: `${updated[idx].text}${chunk}`,
            };
            return updated;
          }
        }
        const nextId = `live-${role}-${Date.now()}`;
        refObj.current = nextId;
        return [
          ...prev,
          {
            id: nextId,
            role,
            text: chunk.trimStart(),
            mode: 'voice',
            timestamp: new Date().toISOString(),
          },
        ];
      });
    },
    []
  );

  const handleTurnComplete = useCallback(() => {
    liveUserDraftIdRef.current = null;
    liveSaathiDraftIdRef.current = null;
  }, []);

  const voice = useLiveVoiceSession(language, {
    onUserTranscript: (text) => appendLiveCaption('user', text),
    onSaathiTranscript: (text) => appendLiveCaption('saathi', text),
    onTurnComplete: handleTurnComplete,
  });

  useEffect(() => {
    if (messages.length > 0 || isSendingText) {
      scrollEndRef.current?.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth' });
    }
  }, [messages, isSendingText, prefersReducedMotion]);

  /**
   * Starts or stops the two-way Gemini Live voice conversation on explicit user tap.
   */
  const handleMicToggle = () => {
    logFunctionCall('TalkToSaathiScreen.handleMicToggle', { currentStatus: voice.status });
    setTextError(null);
    if (voice.status === 'idle') {
      voice.startVoiceSession();
    } else {
      voice.stopVoiceSession();
    }
  };

  /**
   * Submits a typed question via active Live session or grounded REST API fallback.
   */
  const submitQuestion = async (questionText: string) => {
    const trimmed = questionText.trim();
    logFunctionCall('TalkToSaathiScreen.submitQuestion', {
      questionLength: trimmed.length,
      voiceStatus: voice.status,
    });
    if (!trimmed || isSendingText) return;

    setTextError(null);
    setDraft('');

    const userMsg: SaathiMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: trimmed,
      mode: 'text',
      timestamp: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);

    if (voice.status === 'listening' || voice.status === 'speaking') {
      const sent = voice.sendTextToLiveSession(trimmed);
      if (sent) return;
    }

    setIsSendingText(true);
    try {
      const history = messages.slice(-6).map((m) => ({ role: m.role, text: m.text }));
      const response = await requestSaathiTextReply({
        question: trimmed,
        history,
        language,
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `saathi-${Date.now()}`,
          role: 'saathi',
          text: response.reply,
          mode: 'text',
          sources: response.sources,
          timestamp: new Date().toISOString(),
        },
      ]);
    } catch (err) {
      setTextError(err instanceof Error ? err.message : t.common.errorTitle);
    } finally {
      setIsSendingText(false);
    }
  };

  /**
   * Handles form submit for the typed question input bar.
   */
  const handleFormSubmit = (event: FormEvent) => {
    event.preventDefault();
    void submitQuestion(draft);
  };

  const isVoiceActive = voice.status !== 'idle';
  const micStatusText =
    voice.status === 'connecting'
      ? t.voice.connecting
      : voice.status === 'listening'
        ? t.voice.listening
        : voice.status === 'speaking'
          ? t.voice.speaking
          : t.voice.ready;

  return (
    <div className="w-full">
      {/* Full-Bleed Skyline Banner */}
      <SkylineHeader variant="page">
        <div className="min-w-0 max-w-2xl">
          <h1 className="saathi-wrap-anywhere font-display text-[2rem] font-bold leading-[1.12] tracking-[-0.025em] text-[#3E4A3D] desktop:text-[2.75rem] desktop:font-light">
            {t.voice.title}
          </h1>
          <p className="saathi-wrap-anywhere mt-2 text-[0.9375rem] font-medium leading-[1.55] text-[#2B2F2A]/85 sm:text-[1rem]">
            {t.voice.subtitle}
          </p>
        </div>
      </SkylineHeader>

      {/* Main Content overlapping bottom of Skyline (-mt-10 = 40px) */}
      <div className="saathi-container relative z-20 -mt-10 px-6 pb-8 desktop:px-8">
        <div className="grid grid-cols-1 gap-7 desktop:grid-cols-12 desktop:items-start">
          {/* LEFT COLUMN (col-span-8 on PC): Voice Skyline Card + Transcript + Composer */}
          <div className="min-w-0 space-y-5 desktop:col-span-8">
            {/* Overlapping White Voice Skyline Visualizer Card (Stitch 4 & 4b) */}
            <section className="saathi-card flex flex-col items-center p-8 text-center">
              <span
                role="status"
                aria-live="polite"
                className="inline-flex items-center gap-2 rounded-full bg-[#E6EFE4] px-3.5 py-1 text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-[#1D361C]"
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    isVoiceActive && !prefersReducedMotion
                      ? 'animate-pulse bg-[#5E7A5A]'
                      : isVoiceActive
                        ? 'bg-[#5E7A5A]'
                        : 'bg-[#9AA68E]'
                  }`}
                  aria-hidden="true"
                />
                <span>{micStatusText}</span>
              </span>

              <div className="mt-6">
                <VoiceSkylineVisualizer status={voice.status} audioLevel={voice.audioLevel} />
              </div>

              <motion.button
                type="button"
                onClick={handleMicToggle}
                whileTap={prefersReducedMotion ? undefined : { scale: APP_CONFIG.motion.tapScale }}
                aria-label={isVoiceActive ? t.voice.tapToStop : t.voice.tapToSpeak}
                aria-pressed={isVoiceActive}
                className={`press-tactile mt-8 inline-flex min-h-[3.125rem] items-center justify-center gap-2.5 rounded-full px-7 text-[0.9375rem] font-semibold text-white shadow-[0_12px_28px_-8px_rgba(62,74,61,0.38)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#3E4A3D] ${
                  isVoiceActive
                    ? 'bg-[#B5655F] hover:bg-[#9E534E]'
                    : 'bg-[#3E4A3D] hover:bg-[#333E32]'
                }`}
              >
                {voice.status === 'connecting' ? (
                  <Loader2 className="h-5 w-5 animate-spin" strokeWidth={1.6} aria-hidden="true" />
                ) : voice.status === 'speaking' ? (
                  <Volume2 className="h-5 w-5" strokeWidth={1.6} aria-hidden="true" />
                ) : isVoiceActive ? (
                  <MicOff className="h-5 w-5" strokeWidth={1.6} aria-hidden="true" />
                ) : (
                  <Mic className="h-5 w-5" strokeWidth={1.6} aria-hidden="true" />
                )}
                <span>{isVoiceActive ? t.voice.tapToStop : t.voice.tapToSpeak}</span>
              </motion.button>

              {/* Friendly Microphone Permission Denied Recovery */}
              {voice.micDenied && (
                <div
                  role="alert"
                  className="mt-5 w-full rounded-[20px] bg-[#FAF1E1] p-4 text-left text-[#422C00]"
                >
                  <p className="font-display text-[0.9375rem] font-semibold">
                    {t.voice.micDeniedTitle}
                  </p>
                  <p className="mt-1 text-[0.875rem] leading-[1.5] text-[#422C00]/85">
                    {t.voice.micDeniedBody}
                  </p>
                </div>
              )}

              {/* Voice / Network Error Feedback */}
              {(voice.errorMessage || textError) && (
                <div
                  role="alert"
                  className="mt-5 flex w-full items-start gap-2.5 rounded-[20px] bg-[#F9E9E7] p-4 text-left text-[#581C1A]"
                >
                  <AlertCircle
                    className="mt-0.5 h-5 w-5 shrink-0 text-[#B5655F]"
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                  <p className="text-[0.875rem] leading-[1.5]">{voice.errorMessage || textError}</p>
                </div>
              )}
            </section>

            {/* Live Captions & Conversation Transcript */}
            <section aria-label={t.voice.captionsTitle} className="space-y-4">
              {messages.length === 0 && !isSendingText ? (
                <div className="rounded-[24px] bg-[#EAE7DC]/80 p-5 text-[0.9375rem] leading-[1.55] text-[#5E5F5B]">
                  {t.voice.emptyCaptions}
                </div>
              ) : (
                <div className="space-y-4">
                  {messages.map((msg) => {
                    const isUser = msg.role === 'user';
                    return (
                      <motion.div
                        key={msg.id}
                        initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
                        animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
                        transition={
                          prefersReducedMotion
                            ? APP_CONFIG.motion.reducedFade
                            : APP_CONFIG.motion.screenSpring
                        }
                        className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                      >
                        <div
                          className={`max-w-[90%] rounded-[24px] px-5 py-4 text-[0.9375rem] leading-[1.55] sm:max-w-[82%] ${
                            isUser
                              ? 'bg-[#EAE7DC] text-[#2B2F2A]'
                              : 'saathi-card bg-white text-[#2B2F2A]'
                          }`}
                        >
                          <p className="saathi-label mb-1.5 text-[0.625rem]">
                            {isUser ? 'YOU ASKED' : 'SAATHI GUIDANCE'}
                          </p>
                          <p className="saathi-wrap-anywhere whitespace-pre-wrap">{msg.text}</p>
                          {!isUser && msg.sources && msg.sources.length > 0 && (
                            <SourceLinksList
                              sources={msg.sources}
                              heading={t.voice.sourcesLabel}
                              compact
                            />
                          )}
                        </div>
                      </motion.div>
                    );
                  })}

                  {isSendingText && (
                    <div className="flex justify-start">
                      <div className="saathi-card inline-flex items-center gap-2.5 px-5 py-3.5 text-[0.9375rem] text-[#5E5F5B]">
                        <Loader2 className="h-4 w-4 animate-spin text-[#3E4A3D]" strokeWidth={1.75} aria-hidden="true" />
                        <span>{t.common.loadingPleaseWait}</span>
                      </div>
                    </div>
                  )}
                  <div ref={scrollEndRef} />
                </div>
              )}
            </section>

            {/* Frosted Pill Typing Composer (Matches Stitch 4 & 4b) */}
            <form
              onSubmit={handleFormSubmit}
              className="saathi-card flex items-center gap-2 rounded-full bg-white p-1.5 pl-4"
            >
              <label htmlFor="saathi-text-input" className="sr-only">
                {t.voice.typePlaceholder}
              </label>
              <input
                id="saathi-text-input"
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={t.voice.typePlaceholder}
                className="min-h-[2.875rem] min-w-0 flex-1 bg-transparent text-[0.9375rem] text-[#2B2F2A] placeholder:text-[#7A7D76] focus:outline-none"
              />
              <motion.button
                type="button"
                onClick={handleMicToggle}
                whileTap={prefersReducedMotion ? undefined : { scale: APP_CONFIG.motion.tapScale }}
                aria-label={isVoiceActive ? t.voice.endCall : t.voice.tapToSpeak}
                className={`press-tactile flex h-[2.75rem] w-[2.75rem] shrink-0 items-center justify-center rounded-full transition-colors ${
                  isVoiceActive
                    ? 'bg-[#B5655F] text-white'
                    : 'bg-[#EAE7DC] text-[#3E4A3D] hover:bg-[#DDDAD0]'
                }`}
              >
                {isVoiceActive ? (
                  <MicOff className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                ) : (
                  <Mic className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                )}
              </motion.button>
              <motion.button
                type="submit"
                disabled={!draft.trim() || isSendingText}
                whileTap={prefersReducedMotion ? undefined : { scale: APP_CONFIG.motion.tapScale }}
                aria-label={t.voice.sendButton}
                className="press-tactile flex h-[2.75rem] w-[2.75rem] shrink-0 items-center justify-center rounded-full bg-[#3E4A3D] text-white hover:bg-[#333E32] disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3E4A3D]"
              >
                <Send className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
              </motion.button>
            </form>
          </div>

          {/* RIGHT COLUMN (col-span-4 on PC; below composer on Mobile): Try Asking Card (Stitch 4b) */}
          <aside className="saathi-card p-6 desktop:col-span-4">
            <h2 className="saathi-label">{t.voice.tryAsking}</h2>
            <div className="mt-3.5 space-y-2.5">
              {t.voice.sampleQuestions.map((sample) => (
                <motion.button
                  key={sample}
                  type="button"
                  onClick={() => void submitQuestion(sample)}
                  whileTap={
                    prefersReducedMotion ? undefined : { scale: APP_CONFIG.motion.tapScale }
                  }
                  className="press-tactile block w-full rounded-[18px] bg-[#F4F3EE] px-4 py-3.5 text-left text-[0.875rem] font-medium leading-[1.45] text-[#2B2F2A] transition-colors hover:bg-[#E9F5DA] hover:text-[#293322] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3E4A3D]"
                >
                  {sample}
                </motion.button>
              ))}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
