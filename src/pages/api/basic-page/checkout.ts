// Saves a page someone is building, and sends them to pay when it is ready.
//
//   { save: true }   keep it in their account for later
//   otherwise        check it, then open the payment page
//
// Both need an account. A visitor without one gets their page kept and a link
// to sign up; the page joins the account as soon as they are in.
import type { APIRoute } from 'astro';
import { cleanPage, limits, missing } from '../../../basic-page/page';
import { basicPageOpen, type Billing } from '../../../data/plans';
import { currentUser } from '../../../lib/accounts/session';
import { checkoutUrl, origin } from '../../../lib/basic-page/billing';
import { reviewPage } from '../../../lib/basic-page/claude';
import { ready } from '../../../lib/basic-page/env';
import { editToken, json, readJson, tooMany } from '../../../lib/basic-page/http';
import { looks } from '../../../lib/basic-page/looks';
import { findSkill } from '../../../lib/basic-page/skills';
import { allPictures, fileNames, linkSite, newId, readPictures, savePictures, saveRecord, siteOf, type PageRecord } from '../../../lib/basic-page/store';

export const prerender = false;

export const POST: APIRoute = async (context) => {
  const { request, url, clientAddress } = context;
  if (!basicPageOpen || !ready()) return json({ error: "Online setup isn't open yet. Book a call and we'll set your page up with you." }, 503);
  const body = await readJson(request);
  const saving = body?.save === true;
  const skill = findSkill(body?.page?.industry);
  const billing = (saving ? (body!.billing ?? 'monthly') : body?.billing) as Billing;
  if (!skill || !['monthly', 'yearly', 'once'].includes(billing)) return json({ error: 'Something is missing from your page. Go back a step and try again.' }, 400);

  const page = cleanPage(body!.page, skill, looks);
  if (!saving) {
    if (body!.agreed !== true) return json({ error: 'Tick the box to agree to the Basic Page terms.' }, 400);
    const need = missing(page);
    if (need.length) return json({ error: `Your page still needs ${need.join(' and ')}.` }, 400);
  }

  const pictures = readPictures(body!, skill.menuPictures, limits.menuPictures);
  if (!pictures) return json({ error: "One of your pictures didn't come through. Add it again." }, 400);

  try {
    const user = await currentUser(context);
    if (tooMany(saving ? 'save' : 'checkout', user?.id ?? clientAddress, user ? (saving ? 60 : 15) : 8)) return json({ error: 'Too many tries in an hour. Wait a little, or book a call.' }, 429);

    const known = user && body!.site ? await siteOf(user.id, body!.site) : null;
    if (body!.site && user && !known) return json({ error: "We couldn't find that website in your account." }, 404);
    if (known && known.status !== 'draft') return json({ error: 'This website is already set up. Open it from your account.' }, 409);

    const now = new Date().toISOString();
    const record: PageRecord = {
      ...(known ?? { id: newId(), status: 'draft', slug: '', customer: '', subscription: '', paid: [], checkout: '', createdAt: now }),
      page, ...fileNames(pictures), billing, owner: user?.id ?? '', updatedAt: now,
    };
    const keep = async () => {
      await savePictures(record.id, pictures, true);
      await saveRecord(record);
      if (user) await linkSite(user.id, record.id);
    };

    if (!user) {
      await keep();
      return json({ signIn: `/account/sign-up?next=${encodeURIComponent(`/start?draft=${editToken(record.id)}${saving ? '&saved=1' : ''}`)}` });
    }
    if (saving) {
      await keep();
      return json({ site: record.id });
    }

    const review = await reviewPage(page, allPictures(pictures));
    if (!review.allowed) {
      console.warn('[basic-page] held back', page.name, review.reason);
      return json({ error: review.reason || 'We need to look at this page with you before it goes online.', held: true }, 422);
    }
    await keep();
    return json({ site: record.id, url: await checkoutUrl(record, billing, origin(url), user) });
  } catch (err) {
    console.error('[basic-page] checkout', err);
    return json({ error: saving ? "Your page didn't save. Try again in a minute." : "We couldn't open the payment page. Nothing was charged. Try again in a minute." }, 502);
  }
};
