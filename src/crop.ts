/** Photo placement for the avatar ring: zoom and drag, kept so the circle is always filled with photo. */

export interface Placement {
  /** 1 = the photo just covers the circle; up to MAX_ZOOM. */
  zoom: number;
  /** Centre of the visible part, as a fraction of the photo (0..1). */
  cx: number;
  cy: number;
}
export const MAX_ZOOM = 4;
export const NEUTRAL: Placement = { zoom: 1, cx: 0.5, cy: 0.5 };

/** The source rectangle (pixels of the photo) for a square target, clamped inside the photo. */
export function sourceRect(iw: number, ih: number, p: Placement): { sx: number; sy: number; size: number } {
  const z = Math.min(MAX_ZOOM, Math.max(1, Number.isFinite(p.zoom) ? p.zoom : 1));
  const size = Math.min(iw, ih) / z;
  const sx = Math.min(iw - size, Math.max(0, (Number.isFinite(p.cx) ? p.cx : 0.5) * iw - size / 2));
  const sy = Math.min(ih - size, Math.max(0, (Number.isFinite(p.cy) ? p.cy : 0.5) * ih - size / 2));
  return { sx, sy, size };
}

/** Moves the placement by a drag of (dx, dy) pixels on a preview `box` pixels wide; the photo follows the finger. */
export function drag(p: Placement, iw: number, ih: number, dx: number, dy: number, box: number): Placement {
  const { size } = sourceRect(iw, ih, p);
  const k = size / box; // photo pixels per screen pixel
  const r = sourceRect(iw, ih, { ...p, cx: p.cx - (dx * k) / iw, cy: p.cy - (dy * k) / ih });
  return { zoom: p.zoom, cx: (r.sx + r.size / 2) / iw, cy: (r.sy + r.size / 2) / ih };
}

/** Header guides in the 1500x500 header: the circle that the profile photo covers on X (approximate) and the bands phones may crop. */
export const HEADER = { w: 1500, h: 500, avatar: { cx: 205, cy: 500, r: 166 }, phoneCropY: 50 } as const;

/** "#RRGGBB" from user input ("fc0", "#FDC606"), or null. */
export function parseColor(input: string): string | null {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec((input ?? '').trim());
  if (!m) return null;
  let h = (m[1] as string).toLowerCase();
  if (h.length === 3) h = h.replace(/./g, (c) => c + c);
  return '#' + h;
}

/** Black or dark brown text colour that reads on `bg` (WCAG relative luminance). */
export function inkOn(bg: string): '#2F220C' | '#FFFFFF' {
  const c = parseColor(bg) ?? '#FDC606';
  const v = [1, 3, 5].map((i) => {
    const s = parseInt(c.slice(i, i + 2), 16) / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  const L = 0.2126 * (v[0] as number) + 0.7152 * (v[1] as number) + 0.0722 * (v[2] as number);
  return L > 0.35 ? '#2F220C' : '#FFFFFF';
}
