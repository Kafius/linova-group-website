// Picks the fonts and colours that go with an uploaded logo.
import type { APIRoute } from 'astro';
import { readColor } from '../../../basic-page/page';
import { matchLogo } from '../../../lib/basic-page/claude';
import { env } from '../../../lib/basic-page/env';
import { json, readJson, tooMany } from '../../../lib/basic-page/http';
import { findLook } from '../../../lib/basic-page/looks';
import { readPicture } from '../../../lib/basic-page/store';

export const prerender = false;

export const POST: APIRoute = async ({ request, clientAddress }) => {
  if (!env('ANTHROPIC_API_KEY')) return json({ error: "Logo matching isn't switched on yet. Pick the colours and fonts yourself." }, 503);
  const body = await readJson(request, 1_400_000);
  const logo = readPicture(body?.logo);
  if (!logo) return json({ error: "That logo didn't come through. Add it again." }, 400);
  if (tooMany('logo', clientAddress, 20)) return json({ error: 'Too many tries in an hour. Pick the colours and fonts yourself.' }, 429);
  const found = (Array.isArray(body!.colors) ? body!.colors : []).map(readColor).filter(Boolean).slice(0, 8);
  try {
    const { colors, font } = await matchLogo(logo, found);
    const allowed = (c: string) => (found.includes(readColor(c)) || ['#ffffff', '#111111'].includes(readColor(c)) ? readColor(c) : '');
    return json({ colors: { main: allowed(colors.main), background: allowed(colors.background), second: allowed(colors.second) }, font: findLook(font)?.id ?? '' });
  } catch (err) {
    console.error('[basic-page] match-logo', err);
    return json({ error: "We couldn't match your logo. Pick the colours and fonts yourself." }, 502);
  }
};
