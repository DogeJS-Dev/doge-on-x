/**
 * Payout file for the winners: the CSV that the DogeJS Wallet's "Pay many" and the dogejs command line read
 * (`address,amount,label`, LF line endings, plain decimal DOGE amounts with at most 8 decimals, no exponents,
 * at least 0.01 DOGE each). This page only writes the file; it never pays anything.
 */
export const CSV_HEADER = 'address,amount,label';
export const MIN_KOINU = 1_000_000n; // 0.01 DOGE, the smallest output wallets send
export const MAX_KOINU = 10_000_000_000n * 100_000_000n;

/** Plain decimal DOGE ("10", "0.5", "12.34567891") from koinu. */
export function dogeDecimal(koinu: bigint): string {
  const w = koinu / 100_000_000n;
  const f = (koinu % 100_000_000n).toString().padStart(8, '0').replace(/0+$/, '');
  return f ? `${w}.${f}` : `${w}`;
}

/** Reads a DOGE amount typed by a person ("25", "2.5", "2,5") into koinu, or null. */
export function parseDoge(text: string): bigint | null {
  const t = (text ?? '').trim().replace(',', '.');
  const m = /^(\d{1,11})(?:\.(\d{1,8}))?$/.exec(t);
  if (!m) return null;
  const v = BigInt(m[1] as string) * 100_000_000n + BigInt((m[2] ?? '').padEnd(8, '0') || '0');
  return v >= MIN_KOINU && v <= MAX_KOINU ? v : null;
}

/** Same escaping as the command line's report: quotes when needed, and a leading quote against spreadsheet formulas. */
export function csvEscape(v: string): string {
  const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return /[",\n\r]/.test(safe) || safe !== safe.trim() ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function payoutCsv(rows: readonly { address: string; koinu: bigint; label: string }[]): string {
  const lines = [CSV_HEADER];
  for (const r of rows) {
    if (!/^[1-9A-HJ-NP-Za-km-z]{25,40}$/.test(r.address)) throw new Error('bad address');
    if (r.koinu < MIN_KOINU || r.koinu > MAX_KOINU) throw new Error('bad amount');
    // eslint-disable-next-line no-control-regex
    const label = r.label.replace(/[\u0000-\u001f\u007f]/g, ' ').slice(0, 200);
    lines.push(`${r.address},${dogeDecimal(r.koinu)},${csvEscape(label)}`);
  }
  return lines.join('\n') + '\n';
}
