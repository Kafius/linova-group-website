// Fetches a customer's current website so Claude can read it.
//
// The address comes from a stranger, so this must never be usable to reach
// anything private: only http(s) on the normal ports, and every connection is
// checked at the moment the name is looked up, on every redirect too.
import http from 'node:http';
import https from 'node:https';
import { lookup as dnsLookup } from 'node:dns';
import { BlockList, isIP } from 'node:net';
import { brotliDecompressSync, gunzipSync, inflateSync } from 'node:zlib';
import { readColor } from '../../basic-page/page';

const blocked = new BlockList();
for (const [ip, bits] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12],
  ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24],
  ['224.0.0.0', 4], ['240.0.0.0', 4],
] as const) blocked.addSubnet(ip, bits, 'ipv4');

/** For IPv6 only ordinary public addresses (2000::/3) pass, minus the ranges
 *  that wrap an IPv4 address inside. */
const publicV6 = new BlockList();
publicV6.addSubnet('2000::', 3, 'ipv6');
const wrappedV6 = new BlockList();
wrappedV6.addSubnet('2001::', 23, 'ipv6');
wrappedV6.addSubnet('2001:db8::', 32, 'ipv6');
wrappedV6.addSubnet('2002::', 16, 'ipv6');

export function isPublicAddress(ip: string) {
  const kind = isIP(ip);
  if (kind === 4) return !blocked.check(ip, 'ipv4');
  if (kind === 6) return publicV6.check(ip, 'ipv6') && !wrappedV6.check(ip, 'ipv6');
  return false;
}

const safeLookup: typeof dnsLookup = ((host: string, options: any, done: any) => {
  dnsLookup(host, { ...options, all: true }, (err, found) => {
    if (err) return done(err);
    const list = found as unknown as { address: string; family: number }[];
    if (!list.length || !list.every((a) => isPublicAddress(a.address))) return done(new Error('address not allowed'));
    if (options.all) return done(null, list);
    done(null, list[0].address, list[0].family);
  });
}) as typeof dnsLookup;

interface Fetched {
  url: string;
  type: string;
  body: Buffer;
}

export async function fetchPublic(address: string, maxBytes: number, accept: string, hops = 4): Promise<Fetched> {
  const url = new URL(address);
  const host = url.hostname.replace(/^\[|\]$/g, '');
  if (!['http:', 'https:'].includes(url.protocol) || url.port || url.username) throw new Error('address not allowed');
  if (isIP(host) && !isPublicAddress(host)) throw new Error('address not allowed');

  const res = await new Promise<{ next?: string; type: string; body: Buffer }>((resolve, reject) => {
    const req = (url.protocol === 'https:' ? https : http).get(
      url,
      {
        lookup: safeLookup,
        signal: AbortSignal.timeout(9000),
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; LinovaPageBuilder/1.0; +https://www.thelinovagroup.com)', Accept: accept, 'Accept-Encoding': 'gzip, br' },
      },
      (r) => {
        const code = r.statusCode ?? 0;
        if (code >= 300 && code < 400 && r.headers.location) {
          r.destroy();
          return resolve({ next: new URL(r.headers.location, url).href, type: '', body: Buffer.alloc(0) });
        }
        if (code !== 200) {
          r.destroy();
          return reject(new Error(`site answered ${code}`));
        }
        const parts: Buffer[] = [];
        let size = 0;
        r.on('data', (d: Buffer) => {
          size += d.length;
          if (size > maxBytes) r.destroy(new Error('too large'));
          else parts.push(d);
        });
        r.on('error', reject);
        r.on('end', () => {
          try {
            const raw = Buffer.concat(parts);
            const how = String(r.headers['content-encoding'] ?? '').toLowerCase();
            const opts = { maxOutputLength: maxBytes };
            const body = how === 'br' ? brotliDecompressSync(raw, opts) : how === 'gzip' ? gunzipSync(raw, opts) : how === 'deflate' ? inflateSync(raw, opts) : raw;
            resolve({ type: String(r.headers['content-type'] ?? '').split(';')[0].trim().toLowerCase(), body });
          } catch (err) {
            reject(err);
          }
        });
      },
    );
    req.on('error', reject);
  });

  if (res.next) {
    if (hops <= 0) throw new Error('too many redirects');
    return fetchPublic(res.next, maxBytes, accept, hops - 1);
  }
  return { url: url.href, type: res.type, body: res.body };
}

/* ── turning the HTML into something worth reading ──────────────── */

const named: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘', copy: '©', eacute: 'é' };
const decode = (s: string) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (all, code: string) => {
    if (code[0] !== '#') return named[code.toLowerCase()] ?? all;
    const n = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : Number(code.slice(1));
    return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '';
  });

const attr = (tag: string, name: string) => {
  const m = new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i').exec(tag);
  return m ? decode(m[1] ?? m[2] ?? m[3] ?? '').trim() : '';
};
const absolute = (href: string, base: string) => {
  try {
    const u = new URL(href, base);
    return /^https?:$/.test(u.protocol) ? u.href : '';
  } catch {
    return '';
  }
};

/** The page's own stylesheets, where most sites keep their colours and fonts. */
export const stylesheets = (html: string, base: string) =>
  (html.match(/<link\b[^>]*>/gi) ?? [])
    .filter((t) => /stylesheet/i.test(attr(t, 'rel')))
    .map((t) => absolute(attr(t, 'href'), base))
    .filter(Boolean)
    .slice(0, 4);

export function digest(html: string, base: string, css = '') {
  const tags = (name: string) => html.match(new RegExp(`<${name}\\b[^>]*>`, 'gi')) ?? [];
  const meta = (key: string) => {
    const tag = tags('meta').find((t) => [attr(t, 'name'), attr(t, 'property')].some((v) => v.toLowerCase() === key));
    return tag ? attr(tag, 'content') : '';
  };

  const counts = new Map<string, number>();
  const styled = `${html}\n${css}`;
  for (const [found] of styled.matchAll(/#(?:[0-9a-f]{6}|[0-9a-f]{3})\b(?!;?[a-z-]*["'][^>]*href)|rgb\(\s*\d{1,3}\s*[, ]\s*\d{1,3}\s*[, ]\s*\d{1,3}\s*\)/gi)) {
    const full = readColor(found);
    if (full) counts.set(full, (counts.get(full) ?? 0) + 1);
  }
  const families = new Map<string, number>();
  for (const [, stack] of styled.matchAll(/font-family\s*:\s*([^;}"<]{2,120})/gi)) {
    const first = stack.split(',')[0].replace(/["']/g, '').trim();
    if (first && !/^(var\(|inherit|initial|sans-serif|serif|monospace|system-ui)/i.test(first)) families.set(first, (families.get(first) ?? 0) + 1);
  }
  for (const t of tags('link')) for (const [, f] of attr(t, 'href').matchAll(/fonts\.googleapis\.com|[?&]family=([^&:]+)/gi)) if (f) families.set(decodeURIComponent(f.replace(/\+/g, ' ')), 99);
  const theme = readColor(meta('theme-color'));
  const colors = [...new Set([...(theme ? [theme] : []), ...[...counts].sort((a, b) => b[1] - a[1]).map(([c]) => c)])].slice(0, 16);

  const links = new Map<string, string>();
  for (const [, open, label] of html.matchAll(/(<a\b[^>]*>)([\s\S]{0,300}?)<\/a>/gi)) {
    const href = attr(open, 'href');
    const url = /^(tel|mailto):/i.test(href) ? href : absolute(href, base);
    if (url && !links.has(url) && links.size < 70) links.set(url, decode(label.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim().slice(0, 60));
  }

  const data = [...html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1].trim()).join('\n').slice(0, 5000);
  const words = decode(
    html
      .replace(/<!--[\s\S]*?-->/g, ' ')
      .replace(/<(script|style|noscript|svg|template)\b[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<(br|\/p|\/li|\/h[1-6]|\/div|\/tr)\b[^>]*>/gi, '\n')
      .replace(/<[^>]+>/g, ' '),
  )
    .replace(/[ \t\r]+/g, ' ')
    .replace(/\s*\n\s*/g, '\n')
    .trim()
    .slice(0, 14_000);

  const titled = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html);
  const text = [
    `Address: ${base}`,
    `Title: ${titled ? decode(titled[1]).trim() : ''}`,
    `Description: ${meta('description')}`,
    `Colours used: ${colors.join(', ')}`,
    `Fonts used: ${[...families].sort((a, b) => b[1] - a[1]).map(([f]) => f).slice(0, 6).join(', ')}`,
    `Business data: ${data}`,
    `Web addresses:\n${[...links].map(([u, l]) => `${u} (${l})`).join('\n')}`,
    `Words on the page:\n${words}`,
  ].join('\n\n');

  // Pictures called "logo" first, then the icon phones use for the site.
  const imgs = tags('img');
  const logos = [
    ...imgs.filter((t) => /logo/i.test(t)).map((t) => attr(t, 'src') || attr(t, 'data-src')),
    ...tags('link').filter((t) => /apple-touch-icon/i.test(attr(t, 'rel'))).map((t) => attr(t, 'href')),
  ];
  return {
    text,
    colors,
    logos: [...new Set(logos.map((l) => absolute(l, base)).filter(Boolean))].slice(0, 3),
    photo: absolute(meta('og:image'), base),
  };
}

/** Downloads a picture and hands it to the browser, which redraws it there. */
export async function fetchPicture(url: string): Promise<string> {
  try {
    const got = await fetchPublic(url, 4_000_000, 'image/*');
    if (!/^image\/(png|jpeg|webp|gif|svg\+xml|avif)$/.test(got.type) || got.body.length < 100) return '';
    return got.body.length > 1_600_000 ? '' : `data:${got.type};base64,${got.body.toString('base64')}`;
  } catch {
    return '';
  }
}
