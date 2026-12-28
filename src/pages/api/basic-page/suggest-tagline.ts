// Offers three taglines. Only runs when the customer presses "Suggest some".
import type { APIRoute } from 'astro';
import { cleanPage, limits } from '../../../basic-page/page';
import { suggestTaglines } from '../../../lib/basic-page/claude';
import { env } from '../../../lib/basic-page/env';
import { json, readJson, tooMany } from '../../../lib/basic-page/http';
import { looks } from '../../../lib/basic-page/looks';
import { findSkill } from '../../../lib/basic-page/skills';

export const prerender = false;

export const POST: APIRoute = async ({ request, clientAddress }) => {
  if (!env('ANTHROPIC_API_KEY')) return json({ error: "Suggestions aren't switched on yet. You can write your own, or leave it blank." }, 503);
  const body = await readJson(request, 20_000);
  const skill = findSkill(body?.page?.industry);
  if (!skill) return json({ error: 'Pick your kind of business first.' }, 400);
  const page = cleanPage(body!.page, skill, looks);
  if (!page.description) return json({ error: 'Fill in the description first, so there is something to work from.' }, 400);
  if (tooMany('tagline', clientAddress, 25)) return json({ error: "That's a lot of suggestions in an hour. Try again later, or write your own." }, 429);
  try {
    const { options } = await suggestTaglines(skill, page);
    const clean = options.map((o) => cleanPage({ tagline: o }, skill, looks).tagline).filter((o) => o && o.length <= limits.tagline);
    if (!clean.length) throw new Error('no usable suggestions');
    return json({ options: clean.slice(0, 3) });
  } catch (err) {
    console.error('[basic-page] tagline', err);
    return json({ error: "No suggestions came back. Try again, or write your own." }, 502);
  }
};
