// What a Basic Page is made of, and the one function that cleans it.
// Shared by the browser (live preview) and the server (checkout, publishing),
// so nothing here may import server-only code.
//
// A Basic Page is deliberately small: one description, one location, one photo.
// The Google map, the written-out menu and the contact form belong to the
// One Pager and up.

export type Hero = 'cover' | 'split' | 'banner';

export interface Colors {
  /** buttons and links */
  main: string;
  /** behind the top of the page */
  background: string;
  /** behind the hours and contact details */
  second: string;
}

/** A template: the look of one of the sample sites. */
export interface Look {
  id: string;
  label: string;
  hero: Hero;
  /** thick outline and a hard shadow, as on the food truck */
  hard: boolean;
  colors: Colors;
  radius: string;
  leading: string;
  type: {
    heading: string;
    body: string;
    headingStack: string;
    bodyStack: string;
    axes: string;
    files: { family: string; file: string; weight: string }[];
  };
}

/** The settings half of a skill file (src/basic-page/skills/*.md). */
export interface SkillSettings {
  id: string;
  name: string;
  group: string;
  order: number;
  templates: string[];
  lead: string;
  links: { key: string; ask: string; button: string }[];
  place: 'address' | 'area';
  menuPictures: boolean;
  photoAsk: string;
  descriptionAsk: string;
}

export interface PageData {
  industry: string;
  /** which template the layout comes from */
  look: string;
  /** which template the fonts come from; the same one unless they changed it */
  font: string;
  colors: Colors;
  /** a white panel behind a logo that gets lost on the background */
  logoPanel: boolean;
  name: string;
  /** their own words; blank means the page leads with the business name */
  tagline: string;
  description: string;
  phone: string;
  email: string;
  location: string;
  hours: string[];
  links: Record<string, string>;
  instagram: string;
  facebook: string;
  tiktok: string;
}

export const limits = { name: 60, tagline: 80, description: 300, phone: 25, email: 120, location: 140, line: 60, hours: 7, menuPictures: 4 };

const text = (v: unknown, max: number) =>
  (typeof v === 'string' ? v : '')
    .replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);

const lines = (v: unknown, count: number) =>
  (Array.isArray(v) ? v : typeof v === 'string' ? v.split('\n') : [])
    .map((l) => text(l, limits.line))
    .filter(Boolean)
    .slice(0, count);

/** Understands #c8201f, c8201f, #c21, rgb(200, 32, 31) and 200, 32, 31. */
export function readColor(v: unknown): string {
  const raw = text(v, 60).toLowerCase();
  const hex = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/.exec(raw)?.[1];
  if (hex) return `#${hex.length === 3 ? [...hex].map((c) => c + c).join('') : hex}`;
  const rgb = /^(?:rgba?\()?\s*(\d{1,3})\s*[, ]\s*(\d{1,3})\s*[, ]\s*(\d{1,3})\s*(?:[,/]\s*(?:1|1\.0+|100%)\s*)?\)?$/.exec(raw);
  if (!rgb) return '';
  const n = rgb.slice(1, 4).map(Number);
  return n.every((x) => x <= 255) ? `#${n.map((x) => x.toString(16).padStart(2, '0')).join('')}` : '';
}
export const asRgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ');

/** A web address people can be sent to, or ''. Only http(s) ever gets through. */
export function webAddress(v: unknown): string {
  let raw = text(v, 400);
  if (!raw) return '';
  if (!/^[a-z][a-z0-9+.-]*:/i.test(raw)) raw = `https://${raw}`;
  try {
    const url = new URL(raw);
    if (!['http:', 'https:'].includes(url.protocol) || !url.hostname.includes('.') || url.username) return '';
    return url.href;
  } catch {
    return '';
  }
}

const socialHosts = {
  instagram: ['instagram.com', 'https://www.instagram.com/'],
  facebook: ['facebook.com', 'https://www.facebook.com/'],
  tiktok: ['tiktok.com', 'https://www.tiktok.com/@'],
} as const;

/** Takes "@name", "name" or a full link and gives back a link on that network. */
export function socialAddress(network: keyof typeof socialHosts, v: unknown): string {
  const raw = text(v, 200);
  if (!raw) return '';
  const [host, base] = socialHosts[network];
  if (/[/:]/.test(raw)) {
    const url = webAddress(raw);
    if (!url) return '';
    const h = new URL(url).hostname;
    return h === host || h.endsWith(`.${host}`) ? url : '';
  }
  const handle = raw.replace(/^@/, '');
  return /^[\w.-]{1,60}$/.test(handle) ? base + handle : '';
}

export function cleanPage(input: unknown, skill: SkillSettings, looks: Look[]): PageData {
  const v = (input && typeof input === 'object' ? input : {}) as Record<string, any>;
  const find = (id: unknown) => looks.find((l) => l.id === id);
  const look = find(v.look) ?? find(skill.templates[0])!;
  const email = text(v.email, limits.email);
  const phone = text(v.phone, limits.phone);
  return {
    industry: skill.id,
    look: look.id,
    font: (find(v.font) ?? look).id,
    colors: {
      main: readColor(v.colors?.main) || look.colors.main,
      background: readColor(v.colors?.background) || look.colors.background,
      second: readColor(v.colors?.second) || look.colors.second,
    },
    logoPanel: v.logoPanel === true,
    name: text(v.name, limits.name),
    tagline: text(v.tagline, limits.tagline),
    description: text(v.description, limits.description),
    phone: phone.replace(/\D/g, '').length >= 7 ? phone : '',
    email: /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(email) ? email : '',
    location: text(v.location, limits.location),
    hours: lines(v.hours, limits.hours),
    links: Object.fromEntries(skill.links.map((l) => [l.key, webAddress(v.links?.[l.key])]).filter(([, u]) => u)),
    instagram: socialAddress('instagram', v.instagram),
    facebook: socialAddress('facebook', v.facebook),
    tiktok: socialAddress('tiktok', v.tiktok),
  };
}

/** What still has to be filled in before the page can be published. */
export function missing(page: PageData): string[] {
  const out: string[] = [];
  if (!page.name) out.push('your business name');
  if (!page.phone && !page.email && !Object.keys(page.links).length) out.push('a phone number, an email or a link');
  return out;
}

export const slugify = (name: string) =>
  name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f'’]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
    .replace(/-+$/, '') || 'my-business';
