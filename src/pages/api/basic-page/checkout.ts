// Checks the page, saves it as a draft and sends the customer to pay.
import type { APIRoute } from 'astro';
import { cleanPage, limits, missing } from '../../../basic-page/page';
import { basicPageOpen, type Billing } from '../../../data/plans';
import { checkoutUrl, origin } from '../../../lib/basic-page/billing';
import { reviewPage } from '../../../lib/basic-page/claude';
import { ready } from '../../../lib/basic-page/env';
import { json, readJson, tooMany } from '../../../lib/basic-page/http';
import { looks } from '../../../lib/basic-page/looks';
import { findSkill } from '../../../lib/basic-page/skills';
import { allPictures, fileNames, newId, readPictures, savePictures, saveRecord, type PageRecord } from '../../../lib/basic-page/store';

export const prerender = false;

export const POST: APIRoute = async ({ request, url, clientAddress }) => {
  if (!basicPageOpen || !ready()) return json({ error: "Online checkout isn't open yet. Book a call and we'll set your page up with you." }, 503);
  const body = await readJson(request);
  const skill = findSkill(body?.page?.industry);
  const billing = body?.billing as Billing;
  if (!skill || !['monthly', 'yearly', 'once'].includes(billing)) return json({ error: 'Something is missing from your page. Go back a step and try again.' }, 400);
  if (body!.agreed !== true) return json({ error: 'Tick the box to agree to the Basic Page terms.' }, 400);

  const page = cleanPage(body!.page, skill, looks);
  const need = missing(page);
  if (need.length) return json({ error: `Your page still needs ${need.join(' and ')}.` }, 400);
  if (tooMany('checkout', clientAddress, 15)) return json({ error: 'Too many tries in an hour. Wait a little, or book a call.' }, 429);

  const pictures = readPictures(body!, skill.menuPictures, limits.menuPictures);
  if (!pictures) return json({ error: "One of your pictures didn't come through. Add it again." }, 400);

  try {
    const review = await reviewPage(page, allPictures(pictures));
    if (!review.allowed) {
      console.warn('[basic-page] held back', page.name, review.reason);
      return json({ error: review.reason || 'We need to look at this page with you before it goes online.', held: true }, 422);
    }
    const now = new Date().toISOString();
    const record: PageRecord = {
      id: newId(), status: 'draft', slug: '', page, ...fileNames(pictures),
      billing, customer: '', subscription: '', createdAt: now, updatedAt: now,
    };
    await savePictures(record.id, pictures, true);
    await saveRecord(record);
    return json({ url: await checkoutUrl(record, billing, origin(url)) });
  } catch (err) {
    console.error('[basic-page] checkout', err);
    return json({ error: "We couldn't open the payment page. Nothing was charged. Try again in a minute." }, 502);
  }
};
