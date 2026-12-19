/**
 * Feature: Raw 16-bit PCM Audio Encoding & Decoding for Gemini Live API
 *
 * This pure utility module converts browser Web Audio Float32 samples into 16-bit
 * signed little-endian PCM Base64 chunks (at 16 kHz for microphone input) and decodes
 * incoming 24 kHz Gemini Live API PCM Base64 chunks back into Float32 audio buffers
 * for gapless AudioBufferSourceNode playback.
 *
 * Use Cases:
 * 1. Microphone Streaming (16 kHz): Convert captured browser audio frames to Base64
 *    PCM before forwarding over the WebSocket to the server's Gemini Live session.
 * 2. Sample Rate Normalization: Downsample microphone audio when a device ignores the
 *    requested 16 kHz AudioContext sample rate.
 * 3. Gapless Voice Playback (24 kHz): Decode Gemini Live audio parts into Float32
 *    samples without calling AudioContext.decodeAudioData() on raw PCM streams.
 */

import { logFunctionCall } from './logger';

/**
 * Downsamples a mono Float32 PCM buffer from a source sample rate to a target sample rate
 * using linear interpolation.
 *
 * @param input - Mono Float32Array samples in [-1, 1].
 * @param inputSampleRate - Original AudioContext sample rate (e.g., 44100 or 48000).
 * @param targetSampleRate - Desired sample rate (e.g., 16000 for Gemini Live input).
 * @returns Resampled Float32Array.
 */
export function downsampleFloat32Buffer(
  input: Float32Array,
  inputSampleRate: number,
  targetSampleRate: number
): Float32Array {
  if (inputSampleRate === targetSampleRate || input.length === 0) {
    return input;
  }
  const ratio = inputSampleRate / targetSampleRate;
  const outputLength = Math.max(1, Math.round(input.length / ratio));
  const output = new Float32Array(outputLength);

  for (let i = 0; i < outputLength; i += 1) {
    const srcIndex = i * ratio;
    const low = Math.floor(srcIndex);
    const high = Math.min(low + 1, input.length - 1);
    const weight = srcIndex - low;
    output[i] = input[low] * (1 - weight) + input[high] * weight;
  }
  return output;
}

/**
 * Converts normalized Float32 audio samples [-1.0, 1.0] into signed 16-bit little-endian PCM.
 *
 * @param floatSamples - Mono Float32Array audio frame.
 * @returns Int16Array of clamped 16-bit PCM samples.
 */
export function float32ToInt16Pcm(floatSamples: Float32Array): Int16Array {
  const output = new Int16Array(floatSamples.length);
  for (let i = 0; i < floatSamples.length; i += 1) {
    const clamped = Math.max(-1, Math.min(1, floatSamples[i]));
    output[i] = clamped < 0 ? Math.round(clamped * 0x8000) : Math.round(clamped * 0x7fff);
  }
  return output;
}

/**
 * Converts signed 16-bit PCM samples back into normalized Float32 samples [-1.0, 1.0].
 *
 * @param pcmSamples - Int16Array decoded from Gemini Live audio output.
 * @returns Float32Array backed by an ArrayBuffer suitable for AudioBuffer.copyToChannel().
 */
export function int16PcmToFloat32(pcmSamples: Int16Array): Float32Array<ArrayBuffer> {
  const output = new Float32Array(new ArrayBuffer(pcmSamples.length * 4));
  for (let i = 0; i < pcmSamples.length; i += 1) {
    output[i] = pcmSamples[i] / 0x8000;
  }
  return output;
}

/**
 * Encodes an Int16Array (little-endian) into a Base64 string usable in browser and Node.
 *
 * @param pcmSamples - Signed 16-bit PCM buffer.
 * @returns Base64 encoded string representing the raw little-endian bytes.
 */
export function int16ToBase64(pcmSamples: Int16Array): string {
  const bytes = new Uint8Array(
    pcmSamples.buffer,
    pcmSamples.byteOffset,
    pcmSamples.byteLength
  );
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

/**
 * Decodes a Base64 string of raw little-endian 16-bit PCM bytes back into an Int16Array.
 *
 * @param base64 - Base64 audio chunk received from Gemini Live API.
 * @returns Int16Array of signed 16-bit PCM samples.
 */
export function base64ToInt16(base64: string): Int16Array {
  let bytes: Uint8Array;
  if (typeof Buffer !== 'undefined') {
    const buf = Buffer.from(base64, 'base64');
    bytes = new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
  } else {
    const binary = atob(base64);
    bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
  }
  const sampleCount = Math.floor(bytes.byteLength / 2);
  const view = new DataView(bytes.buffer, bytes.byteOffset, sampleCount * 2);
  const result = new Int16Array(sampleCount);
  for (let i = 0; i < sampleCount; i += 1) {
    result[i] = view.getInt16(i * 2, true);
  }
  return result;
}

/**
 * Encodes a browser Float32 audio chunk (with optional resampling) straight to Base64 PCM16.
 *
 * @param floatSamples - Captured microphone Float32Array samples.
 * @param sourceSampleRate - Actual AudioContext sample rate.
 * @param targetSampleRate - Target sample rate (16000 Hz for Gemini Live).
 * @returns Base64 encoded 16-bit little-endian PCM audio string.
 */
export function encodeMicChunkToBase64Pcm(
  floatSamples: Float32Array,
  sourceSampleRate: number,
  targetSampleRate: number
): string {
  const resampled = downsampleFloat32Buffer(floatSamples, sourceSampleRate, targetSampleRate);
  const int16 = float32ToInt16Pcm(resampled);
  return int16ToBase64(int16);
}

/**
 * Computes normalized RMS loudness [0..1] for subtle voice waveform feedback without heavy CPU.
 *
 * @param floatSamples - Mono audio frame.
 * @returns Normalized volume level between 0 and 1.
 */
export function computeAudioLevel(floatSamples: Float32Array): number {
  logFunctionCall('computeAudioLevel', { sampleCount: floatSamples.length });
  if (floatSamples.length === 0) return 0;
  let sumSquares = 0;
  for (let i = 0; i < floatSamples.length; i += 1) {
    sumSquares += floatSamples[i] * floatSamples[i];
  }
  return Math.min(1, Math.sqrt(sumSquares / floatSamples.length) * 3.2);
}
