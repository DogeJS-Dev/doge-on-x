// /x/profile/ : an X header image (1500x500) and an avatar with a Dogecoin ring (400x400). Photos never leave the device.
import { BODY, DISPLAY, dots, drawContain, drawFaded, drawLines, drawQr, fitLine, fitText, fontsReady, INK, loadImage, roundRect } from '../canvas.js';
import { drag, HEADER, inkOn, parseColor, sourceRect, type Placement, NEUTRAL } from '../crop.js';
import { PAGES, profilePost, tipLink } from '../links.js';
import { addressField, BASE, byId, handleField, img, setPost, wireImageButtons, type AddrState } from './common.js';

type Theme = 'gold' | 'night' | 'cream' | 'custom';
type Style = 'accepted' | 'tips';
const THEMES: Record<Theme, { bg: string; dot: string; ink: string; sub: string; ring: string; ring2: string }> = {
  gold: { bg: '#FDC606', dot: 'rgba(255,255,255,.38)', ink: INK, sub: '#5A3B00', ring: '#FDC606', ring2: INK },
  night: { bg: '#1B1408', dot: 'rgba(253,198,6,.16)', ink: '#FFFFFF', sub: '#FDC606', ring: '#1B1408', ring2: '#FDC606' },
  cream: { bg: '#FFF6D6', dot: 'rgba(253,198,6,.35)', ink: INK, sub: '#8A5A00', ring: '#FFFFFF', ring2: '#FDC606' },
  custom: { bg: '#FDC606', dot: 'rgba(255,255,255,.3)', ink: INK, sub: '#5A3B00', ring: '#FDC606', ring2: INK },
};

/** The custom theme from one colour: text and ring edge are chosen to be readable on it. */
function customTheme(c: string): (typeof THEMES)['custom'] {
  const ink = inkOn(c);
  const dark = ink === '#FFFFFF';
  return { bg: c, dot: dark ? 'rgba(255,255,255,.10)' : 'rgba(255,255,255,.32)', ink, sub: dark ? '#F3E7C0' : '#4A3B1A', ring: c, ring2: ink };
}

const handleIn = byId<HTMLInputElement>('handle');
const handleState = byId('handle-state');
const qrOn = byId<HTMLInputElement>('qr-on');
const qrBox = byId('qr-box');
const head = byId<HTMLCanvasElement>('header-card');
const hctx = head.getContext('2d') as CanvasRenderingContext2D;
const av = byId<HTMLCanvasElement>('avatar-card');
const actx = av.getContext('2d') as CanvasRenderingContext2D;
const photoIn = byId<HTMLInputElement>('photo');
const photoState = byId('photo-state');
const post = byId<HTMLAnchorElement>('post');

let theme: Theme = 'gold';
let style: Style = 'accepted';
let handle: string | null = null;
let addr: AddrState = { ok: false };
let photo: CanvasImageSource & { width: number; height: number } | null = null;
let drawn = 0;

const words = byId<HTMLInputElement>('words');
const guideOn = byId<HTMLInputElement>('guide-on');
const guide = byId('guide');
const zoomIn = byId<HTMLInputElement>('zoom');
let accent = '#FDC606';
let place: Placement = { ...NEUTRAL };

function paintGuide(): void {
  guide.hidden = !guideOn.checked;
  const g = HEADER.avatar;
  const s = guide.style;
  s.setProperty('--av-w', `${((g.r * 2) / HEADER.w) * 100}%`);
  s.setProperty('--av-l', `${((g.cx - g.r) / HEADER.w) * 100}%`);
  s.setProperty('--av-t', `${((g.cy - g.r) / HEADER.h) * 100}%`);
  s.setProperty('--crop', `${(HEADER.phoneCropY / HEADER.h) * 100}%`);
}

async function render(): Promise<void> {
  const n = ++drawn;
  await fontsReady();
  const [coin, doge, bust] = await Promise.all([loadImage(img('coin.png')), loadImage(img('dog-point.webp')), loadImage(img('doge.webp'))]);
  if (n !== drawn) return;
  const t = theme === 'custom' ? customTheme(accent) : THEMES[theme];
  const W = 1500;
  const H = 500;
  const c = hctx;
  c.clearRect(0, 0, W, H);
  c.fillStyle = t.bg;
  c.fillRect(0, 0, W, H);
  dots(c, W, H, t.dot, 30, 4);
  const withQr = qrOn.checked && addr.ok;
  // coin, top left (the profile photo covers the bottom left on X)
  c.save();
  c.translate(250, 175);
  c.rotate(-0.18);
  drawContain(c, coin, -150, -150, 300, 300, 0.5, 0.5);
  c.restore();
  // words in the middle (X crops the top and bottom on phones)
  const left = 470;
  const right = withQr ? 1130 : 1110;
  const own = words.value.replace(/\s+/g, ' ').trim();
  const line = own || (style === 'accepted' ? 'Dogecoin accepted here' : 'Tips in DOGE welcome');
  const fit = fitText(c, line, { font: (s) => `900 ${s}px ${DISPLAY}`, maxWidth: right - left, maxLines: 2, max: 104, min: 48, maxHeight: 230, lineHeight: 1.02 });
  const blockH = fit.lines.length * fit.size * 1.02 + (handle ? 70 : 0);
  let y = (H - blockH) / 2 - 6;
  y = drawLines(c, fit.lines, left, y, fit.size, { color: t.ink, font: `900 ${fit.size}px ${DISPLAY}`, lineHeight: 1.02 });
  if (handle) fitLine(c, `@${handle}` + (withQr ? '  \u00B7  scan to tip' : ''), left, y + 52, { font: (s) => `700 ${s}px ${BODY}`, max: 44, min: 22, maxWidth: right - left, color: t.sub });
  if (withQr && addr.ok) {
    const url = tipLink({ handle: handle ?? 'tips', address: addr.address, network: addr.network }, BASE);
    c.fillStyle = INK;
    roundRect(c, 1176, 96, 296, 296, 28);
    c.fill();
    c.fillStyle = '#fff';
    roundRect(c, 1166, 86, 296, 296, 28);
    c.fill();
    drawQr(c, handle ? url : url, 1180, 100, 268);
  } else {
    drawFaded(c, doge, 1080, 130, 440, 380, 1, 1, 0.22, { l: true, t: true });
  }
  // avatar ring
  const A = 400;
  const a = actx;
  a.clearRect(0, 0, A, A);
  a.save();
  a.beginPath();
  a.arc(A / 2, A / 2, A / 2, 0, Math.PI * 2);
  a.fillStyle = t.ring;
  a.fill();
  a.beginPath();
  a.arc(A / 2, A / 2, A / 2 - 30, 0, Math.PI * 2);
  a.closePath();
  a.clip();
  if (photo) {
    const s = sourceRect(photo.width, photo.height, place);
    a.drawImage(photo, s.sx, s.sy, s.size, s.size, 30, 30, A - 60, A - 60);
  }
  else {
    a.fillStyle = '#FFF3C4';
    a.fillRect(0, 0, A, A);
    drawContain(a, bust, 60, 50, A - 120, A - 60, 0.5, 1);
  }
  a.restore();
  a.lineWidth = 10;
  a.strokeStyle = t.ring2;
  a.beginPath();
  a.arc(A / 2, A / 2, A / 2 - 30, 0, Math.PI * 2);
  a.stroke();
  // small coins around the ring
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2 - Math.PI / 2;
    a.beginPath();
    a.arc(A / 2 + Math.cos(ang) * (A / 2 - 15), A / 2 + Math.sin(ang) * (A / 2 - 15), 5, 0, Math.PI * 2);
    a.fillStyle = t.ring2;
    a.fill();
  }
  // the coin badge, bottom right
  a.beginPath();
  a.arc(318, 318, 66, 0, Math.PI * 2);
  a.fillStyle = '#fff';
  a.fill();
  drawContain(a, coin, 258, 258, 120, 120, 0.5, 0.5);
  setPost(post, { text: profilePost(), url: withQr && addr.ok ? tipLink({ handle: handle ?? 'tips', address: addr.address, network: addr.network }, BASE) : BASE + PAGES.profile });
}

function choose(group: string, set: (v: string) => void): void {
  const box = byId(group);
  const btns = Array.from(box.querySelectorAll<HTMLButtonElement>('button[data-v]'));
  for (const b of btns)
    b.addEventListener('click', () => {
      set(b.dataset['v'] as string);
      btns.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      void render();
    });
}
choose('themes', (v) => {
  theme = v as Theme;
  byId('colour-box').hidden = theme !== 'custom';
});
function setAccent(c: string): void {
  accent = c;
  byId('sw-custom').style.background = c;
  byId<HTMLInputElement>('accent').value = c;
  void render();
}
byId<HTMLInputElement>('accent').addEventListener('input', (e) => {
  const c = parseColor((e.target as HTMLInputElement).value);
  if (c) {
    byId<HTMLInputElement>('accent-hex').value = c.toUpperCase();
    setAccent(c);
  }
});
byId<HTMLInputElement>('accent-hex').addEventListener('input', (e) => {
  const c = parseColor((e.target as HTMLInputElement).value);
  (e.target as HTMLInputElement).classList.toggle('is-bad', !c && !!(e.target as HTMLInputElement).value);
  if (c) setAccent(c);
});
choose('styles', (v) => (style = v as Style));
handleField(handleIn, handleState, (h) => {
  handle = h;
  void render();
}, 'Optional. Shown on the header.');
words.addEventListener('input', () => void render());
guideOn.addEventListener('change', paintGuide);
paintGuide();
qrOn.addEventListener('change', () => {
  qrBox.hidden = !qrOn.checked;
  void render();
});
addressField(byId<HTMLInputElement>('addr'), byId('addr-state'), (s) => {
  addr = s;
  void render();
}, 'The QR opens your tip page with this address.');

photoIn.addEventListener('change', async () => {
  const f = photoIn.files?.[0];
  photoState.classList.remove('u-bad');
  if (!f) return;
  if (!/^image\//.test(f.type) || f.size > 25 * 1024 * 1024) {
    photoState.textContent = 'Choose a photo (JPG, PNG or WebP, under 25 MB).';
    photoState.classList.add('u-bad');
    return;
  }
  try {
    photo = await createImageBitmap(f);
    place = { ...NEUTRAL };
    zoomIn.value = '100';
    byId('zoom-box').hidden = false;
    photoState.textContent = 'Done. Drag the picture or use Zoom. Your photo stays on this device.';
  } catch {
    photoState.textContent = 'This browser could not open that photo. Try a JPG or PNG.';
    photoState.classList.add('u-bad');
  }
  void render();
});

/* drag the photo, or use the arrow keys; zoom with the slider or + and - */
let dragFrom: { x: number; y: number } | null = null;
const boxPx = (): number => (av.getBoundingClientRect().width * (400 - 60)) / 400;
av.style.touchAction = 'none';
av.addEventListener('pointerdown', (e) => {
  if (!photo) return;
  dragFrom = { x: e.clientX, y: e.clientY };
  av.setPointerCapture(e.pointerId);
});
av.addEventListener('pointermove', (e) => {
  if (!dragFrom || !photo) return;
  place = drag(place, photo.width, photo.height, e.clientX - dragFrom.x, e.clientY - dragFrom.y, boxPx());
  dragFrom = { x: e.clientX, y: e.clientY };
  void render();
});
const endDrag = (): void => {
  dragFrom = null;
};
av.addEventListener('pointerup', endDrag);
av.addEventListener('pointercancel', endDrag);
function setZoom(z: number): void {
  place = { ...place, zoom: Math.min(4, Math.max(1, z)) };
  zoomIn.value = String(Math.round(place.zoom * 100));
  void render();
}
zoomIn.addEventListener('input', () => setZoom(Number(zoomIn.value) / 100));
av.addEventListener('keydown', (e) => {
  if (!photo) return;
  const step = 14;
  const mv = ({ ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] } as Record<string, number[]>)[e.key];
  if (mv) {
    e.preventDefault();
    place = drag(place, photo.width, photo.height, mv[0] as number, mv[1] as number, boxPx());
    void render();
  } else if (e.key === '+' || e.key === '=') setZoom(place.zoom + 0.1);
  else if (e.key === '-') setZoom(place.zoom - 0.1);
});

wireImageButtons(byId<HTMLButtonElement>('dl-header'), null, head, 'x-header-dogecoin.png');
wireImageButtons(byId<HTMLButtonElement>('dl-avatar'), null, av, 'avatar-dogecoin.png');
void render();
