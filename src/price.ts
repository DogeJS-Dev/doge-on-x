/**
 * "A coffee, $4.50" -> "A coffee is 56 DOGE." All money is integers: fiat in minor units (cents), DOGE in koinu
 * (1 DOGE = 100,000,000 koinu), the rate as priceE8 (fiat per DOGE x 1e8). Rounding is half up.
 */
import { isFiat, type FiatCurrency } from '../shared/rate.js';
import { cleanText, clipText, groupDigits } from './text.js';

export const KOINU = 100_000_000n;
/** Largest price we draw: 10 trillion in any currency. */
export const MAX_MINOR = 1_000_000_000_000_000n;
export const MAX_ITEM = 40;

export const SYMBOL: Record<FiatCurrency, string> = { USD: '$', CAD: 'C$', EUR: '\u20AC', GBP: '\u00A3', AUD: 'A$' };

export interface PriceInput {
  /** What it is, cleaned ("a coffee"), "" when only a number was typed. */
  item: string;
  currency: FiatCurrency;
  /** Amount in cents (or pence). */
  minor: bigint;
}

export const PRESETS: readonly { label: string; text: string }[] = [
  { label: 'Coffee', text: 'A coffee, $4.50' },
  { label: 'Pizza', text: 'A large pizza, $18' },
  { label: 'Movie night', text: 'A movie ticket, $14' },
  { label: 'Sneakers', text: 'New sneakers, $120' },
  { label: 'Beer', text: 'A pint of beer, \u00A35.50' },
  { label: 'Lunch', text: 'Lunch, \u20AC12.90' },
  { label: 'Monthly rent', text: 'Rent, $1,450 a month' },
  { label: 'Phone', text: 'A new phone, $999' },
  { label: 'A car', text: 'A new car, $48,000' },
  { label: 'A rocket launch', text: 'A rocket launch, $67 million' },
];

const SUFFIX: Record<string, bigint> = { k: 1_000n, thousand: 1_000n, m: 1_000_000n, mm: 1_000_000n, million: 1_000_000n, b: 1_000_000_000n, bn: 1_000_000_000n, billion: 1_000_000_000n };

/** Reads "4.50", "4,50", "1,234.56", "1.234,56", "15k", "67 million" into minor units. Null when not a number. */
export function parseAmount(num: string, suffix = ''): bigint | null {
  const s = num.replace(/[\s\u00A0\u202F']/g, '');
  if (!/^\d[\d.,]*$/.test(s) || s.length > 24) return null;
  const lastDot = s.lastIndexOf('.');
  const lastComma = s.lastIndexOf(',');
  let intPart: string;
  let frac = '';
  if (lastDot >= 0 && lastComma >= 0) {
    const dec = lastDot > lastComma ? '.' : ',';
    const thou = dec === '.' ? ',' : '.';
    const [a, b = ''] = s.split(dec) as [string, string?];
    if (s.split(dec).length > 2) return null;
    if (!new RegExp(`^\\d{1,3}(\\${thou}\\d{3})*$`).test(a)) return null;
    intPart = a.split(thou).join('');
    frac = b;
  } else if (lastComma >= 0 || lastDot >= 0) {
    const sep = lastComma >= 0 ? ',' : '.';
    const pieces = s.split(sep);
    const thousands = /^\d{1,3}$/.test(pieces[0] as string) && pieces.slice(1).every((p) => /^\d{3}$/.test(p));
    if (pieces.length > 2 || (sep === ',' && thousands)) {
      if (!thousands) return null;
      intPart = pieces.join('');
    } else {
      intPart = pieces[0] as string;
      frac = pieces[1] as string;
    }
  } else intPart = s;
  if (!/^\d*$/.test(frac) || intPart === '') return null;
  const mult = suffix ? SUFFIX[suffix.toLowerCase()] : 1n;
  if (mult === undefined) return null;
  // value = int.frac * mult, in cents, half up
  const scaled = BigInt(intPart + frac) * mult * 100n;
  const den = 10n ** BigInt(frac.length);
  const v = (scaled * 2n + den) / (2n * den);
  return v > 0n && v <= MAX_MINOR ? v : null;
}

const CUR_RE = /(dollars?|bucks|euros?|quid|C\$|CA\$|CAD|A\$|AU\$|AUD|US\$|USD|\$|\u20AC|EUR|\u00A3|GBP)/i;

/**
 * Finds the price in a line of text. `fallback` is the currency for a bare number or "$"
 * (so "$" means CAD or AUD when that is chosen). Returns null when there is no price.
 */
export function parsePriceText(text: string, fallback: FiatCurrency = 'USD'): PriceInput | null {
  const t = cleanText(text);
  if (!t) return null;
  const re = new RegExp(
    `(?:${CUR_RE.source}\\s?)?(\\d[\\d.,\\u00A0\\u202F' ]*\\d|\\d)(?:\\s?(k|mm|m|bn|b|thousand|million|billion)\\b)?(?:\\s?${CUR_RE.source})?`,
    'i',
  );
  const m = re.exec(t);
  if (!m) return null;
  const minor = parseAmount((m[2] as string).trim(), m[3] ?? '');
  if (minor === null) return null;
  const sym = (m[1] ?? m[4] ?? '').toUpperCase();
  let currency: FiatCurrency = fallback;
  if (sym === 'C$' || sym === 'CA$' || sym === 'CAD') currency = 'CAD';
  else if (sym === 'A$' || sym === 'AU$' || sym === 'AUD') currency = 'AUD';
  else if (sym === 'US$' || sym === 'USD') currency = 'USD';
  else if (sym === '\u20AC' || sym === 'EUR') currency = 'EUR';
  else if (sym === '\u00A3' || sym === 'GBP') currency = 'GBP';
  else if (sym === 'EUROS' || sym === 'EURO') currency = 'EUR';
  else if (sym === 'QUID') currency = 'GBP';
  else if (sym === 'DOLLAR' || sym === 'DOLLARS' || sym === 'BUCKS' || sym === '$') currency = fallback === 'CAD' || fallback === 'AUD' ? fallback : 'USD';
  let item = (t.slice(0, m.index) + ' ' + t.slice(m.index + m[0].length)).replace(/\b(costs?|is|for|at|about|around|only|just|price|priced)\b/gi, ' ');
  item = item.replace(/[,:;=\-\u2013\u2014|/()]+/g, ' ').replace(/\s+/g, ' ').trim();
  item = item.replace(/\b(a|per) (month|week|year|day)\b/gi, ' ').replace(/\s+/g, ' ').replace(/[.!?]+$/, '').trim();
  return { item: clipText(item, MAX_ITEM), currency, minor };
}

/** koinu for `minor` fiat units at `priceE8` (fiat per DOGE x 1e8), half up. */
export function minorToKoinu(minor: bigint, priceE8: bigint): bigint {
  if (priceE8 <= 0n || minor < 0n) throw new RangeError('bad amount or rate');
  // DOGE = (minor / 100) / (priceE8 / 1e8) ; koinu = DOGE * 1e8 = minor * 1e14 / priceE8
  const num = minor * 100_000_000_000_000n;
  return (num * 2n + priceE8) / (2n * priceE8);
}

function roundTo(koinu: bigint, unit: bigint): bigint {
  return ((koinu * 2n + unit) / (2n * unit)) * unit;
}

/** A friendly DOGE amount for a card: "0.25", "5.6", "56", "1,234", "162,000,000", "1.2 billion". */
export function friendlyDoge(koinu: bigint): string {
  if (koinu < 0n) throw new RangeError('negative');
  if (koinu < KOINU) {
    const c = roundTo(koinu, 1_000_000n) / 1_000_000n; // hundredths
    if (c === 0n) return '0.01';
    if (c >= 100n) return '1';
    return `0.${c.toString().padStart(2, '0')}`;
  }
  if (koinu < 10n * KOINU) {
    const d = roundTo(koinu, 10_000_000n) / 10_000_000n; // tenths
    const s = `${d / 10n}.${d % 10n}`;
    return s.endsWith('.0') ? s.slice(0, -2) : s;
  }
  const whole = roundTo(koinu, KOINU) / KOINU;
  if (whole < 1_000_000_000n) return groupDigits(whole.toString());
  const tenthsB = (whole * 2n + 100_000_000n) / 200_000_000n; // tenths of a billion
  const s = `${groupDigits((tenthsB / 10n).toString())}.${tenthsB % 10n}`;
  return (s.endsWith('.0') ? s.slice(0, -2) : s) + ' billion';
}

/** Fiat for display: "$4.50", "\u20AC3.50", "$67,000,000". */
export function formatFiat(minor: bigint, c: FiatCurrency): string {
  const whole = minor / 100n;
  const cents = minor % 100n;
  return `${SYMBOL[c]}${groupDigits(whole.toString())}${cents ? '.' + cents.toString().padStart(2, '0') : ''}`;
}

/** The rate for display: "1 DOGE = $0.4132" (4 significant decimals, more for tiny rates). */
export function formatRate(priceE8: bigint, c: FiatCurrency): string {
  let decimals = 4;
  while (decimals < 8 && priceE8 < 10n ** BigInt(8 - decimals + 1)) decimals++;
  const unit = 10n ** BigInt(8 - decimals);
  const v = (priceE8 * 2n + unit) / (2n * unit);
  const s = (v / 10n ** BigInt(decimals)).toString() + '.' + (v % 10n ** BigInt(decimals)).toString().padStart(decimals, '0');
  return `1 DOGE = ${SYMBOL[c]}${s}`;
}

/** A fun, fixed tagline for how many DOGE it is. */
export function tagline(koinu: bigint): string {
  const d = koinu / KOINU;
  if (d < 1n) return 'Much tiny. Wow.';
  if (d < 10n) return 'Very cheap. Wow.';
  if (d < 100n) return 'Much affordable.';
  if (d < 1_000n) return 'Such treat. Wow.';
  if (d < 100_000n) return 'Very big purchase.';
  if (d < 10_000_000n) return 'Such investment. Wow.';
  return 'To the moon. Wow.';
}

/** "A coffee is 56 DOGE." (capitalised; "That is 56 DOGE." without an item). */
export function headline(item: string, koinu: bigint): string {
  const it = cleanText(item);
  const subject = it ? it.charAt(0).toUpperCase() + it.slice(1) : 'That';
  const verb = /s$/i.test(it) && !/(ss|us|is)$/i.test(it) && !/^(a|an|one)\s/i.test(it) ? 'are' : 'is';
  return `${subject} ${verb} ${friendlyDoge(koinu)} DOGE.`;
}

export { isFiat };
