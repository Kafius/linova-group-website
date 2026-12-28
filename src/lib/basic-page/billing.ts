// Payment and what happens to a page because of it.
import Stripe from 'stripe';
import { env } from './env';
import { editToken } from './http';
import { claimSlug, getRecord, loadPictures, savePictures, saveRecord, type PageRecord } from './store';
import { slugify } from '../../basic-page/page';
import { basicPlan, paymentsToOwn, type Billing } from '../../data/plans';
import { site } from '../../data/site';

/** Links in emails and at Stripe always use the real site, except in dev. */
export const origin = (requestUrl: URL) => (import.meta.env.DEV ? requestUrl.origin : env('BASIC_PAGE_ORIGIN') || site.url);

export function stripe() {
  const mock = import.meta.env.DEV ? env('STRIPE_MOCK_PORT') : '';
  return new Stripe(env('STRIPE_SECRET_KEY'), mock ? { host: '127.0.0.1', port: Number(mock), protocol: 'http' } : {});
}

export async function checkoutUrl(record: PageRecord, billing: Billing, base: string): Promise<string> {
  const once = billing === 'once';
  const metadata = { basic_page: record.id };
  const auto = env('STRIPE_AUTOMATIC_TAX') === 'true';
  const rate = env('STRIPE_TAX_RATE_ID');
  const session = await stripe().checkout.sessions.create({
    mode: once ? 'payment' : 'subscription',
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: 'cad',
          unit_amount: basicPlan.price[billing],
          tax_behavior: 'exclusive',
          product_data: { name: `Basic Page for ${record.page.name}` },
          ...(once ? {} : { recurring: { interval: billing === 'monthly' ? 'month' : 'year' } }),
        },
        ...(!auto && rate ? { tax_rates: [rate] } : {}),
      },
    ],
    ...(auto ? { automatic_tax: { enabled: true } } : {}),
    billing_address_collection: 'required',
    metadata,
    ...(once ? { customer_creation: 'always', payment_intent_data: { metadata }, invoice_creation: { enabled: true } } : { subscription_data: { metadata } }),
    success_url: `${base}/start/done?session={CHECKOUT_SESSION_ID}`,
    cancel_url: `${base}/start?back=1`,
  });
  if (!session.url) throw new Error('stripe gave no checkout address');
  return session.url;
}

const idOf = (v: string | { id: string } | null | undefined) => (typeof v === 'string' ? v : (v?.id ?? ''));

/** Puts a page online once its checkout is paid. Safe to run twice: Stripe's
 *  message and the thank-you page both call it, in either order. */
export async function publishPaid(session: Stripe.Checkout.Session, base: string): Promise<PageRecord | null> {
  const id = session.metadata?.basic_page;
  if (!id || session.status !== 'complete' || session.payment_status !== 'paid') return null;
  const record = await getRecord(id);
  if (!record) return null;
  if (record.status !== 'draft') return record;

  record.slug = await claimSlug(slugify(record.page.name), id);
  record.status = session.mode === 'payment' ? 'owned' : 'live';
  record.billing = session.mode === 'payment' ? 'once' : record.billing;
  record.customer = idOf(session.customer);
  record.subscription = idOf(session.subscription);
  // Draft pictures clear themselves out after 30 days; saving again keeps them.
  await savePictures(id, await loadPictures(record), false);
  await saveRecord(record);

  const page = `${base}/p/${record.slug}`;
  const edit = `${base}/start/edit#${editToken(id)}`;
  // Kept on the customer in Stripe so a lost edit link can always be found.
  if (record.customer) await stripe().customers.update(record.customer, { metadata: { basic_page_url: page, basic_page_edit: edit } }).catch((e) => console.error('[basic-page] customer note', e));
  await sendEditLink(session.customer_details?.email ?? '', record.page.name, page, edit).catch((e) => console.error('[basic-page] email', e));
  return record;
}

async function sendEditLink(to: string, name: string, page: string, edit: string) {
  const key = env('RESEND_API_KEY');
  if (!key || !to) return;
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: env('BASIC_PAGE_EMAIL_FROM') || 'The Linova Group <pages@thelinovagroup.com>',
      to,
      reply_to: 'ddeleon@thelinovagroup.com',
      subject: `${name} is online`,
      text: `Your page is online:\n${page}\n\nTo change your hours, photo or wording, or to manage your payments, open your private edit link:\n${edit}\n\nAnyone with the edit link can change your page, so keep it to yourself.\n\nIf you need a hand, reply to this email.\n\nDennis De Leon\nThe Linova Group`,
    }),
  });
  if (!res.ok) throw new Error(`resend answered ${res.status}`);
}

/** After two years of payments the page is theirs: stop billing, keep it up. */
export async function checkOwnership(subscriptionId: string, id: string) {
  const record = await getRecord(id);
  if (!record || record.billing === 'once' || !['live', 'owned'].includes(record.status)) return;
  if (record.status === 'live') {
    let paid = 0;
    for await (const invoice of stripe().invoices.list({ subscription: subscriptionId, status: 'paid', limit: 100 })) if (invoice.amount_paid > 0) paid++;
    if (paid < paymentsToOwn[record.billing]) return;
    // Marked as theirs first, so the "subscription ended" message that follows
    // can't take the page down.
    record.status = 'owned';
    await saveRecord(record);
  }
  // Also runs on a retry, so a hiccup at Stripe can never leave them paying.
  const sub = await stripe().subscriptions.retrieve(subscriptionId);
  if (sub.status !== 'canceled') await stripe().subscriptions.cancel(subscriptionId);
}

export async function takeOffline(id: string, opts: { evenIfOwned?: boolean } = {}) {
  const record = await getRecord(id);
  if (!record || record.status === 'draft' || record.status === 'offline') return;
  if (record.status === 'owned' && !opts.evenIfOwned) return;
  record.status = 'offline';
  await saveRecord(record);
}
