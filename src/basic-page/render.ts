// Turns page data into the finished HTML. The live preview, the published page
// and the file an owner downloads all come from this one function, so what the
// customer sees before paying is what goes online.

import type { Look, PageData, SkillSettings } from './page';

interface Options {
  /** address of each picture, or '' when there is none */
  logo: string;
  photo: string;
  menu: string[];
  /** where a font file lives; the download swaps in the font itself */
  font?: (file: string) => string;
  /** full address of the published page; left out in the preview */
  url?: string;
  /** full address of the picture shown when the page is shared */
  shareImage?: string;
}

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/* ── colour ─────────────────────────────────────────────────────── */

const toRgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mix = (a: string, b: string, amount: number) => {
  const y = toRgb(b);
  return `#${toRgb(a).map((n, i) => Math.round(n + (y[i] - n) * amount).toString(16).padStart(2, '0')).join('')}`;
};
const luminance = (hex: string) => {
  const [r, g, b] = toRgb(hex).map((n) => {
    const c = n / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

/** Text for any background: near-white or near-black, tinted slightly by it. */
export const textOn = (ground: string) => {
  const light = mix('#ffffff', ground, 0.06);
  const dark = mix('#0c0c0e', ground, 0.08);
  const [best, other] = contrast(light, ground) >= contrast(dark, ground) ? [light, '#ffffff'] : [dark, '#000000'];
  return contrast(best, ground) >= 4.5 ? best : other;
};
/** Softer text that still passes 4.5:1. */
const softOn = (ground: string) => {
  const full = textOn(ground);
  for (const a of [0.28, 0.2, 0.12]) {
    const c = mix(full, ground, a);
    if (contrast(c, ground) >= 4.6) return c;
  }
  return full;
};

/* ── the page ───────────────────────────────────────────────────── */

const directions = (page: PageData) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${page.name}, ${page.location}`)}`;
const tel = (phone: string) => `tel:${phone.replace(/(?!^\+)[^\d]/g, '')}`;

function buttonsFor(page: PageData, skill: SkillSettings, hasMenu: boolean) {
  const all = new Map<string, { label: string; href: string }>();
  for (const l of skill.links) if (page.links[l.key]) all.set(l.key, { label: l.button, href: page.links[l.key] });
  if (page.phone) all.set('call', { label: `Call ${page.phone}`, href: tel(page.phone) });
  if (hasMenu) all.set('menu', { label: 'See the menu', href: '#menu' });
  if (page.email && !page.phone) all.set('email', { label: 'Send an email', href: `mailto:${page.email}` });
  const keys = [...all.keys()];
  const lead = all.has(skill.lead) ? skill.lead : keys[0];
  return [lead, ...keys.filter((k) => k !== lead)].filter(Boolean).slice(0, 3).map((k) => all.get(k)!);
}

export function renderPage(page: PageData, skill: SkillSettings, look: Look, type: Look['type'], opts: Options): string {
  const { main, background: bg, second } = page.colors;
  const fg = textOn(bg);
  const dim = softOn(bg);
  const onSecond = textOn(second);
  // Their colour is used exactly as picked. If it nearly matches what is behind
  // it, the button gets an outline instead of a different colour.
  const edge = contrast(main, bg) < 1.6 ? fg : main;
  const line = mix(bg, fg, 0.18);
  const footer = mix(luminance(second) < luminance(bg) ? second : bg, '#000000', 0.22);
  const onFooter = textOn(footer);
  const fontAt = opts.font ?? ((file: string) => `/fonts/demos/${file}`);

  const name = page.name || 'Your business name';
  const heading = page.tagline || name;
  const buttons = buttonsFor(page, skill, opts.menu.length > 0);

  const faces = type.files
    .map((f) => `@font-face{font-family:"${f.family}";font-weight:${f.weight};font-display:swap;src:url("${fontAt(f.file)}") format("woff2")}`)
    .join('\n');

  // With no logo and no tagline the name is already the big heading.
  const brand = opts.logo
    ? `<img class="logo${page.logoPanel ? ' panel' : ''}" src="${esc(opts.logo)}" alt="${esc(name)}">`
    : page.tagline
      ? `<p class="wordmark">${esc(name)}</p>`
      : '';
  const words = `<div class="words"><h1>${esc(heading)}</h1>${page.description ? `<p class="description">${esc(page.description)}</p>` : ''}${
    buttons.length ? `<div class="buttons">${buttons.map((b, i) => `<a class="button${i ? ' quiet' : ''}" href="${esc(b.href)}">${esc(b.label)}</a>`).join('')}</div>` : ''
  }</div>`;

  const hero = opts.photo ? look.hero : 'plain';
  const photo = opts.photo ? `<img class="photo" src="${esc(opts.photo)}" alt="">` : '';

  const details: string[] = [];
  if (page.hours.length) details.push(`<section><h2>Hours</h2>${page.hours.map((h) => `<p>${esc(h)}</p>`).join('')}</section>`);
  if (page.location)
    details.push(
      skill.place === 'address'
        ? `<section><h2>Find us</h2><p>${esc(page.location)}</p><p><a href="${esc(directions(page))}">Get directions</a></p></section>`
        : `<section><h2>Where we work</h2><p>${esc(page.location)}</p></section>`,
    );
  if (page.phone || page.email)
    details.push(
      `<section><h2>Contact</h2>${page.phone ? `<p><a href="${esc(tel(page.phone))}">${esc(page.phone)}</a></p>` : ''}${page.email ? `<p><a href="mailto:${esc(page.email)}">${esc(page.email)}</a></p>` : ''}</section>`,
    );

  const menu = opts.menu.length
    ? `<section class="menu" id="menu"><div class="wrap"><h2>Menu</h2><div class="sheets">${opts.menu
        .map((src, i) => `<a href="${esc(src)}"><img src="${esc(src)}" alt="Menu${opts.menu.length > 1 ? `, picture ${i + 1} of ${opts.menu.length}` : ''}"></a>`)
        .join('')}</div></div></section>`
    : '';

  const socials = ([['Instagram', page.instagram], ['Facebook', page.facebook], ['TikTok', page.tiktok]] as const).filter(([, u]) => u);
  const summary = page.description.length > 158 ? `${page.description.slice(0, 157).replace(/\s+\S*$/, '')}…` : page.description;
  const title = (page.tagline ? `${name}: ${page.tagline}` : name).slice(0, 70);
  const business = {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    name,
    ...(summary && { description: summary }),
    ...(opts.url && { url: opts.url }),
    ...(opts.shareImage && { image: opts.shareImage }),
    ...(page.phone && { telephone: page.phone }),
    ...(page.email && { email: page.email }),
    ...(page.location && (skill.place === 'address' ? { address: page.location } : { areaServed: page.location })),
    ...(socials.length && { sameAs: socials.map(([, u]) => u) }),
  };

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; font-src 'self' data:; base-uri 'none'; form-action 'none'">
<title>${esc(title)}</title>
${summary ? `<meta name="description" content="${esc(summary)}">\n<meta property="og:description" content="${esc(summary)}">` : ''}
<meta property="og:title" content="${esc(title)}">
<meta property="og:type" content="website">
${opts.url ? `<link rel="canonical" href="${esc(opts.url)}">\n<meta property="og:url" content="${esc(opts.url)}">` : ''}
${opts.shareImage ? `<meta property="og:image" content="${esc(opts.shareImage)}">` : ''}
${opts.logo ? `<link rel="icon" href="${esc(opts.logo)}">` : ''}
<meta name="theme-color" content="${bg}">
<style>
${faces}
*{box-sizing:border-box}
body{margin:0;background:${footer};color:${fg};font:400 1.125rem/${look.leading} ${type.bodyStack};-webkit-font-smoothing:antialiased;font-synthesis:none}
h1,h2,.wordmark{font-family:${type.headingStack};font-weight:600;font-variation-settings:${type.axes};letter-spacing:-.015em;text-wrap:balance}
h1{margin:0;font-size:clamp(2.5rem,1.5rem + 4.4vw,4.75rem);line-height:1.05;overflow-wrap:break-word}
h2{margin:0 0 .75rem;font-size:1.75rem;line-height:1.15}
p{margin:0;overflow-wrap:break-word;text-wrap:pretty}
.brand,main{background:${bg}}
a{color:inherit;text-underline-offset:.22em}
a:focus-visible{outline:3px solid currentColor;outline-offset:3px}
img{display:block;max-width:100%}
.wrap{width:100%;max-width:1180px;margin:0 auto;padding-inline:clamp(1.25rem,4vw,3rem)}
.brand{padding-block:24px;border-bottom:1px solid ${line}}
.logo{width:auto;max-width:min(280px,64vw);height:auto;max-height:104px;object-fit:contain}
.logo.panel{padding:10px 14px;border-radius:6px;background:#fff}
.wordmark{font-size:1.625rem;line-height:1.15}
.description{margin-top:1.25rem;max-width:46ch;font-size:1.25rem;color:${dim}}
.buttons{display:flex;flex-wrap:wrap;gap:12px;margin-top:2rem}
.button{display:flex;align-items:center;justify-content:center;min-height:54px;padding:12px 26px;border:2px solid ${edge};border-radius:${look.radius};background:${main};color:${textOn(main)};font-weight:700;line-height:1.25;text-align:center;text-decoration:none}
.button.quiet{border:1px solid ${mix(bg, fg, 0.45)};background:transparent;color:${fg}}
.hero .wrap{padding-block:clamp(3.5rem,8vw,7rem)}
.words{max-width:820px}
.photo{width:100%;object-fit:cover}
.split .wrap{display:grid;align-items:center;gap:clamp(2.5rem,5vw,5rem)}
.split .photo{aspect-ratio:4/3;border-radius:${look.radius === '999px' ? '20px' : look.radius}}
@media(min-width:860px){.split .wrap{grid-template-columns:1.1fr 1fr}.split h1{font-size:clamp(2.5rem,1rem + 3.6vw,4rem)}}
.banner .photo{height:clamp(260px,42vw,520px)}
.cover{position:relative;display:flex;align-items:flex-end;min-height:min(680px,86vh);isolation:isolate;overflow:hidden}
.cover .photo{position:absolute;inset:0;z-index:-2;height:100%}
.cover::after{content:"";position:absolute;inset:0;z-index:-1;background:${bg};opacity:.8}
.cover .description{color:${fg}}
${look.hard ? `.split .photo{border:3px solid ${fg};box-shadow:8px 8px 0 ${fg}}.button{border-color:${fg};box-shadow:4px 4px 0 ${fg}}.button.quiet{border:2px solid ${fg};box-shadow:none}` : ''}
.details{background:${second};color:${onSecond}}
.details .wrap{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:40px 64px;padding-block:clamp(3rem,6vw,5rem)}
.menu .wrap{padding-block:clamp(3rem,6vw,5rem)}
.sheets{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr));align-items:start;gap:24px;margin-top:1.5rem}
.sheets img{width:100%;max-width:${opts.menu.length === 1 ? '720px' : 'none'};border:1px solid ${line}}
footer{background:${footer};color:${onFooter};font-size:1rem}
footer .wrap{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:4px 32px;padding-block:16px}
footer nav{display:flex;gap:24px}
footer a{display:flex;align-items:center;min-height:44px}
@media(max-width:560px){.button{width:100%}}
</style>
<script type="application/ld+json">${JSON.stringify(business).replace(/</g, '\\u003c')}</script>
</head>
<body>
${brand ? `<header class="brand"><div class="wrap">${brand}</div></header>` : ''}
<main>
${
  hero === 'cover'
    ? `<div class="hero cover">${photo}<div class="wrap">${words}</div></div>`
    : hero === 'split'
      ? `<div class="hero split"><div class="wrap">${words}${photo}</div></div>`
      : `<div class="hero ${hero}"><div class="wrap">${words}</div>${photo}</div>`
}
${details.length ? `<div class="details"><div class="wrap">${details.join('')}</div></div>` : ''}
${menu}
</main>
<footer><div class="wrap"><span>${esc(name)}</span>${socials.length ? `<nav aria-label="Social media">${socials.map(([l, u]) => `<a href="${esc(u)}">${l}</a>`).join('')}</nav>` : ''}</div></footer>
</body>
</html>`;
}
