/**
 * Feature: Grounding Link Resolver
 *
 * Gemini on Vertex AI returns Google Search sources as `vertexaisearch.cloud.google.com`
 * redirect links. This module replaces them with the real page addresses, so visitors see
 * the true website and the trust score can judge whether a source is official.
 */

import type { GroundedSource } from '../../src/types/rera.ts';

const REDIRECT_LINK =
  /https:\/\/vertexaisearch\.cloud\.google\.com\/grounding-api-redirect\/[A-Za-z0-9_\-=]+/g;
const RESOLVE_TIMEOUT_MS = 5000;

/**
 * Reads the redirect target without visiting the target page itself.
 */
async function resolveRedirect(url: string): Promise<string | null> {
  try {
    const response = await fetch(url, {
      redirect: 'manual',
      signal: AbortSignal.timeout(RESOLVE_TIMEOUT_MS),
    });
    const location = response.headers.get('location') ?? '';
    return /^https?:\/\//i.test(location) ? location : null;
  } catch {
    return null;
  }
}

/**
 * Replaces Google redirect links in model text and sources with the real addresses.
 * A link that cannot be resolved is left unchanged.
 */
export async function resolveGroundingLinks(
  outputText: string,
  sources: GroundedSource[],
  resolve: (url: string) => Promise<string | null> = resolveRedirect
): Promise<{ outputText: string; sources: GroundedSource[] }> {
  const links = new Set(outputText.match(REDIRECT_LINK) ?? []);
  for (const source of sources) {
    for (const link of source.url.match(REDIRECT_LINK) ?? []) links.add(link);
  }
  if (links.size === 0) return { outputText, sources };

  const resolved = new Map<string, string>();
  await Promise.all(
    Array.from(links, async (link) => {
      const target = await resolve(link);
      if (target) resolved.set(link, target);
    })
  );

  const byUrl = new Map<string, GroundedSource>();
  for (const source of sources) {
    const url = resolved.get(source.url) ?? source.url;
    if (!byUrl.has(url)) byUrl.set(url, { ...source, url });
  }

  return {
    // Encode quotes and backslashes so the address stays valid inside JSON text.
    outputText: outputText.replace(REDIRECT_LINK, (link) =>
      (resolved.get(link) ?? link).replace(/"/g, '%22').replace(/\\/g, '%5C')
    ),
    sources: Array.from(byUrl.values()),
  };
}
