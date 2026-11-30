/** Small helpers for "recent items" lists kept in the browser (saved draws, shuffle history). Pure: no storage here. */

/** Puts `item` first, removes an earlier copy (same `keyOf`), keeps at most `max`. */
export function pushRecent<T>(list: readonly T[], item: T, keyOf: (t: T) => string, max = 10): T[] {
  const k = keyOf(item);
  return [item, ...list.filter((x) => keyOf(x) !== k)].slice(0, Math.max(1, max));
}

/** Reads a JSON array saved earlier; anything else (or a throwing reader) gives []. `ok` keeps only well-formed items. */
export function readRecent<T>(raw: string | null | undefined, ok: (x: unknown) => x is T, max = 10): T[] {
  if (!raw) return [];
  try {
    const v: unknown = JSON.parse(raw);
    return Array.isArray(v) ? v.filter(ok).slice(0, max) : [];
  } catch {
    return [];
  }
}
