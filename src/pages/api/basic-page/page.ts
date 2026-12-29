// One page, for the account that owns it: open it, save changes, or (once it is
// theirs) download it. The signed link does the same without an account: Linova
// uses it to help customers, and it carries a new page through signing up.
import type { APIRoute } from 'astro';
import { cleanPage, limits, missing } from '../../../basic-page/page';
import { renderPage } from '../../../basic-page/render';
import { origin } from '../../../lib/basic-page/billing';
import { currentUser } from '../../../lib/accounts/session';
import { reviewPage } from '../../../lib/basic-page/claude';
import { idFromToken, json, readJson, tooMany } from '../../../lib/basic-page/http';
import { findLook, looks } from '../../../lib/basic-page/looks';
import { findSkill } from '../../../lib/basic-page/skills';
import { allPictures, asDataUrl, fileNames, getRecord, linkSite, loadPictures, readPictures, savePictures, saveRecord, siteOf } from '../../../lib/basic-page/store';

export const prerender = false;

export const POST: APIRoute = async (context) => {
  const { request, url, clientAddress } = context;
  if (tooMany('edit', clientAddress, 120)) return json({ error: 'Too many tries in an hour. Wait a little.' }, 429);
  const body = await readJson(request);
  const user = await currentUser(context);
  const viaLink = idFromToken(body?.token);
  if (!viaLink && !user) return json({ error: 'Sign in to open this website.', signIn: true }, 401);
  const record = viaLink ? await getRecord(viaLink) : await siteOf(user!.id, body?.site);
  // A new page that already joined an account opens only for that account.
  if (!record || (viaLink && record.status === 'draft' && record.owner && record.owner !== user?.id)) return json({ error: "We couldn't find that website. Open it from your account, or send us a message." }, 404);
  const { id } = record;
  const skill = findSkill(record.page.industry);
  if (!skill) return json({ error: 'We need to fix something on our side. Send us a message.' }, 500);
  const base = origin(url);
  const address = `${base}/p/${record.slug}`;

  switch (body!.action) {
    case 'open': {
      if (viaLink && user && record.status === 'draft' && !record.owner) {
        record.owner = user.id;
        await saveRecord(record);
        await linkSite(user.id, id);
      }
      const p = await loadPictures(record);
      return json({ site: id, page: record.page, logo: asDataUrl(p.logo), photo: asDataUrl(p.photo), menu: p.menu.map(asDataUrl), status: record.status, billing: record.billing, address });
    }

    case 'save': {
      if (record.status === 'draft') return json({ error: 'This website is not online yet. Finish it from your account.' }, 409);
      if (record.status === 'offline') return json({ error: 'This website is offline, so changes are paused. Bring it back online from your account first.' }, 409);
      const page = cleanPage(body!.page, skill, looks);
      const need = missing(page);
      if (need.length) return json({ error: `Your page still needs ${need.join(' and ')}.` }, 400);
      const pictures = readPictures(body!, skill.menuPictures, limits.menuPictures);
      if (!pictures) return json({ error: "One of your pictures didn't come through. Add it again." }, 400);
      try {
        const review = await reviewPage(page, allPictures(pictures));
        if (!review.allowed) return json({ error: review.reason || 'We need to look at this change with you first.', held: true }, 422);
        await savePictures(id, pictures, false);
        // Read again: a payment message may have changed the status meanwhile.
        const latest = (await getRecord(id)) ?? record;
        await saveRecord({ ...latest, page, ...fileNames(pictures) });
        return json({ address });
      } catch (err) {
        console.error('[basic-page] save', err);
        return json({ error: "Your changes didn't save. Try again in a minute." }, 502);
      }
    }

    case 'download': {
      if (record.status !== 'owned') return json({ error: 'You can download the page once it is yours.' }, 409);
      const look = findLook(record.page.look) ?? looks[0];
      const type = (findLook(record.page.font) ?? look).type;
      const p = await loadPictures(record);
      // Everything goes inside the one file, fonts too, so it works anywhere.
      const inlined = new Map(
        await Promise.all(
          type.files.map(async ({ file }) => {
            const res = await fetch(new URL(`/fonts/demos/${file}`, url));
            if (!res.ok) throw new Error(`font ${file} answered ${res.status}`);
            return [file, `data:font/woff2;base64,${Buffer.from(await res.arrayBuffer()).toString('base64')}`] as const;
          }),
        ),
      );
      const html = renderPage(record.page, skill, look, type, {
        logo: asDataUrl(p.logo), photo: asDataUrl(p.photo), menu: p.menu.map(asDataUrl), font: (f) => inlined.get(f)!,
      });
      return json({ html, file: `${record.slug}.html` });
    }
  }
  return json({ error: 'Unknown request.' }, 400);
};
