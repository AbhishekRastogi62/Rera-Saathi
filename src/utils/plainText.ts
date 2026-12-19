/**
 * Converts simple Markdown into plain text, because chat bubbles show text as it is.
 *
 * @param text - Reply from Gemini, which may contain bold text, headings and bullets.
 * @returns The same reply without Markdown symbols, using "•" for bullets.
 */
export function stripMarkdown(text: string): string {
  return text
    .replace(/^[ \t]*[*-][ \t]+/gm, '• ')
    .replace(/^#{1,6}[ \t]+/gm, '')
    .replace(/\*\*(.+?)\*\*/g, '$1');
}
