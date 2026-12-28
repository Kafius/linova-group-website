// Reads the website a customer already has and fills in the form from it.
import type { APIRoute } from 'astro';
import { cleanPage, readColor, webAddress } from '../../../basic-page/page';
import { readSite } from '../../../lib/basic-page/claude';
import { env } from '../../../lib/basic-page/env';
import { json, readJson, tooMany } from '../../../lib/basic-page/http';
import { digest, fetchPicture, fetchPublic, stylesheets } from '../../../lib/basic-page/site-reader';
import { findLook, looks } from '../../../lib/basic-page/looks';
import { findSkill } from '../../../lib/basic-page/skills';

export const prerender = false;

export const POST: APIRoute = async ({ request, clientAddress }) => {
  if (!env('ANTHROPIC_API_KEY')) return json({ error: "This isn't switched on yet. You can still fill in the details yourself." }, 503);
  const body = await readJson(request, 5000);
  const skill = findSkill(body?.industry);
  const url = webAddress(body?.url);
  if (!skill || !url) return json({ error: "That doesn't look like a website address. Check it and try again." }, 400);
  if (tooMany('read', clientAddress, 12)) return json({ error: "You've read a lot of sites in the last hour. Fill in the details yourself, or try again later." }, 429);

  let site: ReturnType<typeof digest>;
  try {
    const got = await fetchPublic(url, 3_000_000, 'text/html');
    if (!/html/.test(got.type)) throw new Error(`not a page: ${got.type}`);
    const html = got.body.toString('utf8');
    const css = await Promise.all(stylesheets(html, got.url).map((u) => fetchPublic(u, 600_000, 'text/css').then((r) => r.body.toString('utf8'), () => '')));
    site = digest(html, got.url, css.join('\n'));
  } catch (err) {
    console.warn('[basic-page] read-site', (err as Error).message);
    return json({ error: "We couldn't open that website. Fill in the details yourself and we'll carry on from there." }, 422);
  }

  try {
    const [found, logos, photo] = await Promise.all([
      readSite(skill, site.text),
      Promise.all(site.logos.map(fetchPicture)),
      site.photo ? fetchPicture(site.photo) : '',
    ]);
    // Only colours that really are on the site, so nothing gets invented.
    const real = (c: string) => (site.colors.includes(readColor(c)) || ['#ffffff', '#111111'].includes(readColor(c)) ? readColor(c) : '');
    return json({
      page: cleanPage(found, skill, looks),
      colors: { main: real(found.colors.main), background: real(found.colors.background), second: real(found.colors.second) },
      font: findLook(found.font)?.id ?? '',
      logo: logos.find(Boolean) ?? '',
      photo,
    });
  } catch (err) {
    console.error('[basic-page] read-site', err);
    return json({ error: "We opened the site but couldn't read it. Fill in the details yourself and we'll carry on from there." }, 502);
  }
};
