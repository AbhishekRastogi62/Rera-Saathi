/**
 * Feature: Gemini Live API Two-Way Voice React Hook
 *
 * This hook manages the full browser-side real-time voice lifecycle for "Talk to Saathi":
 * 1. Requests microphone permission (`navigator.mediaDevices.getUserMedia`) ONLY when
 *    the user explicitly taps the mic button, surfacing a friendly `micDenied` state if
 *    the user declines or has no microphone.
 * 2. Captures microphone audio and streams 16 kHz 16-bit little-endian PCM chunks over
 *    the WebSocket (`/ws/live`) to our Express Gemini Live bridge.
 * 3. Plays back incoming 24 kHz PCM audio chunks gaplessly using a dedicated 24 kHz
 *    AudioContext and a monotonic `nextStartTimeRef` cursor, cancelling queued playback
 *    immediately if the user interrupts (barge-in).
 * 4. Streams live `inputTranscript` and `outputTranscript` captions onto the screen.
 *
 * Use Cases:
 * 1. Two-Way Hindi / Hinglish / English Voice Conversation with RERA Saathi.
 * 2. Sending a typed text follow-up directly into an active voice session.
 * 3. Clean teardown of AudioContexts, media tracks, and WebSocket on Stop or unmount.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { APP_CONFIG } from '../config/appConfig';
import type { AppLanguage } from '../types/rera';
import {
  base64ToInt16,
  computeAudioLevel,
  encodeMicChunkToBase64Pcm,
  int16PcmToFloat32,
} from '../utils/audioPcm';
import { logFunctionCall } from '../utils/logger';

export type LiveVoiceStatus = 'idle' | 'connecting' | 'listening' | 'speaking';

export interface LiveTranscriptCallbacks {
  onUserTranscript: (text: string) => void;
  onSaathiTranscript: (text: string) => void;
  onTurnComplete: () => void;
}

/**
 * Custom hook providing real-time two-way voice streaming via Gemini Live API.
 *
 * @param language - Active app language ('en' or 'hi') passed to the Live session.
 * @param callbacks - Handlers receiving incremental user/Saathi live captions.
 * @returns Session state, audio level, error/denied flags, and start/stop/sendText actions.
 */
export function useLiveVoiceSession(
  language: AppLanguage,
  callbacks: LiveTranscriptCallbacks
) {
  const [status, setStatus] = useState<LiveVoiceStatus>('idle');
  const [micDenied, setMicDenied] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [audioLevel, setAudioLevel] = useState(0);

  const wsRef = useRef<WebSocket | null>(null);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const outputCtxRef = useRef<AudioContext | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const callbacksRef = useRef<LiveTranscriptCallbacks>(callbacks);
  const statusRef = useRef<LiveVoiceStatus>('idle');

  useEffect(() => {
    callbacksRef.current = callbacks;
  }, [callbacks]);

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  /**
   * Immediately halts all queued 24 kHz AudioBufferSourceNodes (used for barge-in or teardown).
   */
  const clearScheduledPlayback = useCallback(() => {
    for (const src of activeSourcesRef.current) {
      try {
        src.stop();
      } catch {
        // already stopped
      }
    }
    activeSourcesRef.current.clear();
    if (outputCtxRef.current) {
      nextStartTimeRef.current = outputCtxRef.current.currentTime;
    } else {
      nextStartTimeRef.current = 0;
    }
  }, []);

  /**
   * Schedules a single Base64 24 kHz PCM16 audio chunk for gapless playback.
   *
   * @param base64Pcm - Base64 encoded 24 kHz 16-bit little-endian PCM bytes.
   */
  const scheduleOutputAudioChunk = useCallback((base64Pcm: string) => {
    const outCtx = outputCtxRef.current;
    if (!outCtx) return;

    if (outCtx.state === 'suspended') {
      outCtx.resume().catch(() => {});
    }

    const int16 = base64ToInt16(base64Pcm);
    if (int16.length === 0) return;

    const float32 = int16PcmToFloat32(int16);
    const audioBuffer = outCtx.createBuffer(
      1,
      float32.length,
      APP_CONFIG.ai.live.outputSampleRate
    );
    audioBuffer.copyToChannel(float32, 0);

    const source = outCtx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(outCtx.destination);

    const now = outCtx.currentTime;
    const startAt = Math.max(now + 0.015, nextStartTimeRef.current);
    source.start(startAt);
    nextStartTimeRef.current = startAt + audioBuffer.duration;

    activeSourcesRef.current.add(source);
    setStatus('speaking');

    source.onended = () => {
      activeSourcesRef.current.delete(source);
      if (activeSourcesRef.current.size === 0 && statusRef.current === 'speaking') {
        setStatus('listening');
      }
    };
  }, []);

  /**
   * Cleanly closes microphone tracks, AudioContexts, and the WebSocket connection.
   */
  const stopVoiceSession = useCallback(() => {
    logFunctionCall('stopVoiceSession', {});
    clearScheduledPlayback();

    if (processorRef.current) {
      try {
        processorRef.current.disconnect();
      } catch {
        // ignore
      }
      processorRef.current.onaudioprocess = null;
      processorRef.current = null;
    }

    if (mediaStreamRef.current) {
      for (const track of mediaStreamRef.current.getTracks()) {
        track.stop();
      }
      mediaStreamRef.current = null;
    }

    if (inputCtxRef.current) {
      inputCtxRef.current.close().catch(() => {});
      inputCtxRef.current = null;
    }

    if (outputCtxRef.current) {
      outputCtxRef.current.close().catch(() => {});
      outputCtxRef.current = null;
    }

    if (wsRef.current) {
      try {
        if (wsRef.current.readyState === WebSocket.OPEN) {
          wsRef.current.send(JSON.stringify({ type: 'audioEnd' }));
        }
        wsRef.current.close();
      } catch {
        // ignore
      }
      wsRef.current = null;
    }

    setAudioLevel(0);
    setStatus('idle');
  }, [clearScheduledPlayback]);

  /**
   * Requests microphone access on explicit user tap and establishes the Gemini Live WebSocket.
   */
  const startVoiceSession = useCallback(async () => {
    logFunctionCall('startVoiceSession', { language });
    setErrorMessage(null);
    setMicDenied(false);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setMicDenied(true);
      return;
    }

    setStatus('connecting');

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
    } catch (err) {
      const name = err instanceof Error ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'NotFoundError') {
        setMicDenied(true);
      } else {
        setErrorMessage(
          language === 'hi'
            ? 'माइक्रोफ़ोन शुरू नहीं हो सका। आप नीचे लिखकर भी सवाल पूछ सकते हैं।'
            : 'Could not access microphone. You can still type your question below.'
        );
      }
      setStatus('idle');
      return;
    }

    mediaStreamRef.current = stream;

    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const inputCtx = new AudioCtx({ sampleRate: APP_CONFIG.ai.live.inputSampleRate });
      const outputCtx = new AudioCtx({ sampleRate: APP_CONFIG.ai.live.outputSampleRate });
      inputCtxRef.current = inputCtx;
      outputCtxRef.current = outputCtx;
      nextStartTimeRef.current = outputCtx.currentTime;

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}${APP_CONFIG.ai.live.wsPath}?lang=${language}`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      const endUnexpectedly = () => {
        setErrorMessage(
          language === 'hi'
            ? 'वॉइस कनेक्शन बंद हो गया। कृपया फिर शुरू करें या नीचे लिखकर पूछें।'
            : 'The voice connection ended. Please start again or type your question below.'
        );
        stopVoiceSession();
      };

      ws.onopen = () => {
        const source = inputCtx.createMediaStreamSource(stream);
        const processor = inputCtx.createScriptProcessor(4096, 1, 1);
        processorRef.current = processor;

        source.connect(processor);
        processor.connect(inputCtx.destination);

        processor.onaudioprocess = (event: AudioProcessingEvent) => {
          if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
            return;
          }
          const channelData = event.inputBuffer.getChannelData(0);
          setAudioLevel(computeAudioLevel(channelData));
          const b64 = encodeMicChunkToBase64Pcm(
            channelData,
            inputCtx.sampleRate,
            APP_CONFIG.ai.live.inputSampleRate
          );
          wsRef.current.send(JSON.stringify({ type: 'audio', audio: b64 }));
        };
      };

      ws.onmessage = (event: MessageEvent) => {
        let msg: {
          type?: string;
          audio?: string;
          text?: string;
          message?: string;
        };
        try {
          msg = JSON.parse(String(event.data));
        } catch {
          return;
        }

        if (msg.type === 'ready') {
          setStatus('listening');
        } else if (msg.type === 'audio' && msg.audio) {
          scheduleOutputAudioChunk(msg.audio);
        } else if (msg.type === 'interrupted') {
          clearScheduledPlayback();
          setStatus('listening');
        } else if (msg.type === 'inputTranscript' && msg.text) {
          callbacksRef.current.onUserTranscript(msg.text);
        } else if (msg.type === 'outputTranscript' && msg.text) {
          callbacksRef.current.onSaathiTranscript(msg.text);
        } else if (msg.type === 'turnComplete') {
          callbacksRef.current.onTurnComplete();
        } else if (msg.type === 'error') {
          setErrorMessage(
            msg.message || 'Voice connection error. Please try again or type your question.'
          );
          stopVoiceSession();
        } else if (msg.type === 'closed') {
          endUnexpectedly();
        }
      };

      // stopVoiceSession clears wsRef first, so this only runs when the connection drops.
      ws.onclose = () => {
        if (wsRef.current === ws) endUnexpectedly();
      };

      ws.onerror = () => {
        setErrorMessage(
          language === 'hi'
            ? 'वॉइस कनेक्शन टूट गया। कृपया फिर कोशिश करें या नीचे लिखकर पूछें।'
            : 'Voice connection interrupted. Please try again or type your question below.'
        );
        stopVoiceSession();
      };
    } catch {
      setErrorMessage(
        language === 'hi'
          ? 'ऑडियो शुरू नहीं हो सका। कृपया नीचे लिखकर पूछें।'
          : 'Audio session could not start. You can type your question below.'
      );
      stopVoiceSession();
    }
  }, [language, clearScheduledPlayback, scheduleOutputAudioChunk, stopVoiceSession]);

  /**
   * Sends a typed message directly into an active Gemini Live session if connected.
   *
   * @param text - Typed prompt from the user.
   * @returns True if sent via the open Live WebSocket, false otherwise.
   */
  const sendTextToLiveSession = useCallback((text: string): boolean => {
    logFunctionCall('sendTextToLiveSession', { textLength: text.length });
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'text', text }));
      return true;
    }
    return false;
  }, []);

  useEffect(() => {
    return () => {
      stopVoiceSession();
    };
  }, [stopVoiceSession]);

  return {
    status,
    micDenied,
    errorMessage,
    audioLevel,
    startVoiceSession,
    stopVoiceSession,
    sendTextToLiveSession,
    clearError: () => setErrorMessage(null),
  };
}
