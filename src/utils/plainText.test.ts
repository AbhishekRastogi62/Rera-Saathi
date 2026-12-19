import assert from 'node:assert/strict';
import { test } from 'node:test';
import { stripMarkdown } from './plainText.ts';

test('stripMarkdown removes bold, headings and bullet symbols only', () => {
  assert.equal(
    stripMarkdown('## Rights\n* **Refund:** full\n- Interest 2 * 3\n\nEnd-to-end'),
    'Rights\n• Refund: full\n• Interest 2 * 3\n\nEnd-to-end'
  );
});
