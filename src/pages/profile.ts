// /x/profile/ : an X header image (1500x500) and an avatar with a Dogecoin ring (400x400). Photos never leave the device.
import { BODY, DISPLAY, dots, drawContain, drawCover, drawFaded, drawLines, drawQr, fitLine, fitText, fontsReady, INK, loadImage, roundRect } from '../canvas.js';
import { handleHint, parseHandle } from '../handle.js';
import { PAGES, profilePost, tipLink } from '../links.js';
import { addressField, BASE, byId, downloadCanvas, img, setPost, type AddrState } from './common.js';

type Theme = 'gold' | 'night' | 'cream';
type Style = 'accepted' | 'tips';
const THEMES: Record<Theme, { bg: string; dot: string; ink: string; sub: string; ring: string; ring2: string }> = {
  gold: { bg: '#FDC606', dot: 'rgba(255,255,255,.38)', ink: INK, sub: '#5A3B00', ring: '#FDC606', ring2: INK },
  night: { bg: '#1B1408', dot: 'rgba(253,198,6,.16)', ink: '#FFFFFF', sub: '#FDC606', ring: '#1B1408', ring2: '#FDC606' },
  cream: { bg: '#FFF6D6', dot: 'rgba(253,198,6,.35)', ink: INK, sub: '#8A5A00', ring: '#FFFFFF', ring2: '#FDC606' },
};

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

function readHandle(): void {
  // the field already shows the @
  if (handleIn.value.startsWith('@')) handleIn.value = handleIn.value.replace(/^@+/, '');
  const v = handleIn.value;
  handle = parseHandle(v);
  handleState.classList.remove('u-ok');
  if (!v.trim()) handleState.textContent = 'Optional. Shown on the header.';
  else if (handle) {
    handleState.textContent = `Looks good: @${handle}`;
    handleState.classList.add('u-ok');
  } else handleState.textContent = handleHint(v);
  void render();
}

async function render(): Promise<void> {
  const n = ++drawn;
  await fontsReady();
  const [coin, doge, bust] = await Promise.all([loadImage(img('coin.png')), loadImage(img('dog-point.webp')), loadImage(img('doge.webp'))]);
  if (n !== drawn) return;
  const t = THEMES[theme];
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
  const words = style === 'accepted' ? 'Dogecoin accepted here' : 'Tips in DOGE welcome';
  const fit = fitText(c, words, { font: (s) => `900 ${s}px ${DISPLAY}`, maxWidth: right - left, maxLines: 2, max: 104, min: 48, maxHeight: 230, lineHeight: 1.02 });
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
  if (photo) drawCover(a, photo, 30, 30, A - 60, A - 60);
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
choose('themes', (v) => (theme = v as Theme));
choose('styles', (v) => (style = v as Style));
handleIn.addEventListener('input', readHandle);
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
    photoState.textContent = 'Done. Your photo stays on this device.';
  } catch {
    photoState.textContent = 'This browser could not open that photo. Try a JPG or PNG.';
    photoState.classList.add('u-bad');
  }
  void render();
});

byId('dl-header').addEventListener('click', () => void downloadCanvas(head, 'x-header-dogecoin.png'));
byId('dl-avatar').addEventListener('click', () => void downloadCanvas(av, 'avatar-dogecoin.png'));
byId('demo').addEventListener('click', () => {
  handleIn.value = 'dogejs_demo';
  readHandle();
});
readHandle();
