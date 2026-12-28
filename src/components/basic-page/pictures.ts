// Everything the builder does with pictures, in the visitor's own browser:
// shrink them, drop hidden data such as where a photo was taken, and read the
// colours out of a logo.
import { contrast } from '../../basic-page/render';

const load = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('unreadable'));
    img.src = src;
  });

function draw(img: HTMLImageElement, longest: number, ground?: string) {
  // Some SVG logos carry no size of their own; give those the full box.
  const w = img.naturalWidth || longest;
  const h = img.naturalHeight || longest;
  const vector = img.src.startsWith('data:image/svg') || /\.svg$/i.test(img.dataset.name ?? '');
  const scale = vector ? longest / Math.max(w, h) : Math.min(1, longest / Math.max(w, h));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w * scale));
  canvas.height = Math.max(1, Math.round(h * scale));
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  if (ground) {
    ctx.fillStyle = ground;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas;
}

const rules = {
  logo: { longest: 900, bytes: 480_000, keepClear: true },
  photo: { longest: 1800, bytes: 480_000, keepClear: false },
  menu: { longest: 1700, bytes: 430_000, keepClear: false },
};

/** Gives back a small WebP (or PNG/JPEG where the browser can't make one). */
export async function shrink(source: File | string, kind: keyof typeof rules): Promise<string> {
  const rule = rules[kind];
  const url = typeof source === 'string' ? source : URL.createObjectURL(source);
  try {
    const img = await load(url);
    if (typeof source !== 'string') img.dataset.name = source.name;
    let longest = rule.longest;
    let quality = kind === 'menu' ? 0.84 : 0.82;
    for (let i = 0; i < 9; i++) {
      const canvas = draw(img, longest, rule.keepClear ? undefined : '#ffffff');
      let out = canvas.toDataURL('image/webp', rule.keepClear ? 0.92 : quality);
      if (!out.startsWith('data:image/webp')) out = rule.keepClear ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', quality);
      if (out.length * 0.75 <= rule.bytes) return out;
      if (!rule.keepClear && quality > 0.66) quality -= 0.08;
      else longest = Math.round(longest * 0.82);
    }
    throw new Error('too big');
  } finally {
    if (typeof source !== 'string') URL.revokeObjectURL(url);
  }
}

const hex = (r: number, g: number, b: number) => `#${[r, g, b].map((n) => Math.round(n).toString(16).padStart(2, '0')).join('')}`;

async function pixels(logo: string) {
  const canvas = draw(await load(logo), 120);
  return canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data;
}

/** The logo's main colours, most used first. */
export async function logoColors(logo: string): Promise<string[]> {
  const data = await pixels(logo);
  const bins = new Map<number, [n: number, r: number, g: number, b: number]>();
  let total = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 200) continue;
    total++;
    const key = ((data[i] >> 5) << 6) | ((data[i + 1] >> 5) << 3) | (data[i + 2] >> 5);
    const bin = bins.get(key) ?? [0, 0, 0, 0];
    bin[0]++;
    bin[1] += data[i];
    bin[2] += data[i + 1];
    bin[3] += data[i + 2];
    bins.set(key, bin);
  }
  const picked: number[][] = [];
  for (const [n, r, g, b] of [...bins.values()].sort((a, z) => z[0] - a[0])) {
    if (n < total * 0.012 || picked.length === 6) break;
    const c = [r / n, g / n, b / n];
    if (picked.every((p) => Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) > 52)) picked.push(c);
  }
  return picked.map(([r, g, b]) => hex(r, g, b));
}

/** The strongest colour in a list, for when nothing smarter is available. */
export const liveliest = (colors: string[]) =>
  [...colors]
    .map((c) => {
      const n = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
      return { c, s: Math.max(...n) - Math.min(...n) };
    })
    .sort((a, b) => b.s - a.s)
    .find((x) => x.s > 45)?.c ?? '';

/** True when most of the logo would melt into this background. */
export async function getsLost(logo: string, background: string): Promise<boolean> {
  const data = await pixels(logo);
  let all = 0;
  let seen = 0;
  for (let i = 0; i < data.length; i += 16) {
    if (data[i + 3] < 200) continue;
    all++;
    if (contrast(hex(data[i], data[i + 1], data[i + 2]), background) >= 1.7) seen++;
  }
  return all > 0 && seen / all < 0.4;
}
