/**
 * Feature: Gemini Live API Two-Way Voice WebSocket Bridge
 *
 * This server-side module bridges browser WebSocket connections at `/ws/live` to
 * Google's Gemini Live API (`gemini-4-live`) via the dedicated module-scope `liveAi`
 * (`v1beta`) client. It supports natural, low-latency bidirectional Hindi, Hinglish,
 * and English voice conversations for RERA Saathi, complete with live input/output
 * captions (`inputAudioTranscription` and `outputAudioTranscription`), barge-in
 * interruption signals, and optional typed messages injected into the live session.
 *
 * Use Cases:
 * 1. Hands-Free Voice Consultation: Families tap the big green mic button and ask
 *    questions aloud like "Kya Gaur City 2 ka RERA approval hai?".
 * 2. Live On-Screen Captions: Stream both recognized user speech and Saathi's spoken
 *    response text to the browser so Tier 2/3 buyers and NRIs can read along.
 * 3. Safe Server-Side Secret Handling: Keep GEMINI_API_KEY strictly on the server
 *    while streaming 16 kHz PCM input and 24 kHz PCM audio responses over WebSocket.
 */

import { type LiveServerMessage, Modality } from '@google/genai';
import type { Server as HttpServer } from 'node:http';
import { type RawData, WebSocket, WebSocketServer } from 'ws';
import { APP_CONFIG } from '../../src/config/appConfig.ts';
import { getLanguageConfig, normalizeAppLanguage } from '../../src/config/languages.ts';
import type { AppLanguage } from '../../src/types/rera.ts';
import { logFunctionCall, logGenAICall } from '../../src/utils/logger.ts';
import { allowVoiceSession } from './usageLimits.ts';
import { formatGeminiError, getGeminiLiveClient, getLiveVoiceModel } from './geminiClient.ts';

/**
 * Builds the multilingual system instruction tailored for natural spoken voice guidance.
 *
 * @param language - Initial preferred UI language.
 * @returns Spoken-friendly system instruction for Gemini Live.
 */
function buildLiveSystemInstruction(language: AppLanguage): string {
  const langMeta = getLanguageConfig(language);
  const defaultLangNote =
    language === 'en'
      ? 'Match the user’s language automatically — speak natural Hindi, Hinglish, English, or any Indian language they speak.'
      : `Start warm and friendly in simple ${langMeta.englishName} (${langMeta.nativeName}), and match whatever language the user speaks naturally.`;

  return [
    'You are Saathi, the warm, calm, trustworthy voice advisor for RERA Saathi — helping Indian home buyers, NRIs, and families check whether a property in India is safe before paying money.',
    defaultLangNote,
    'Speak concisely in natural conversational sentences (2 to 4 sentences per turn) without markdown symbols or bullet formatting.',
    'Help buyers understand state RERA registration checks, delayed possession rights, builder-buyer agreement red flags, and land record verification for plots.',
    'If asked about a specific project or builder, share what you know honestly and remind them they can also use the Check a Project card for a verified Trust Score & PDF report, and always verify on their state RERA portal before paying.',
  ].join(' ');
}

/**
 * Safely sends a JSON message over an open WebSocket connection.
 *
 * @param ws - Target client WebSocket.
 * @param payload - Serializable object to transmit.
 */
function sendJsonSafe(ws: WebSocket, payload: Record<string, unknown>): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

/**
 * Attaches the `/ws/live` WebSocketServer to the Express HTTP server for Gemini Live voice sessions.
 *
 * @param httpServer - Node HTTP server wrapping the Express app.
 * @returns Configured WebSocketServer instance.
 */
export function attachGeminiLiveWebSocketServer(httpServer: HttpServer): WebSocketServer {
  logFunctionCall('attachGeminiLiveWebSocketServer', {
    wsPath: APP_CONFIG.ai.live.wsPath,
    model: getLiveVoiceModel(),
  });

  const wss = new WebSocketServer({
    server: httpServer,
    path: APP_CONFIG.ai.live.wsPath,
  });

  wss.on('connection', async (clientWs, req) => {
    const reqUrl = new URL(req.url ?? APP_CONFIG.ai.live.wsPath, 'http://localhost');
    const language = normalizeAppLanguage(reqUrl.searchParams.get('lang'));

    logFunctionCall('liveWs.connection', { language });

    // Cloud Run appends the real client address as the last X-Forwarded-For entry.
    const forwarded = String(req.headers['x-forwarded-for'] ?? '').split(',').pop()?.trim();
    if (!allowVoiceSession(forwarded || req.socket.remoteAddress || 'unknown')) {
      sendJsonSafe(clientWs, {
        type: 'error',
        message:
          language === 'hi'
            ? 'वॉइस की सीमा पूरी हो गई है। कृपया नीचे लिखकर सवाल पूछें।'
            : 'The voice limit has been reached. Please type your question below.',
      });
      clientWs.close();
      return;
    }

    const systemInstruction = buildLiveSystemInstruction(language);
    const liveConfig = {
      responseModalities: [Modality.AUDIO],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: {
            voiceName: APP_CONFIG.ai.live.voiceName,
          },
        },
      },
      inputAudioTranscription: {},
      outputAudioTranscription: {},
      systemInstruction,
    };

    logGenAICall({
      operation: 'live.connect',
      model: getLiveVoiceModel(),
      prompt: '[LIVE_AUDIO_SESSION_START]',
      systemInstruction,
      config: {
        apiVersion: APP_CONFIG.ai.live.apiVersion,
        responseModalities: ['AUDIO'],
        voiceName: APP_CONFIG.ai.live.voiceName,
        inputAudioTranscription: true,
        outputAudioTranscription: true,
      },
    });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let liveSession: any = null;
    let isClosed = false;
    const maxDurationTimer = setTimeout(() => {
      sendJsonSafe(clientWs, {
        type: 'error',
        message:
          language === 'hi'
            ? 'यह वॉइस सत्र 5 मिनट की सीमा पर समाप्त हुआ। जारी रखने के लिए फिर से शुरू करें।'
            : 'This voice session ended at the 5-minute limit. Start again to continue.',
      });
      clientWs.close();
    }, APP_CONFIG.limits.voiceSessionMaxMs);

    const sessionPromise = (async () => {
      try {
        const liveAi = getGeminiLiveClient();
        const session = await liveAi.live.connect({
          model: getLiveVoiceModel(),
          config: liveConfig,
          callbacks: {
            onopen: () => {
              sendJsonSafe(clientWs, { type: 'ready' });
            },
            onmessage: (message: LiveServerMessage) => {
              const content = message.serverContent;
              if (!content) return;

              if (content.interrupted) {
                sendJsonSafe(clientWs, { type: 'interrupted' });
              }

              if (content.inputTranscription?.text) {
                logGenAICall({
                  operation: 'live.inputTranscription',
                  model: getLiveVoiceModel(),
                  prompt: content.inputTranscription.text,
                });
                sendJsonSafe(clientWs, {
                  type: 'inputTranscript',
                  text: content.inputTranscription.text,
                });
              }

              if (content.outputTranscription?.text) {
                logGenAICall({
                  operation: 'live.outputTranscription',
                  model: getLiveVoiceModel(),
                  prompt: '[LIVE_MODEL_TURN]',
                  output: content.outputTranscription.text,
                });
                sendJsonSafe(clientWs, {
                  type: 'outputTranscript',
                  text: content.outputTranscription.text,
                });
              }

              for (const part of content.modelTurn?.parts ?? []) {
                if (part.inlineData?.data) {
                  sendJsonSafe(clientWs, {
                    type: 'audio',
                    audio: part.inlineData.data,
                  });
                }
              }

              if (content.turnComplete) {
                sendJsonSafe(clientWs, { type: 'turnComplete' });
              }
            },
            onerror: (err: unknown) => {
              const friendly = formatGeminiError(err);
              logGenAICall({
                operation: 'live.error',
                model: getLiveVoiceModel(),
                prompt: '[LIVE_SESSION_ERROR]',
                error: friendly,
              });
              sendJsonSafe(clientWs, { type: 'error', message: friendly });
            },
            onclose: (event) => {
              if (!isClosed) {
                console.warn('[WARN][LIVE] Gemini closed the session', event?.code, event?.reason);
                sendJsonSafe(clientWs, { type: 'closed' });
                clientWs.close();
              }
            },
          },
        });

        liveSession = session;
        if (isClosed) {
          session.close();
          return null;
        }
        return session;
      } catch (error) {
        const friendly = formatGeminiError(error);
        logGenAICall({
          operation: 'live.connect.failed',
          model: getLiveVoiceModel(),
          prompt: '[LIVE_AUDIO_SESSION_START]',
          error: friendly,
        });
        sendJsonSafe(clientWs, { type: 'error', message: friendly });
        return null;
      }
    })();

    clientWs.on('message', (raw: RawData) => {
      let parsed: { type?: string; audio?: string; text?: string };
      try {
        parsed = JSON.parse(raw.toString());
      } catch {
        return;
      }

      sessionPromise.then((session) => {
        if (!session || isClosed) return;
        try {
          if (parsed.type === 'audio' && typeof parsed.audio === 'string') {
            session.sendRealtimeInput({
              audio: {
                data: parsed.audio,
                mimeType: `audio/pcm;rate=${APP_CONFIG.ai.live.inputSampleRate}`,
              },
            });
          } else if (parsed.type === 'text' && typeof parsed.text === 'string' && parsed.text.trim()) {
            logGenAICall({
              operation: 'live.sendText',
              model: getLiveVoiceModel(),
              prompt: parsed.text.trim(),
            });
            session.sendRealtimeInput({ text: parsed.text.trim() });
          } else if (parsed.type === 'audioEnd') {
            session.sendRealtimeInput({ audioStreamEnd: true });
          }
        } catch (err) {
          sendJsonSafe(clientWs, { type: 'error', message: formatGeminiError(err) });
        }
      });
    });

    clientWs.on('close', () => {
      logFunctionCall('liveWs.close', {});
      clearTimeout(maxDurationTimer);
      isClosed = true;
      if (liveSession) {
        try {
          liveSession.close();
        } catch {
          // ignore close errors
        }
      }
    });
  });

  return wss;
}
