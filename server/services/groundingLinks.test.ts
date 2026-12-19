import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { resolveGroundingLinks } from './groundingLinks.ts';

const link = (id: string) => `https://vertexaisearch.cloud.google.com/grounding-api-redirect/${id}`;

describe('resolveGroundingLinks', () => {
  test('replaces links in text and sources, removes duplicates, keeps JSON valid', async () => {
    const targets: Record<string, string> = {
      [link('A-1=')]: 'https://haryanarera.gov.in/view?q="x"',
      [link('B_2')]: 'https://haryanarera.gov.in/view?q="x"',
    };
    const result = await resolveGroundingLinks(
      JSON.stringify({ a: link('A-1='), c: link('C') }),
      [
        { url: link('A-1='), title: 'one' },
        { url: link('B_2'), title: 'two' },
        { url: 'https://example.com/', title: 'three' },
      ],
      async (url) => targets[url] ?? null
    );
    assert.deepEqual(JSON.parse(result.outputText), {
      a: 'https://haryanarera.gov.in/view?q=%22x%22',
      c: link('C'),
    });
    assert.equal(result.sources.length, 2);
  });
});
