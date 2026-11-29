/**
 * Plain-text helpers. Text that comes from a link or from a person is shown and drawn as text only:
 * control, bidirectional and invisible characters are removed, so nothing can disguise or reorder it.
 */

// C0 and C1 controls, DEL, bidi marks and overrides, zero-width and joiner-like characters (but not
// U+200D ZERO WIDTH JOINER, which emoji sequences need), word joiner, BOM, separators, annotations.
const STRIP = /[\u0000-\u001F\u007F-\u009F\u061C\u180E\u200B\u200C\u200E\u200F\u2028-\u202E\u2060-\u206F\uFEFF\uFFF9-\uFFFC]/g;
const LONE_SURROGATE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g;

/** Number of Unicode code points (not UTF-16 units). */
export function codePoints(s: string): number {
  let n = 0;
  for (const _ of s) n++;
  return n;
}

/** User-perceived characters (grapheme clusters), so an emoji is never cut in half. */
export function graphemes(s: string): string[] {
  const Seg = (Intl as unknown as { Segmenter?: new (l?: string, o?: { granularity: string }) => { segment(t: string): Iterable<{ segment: string }> } }).Segmenter;
  if (Seg) return Array.from(new Seg(undefined, { granularity: 'grapheme' }).segment(s), (x) => x.segment);
  return Array.from(s);
}

/** Cuts to at most `max` graphemes, adding "..." when something was cut. */
export function clipText(s: string, max: number): string {
  const g = graphemes(s);
  if (g.length <= max) return s;
  return g.slice(0, Math.max(0, max - 1)).join('').trimEnd() + '\u2026';
}

/** Single-line text: hidden characters and markup brackets removed, whitespace collapsed, NFC, trimmed. */
export function cleanText(input: unknown): string {
  if (typeof input !== 'string') return '';
  let s = input.replace(/[\t\n\r\u00A0\u1680\u2000-\u200A\u202F\u205F\u3000]+/g, ' ');
  s = s.replace(STRIP, '').replace(LONE_SURROGATE, '').replace(/[<>]/g, '');
  try {
    s = s.normalize('NFC');
  } catch {
    /* keep */
  }
  return s.replace(/ {2,}/g, ' ').trim();
}

/** Thousands separators for a non-negative integer string ("1234567" -> "1,234,567"). */
export function groupDigits(digits: string): string {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}
