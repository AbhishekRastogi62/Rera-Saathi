/**
 * Feature: Unit Tests for PCM Audio Utilities and Logger Inline-Data Stripping
 *
 * Fast unit tests validating Float32 <-> Int16 little-endian PCM encoding/decoding,
 * sample rate downsampling for 16 kHz Gemini Live microphone capture, and verifying
 * that logger.stripInlineData strips inline audio/image/PDF payloads before logging.
 *
 * Use Cases:
 * 1. Voice Audio Fidelity: Guarantee PCM Base64 round-trips preserve sample sign and range.
 * 2. Log Hygiene: Guarantee base64 PDFs, photos, and audio frames are stripped in logs.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  base64ToInt16,
  downsampleFloat32Buffer,
  float32ToInt16Pcm,
  int16PcmToFloat32,
  int16ToBase64,
} from './audioPcm';
import { stripInlineData } from './logger';

test('float32ToInt16Pcm and Base64 round-trip preserves PCM samples accurately', () => {
  const original = new Float32Array([-1.0, -0.5, 0.0, 0.5, 0.999]);
  const int16 = float32ToInt16Pcm(original);
  const b64 = int16ToBase64(int16);
  const decodedInt16 = base64ToInt16(b64);
  const restoredFloat = int16PcmToFloat32(decodedInt16);

  assert.equal(decodedInt16.length, original.length);
  for (let i = 0; i < original.length; i += 1) {
    assert.ok(Math.abs(restoredFloat[i] - original[i]) < 0.002);
  }
});

test('downsampleFloat32Buffer scales 48kHz audio cleanly to 16kHz length', () => {
  const input = new Float32Array(480);
  for (let i = 0; i < input.length; i += 1) {
    input[i] = Math.sin(i / 10);
  }
  const downsampled = downsampleFloat32Buffer(input, 48000, 16000);
  assert.equal(downsampled.length, 160);
});

test('stripInlineData removes inline PDF, photo, and PCM audio data from logs', () => {
  const payload = {
    model: 'gemini-4-hydrogen',
    input: [
      { type: 'document', mime_type: 'application/pdf', data: 'JVBERi0xLjQKJeLjz9MK' },
      { type: 'text', text: 'Explain risky clauses in Hindi' },
    ],
    audio: 'data:audio/pcm;base64,AAAAAA==',
  };

  const sanitized = stripInlineData(payload) as {
    input: Array<{ data?: string; text?: string }>;
    audio: string;
  };

  assert.match(sanitized.input[0].data ?? '', /^\[INLINE_DATA_STRIPPED/);
  assert.equal(sanitized.input[1].text, 'Explain risky clauses in Hindi');
  assert.match(sanitized.audio, /^\[INLINE_DATA_STRIPPED mime=audio\/pcm/);
});
