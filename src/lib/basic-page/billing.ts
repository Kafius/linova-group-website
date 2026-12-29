// Payment and what happens to a page because of it.
import Stripe from 'stripe';
import { env } from './env';
import { editToken } from './http';
import { claimSlug, customerOf, getRecord, keepCustomer, linkSite, loadPictures, savePictures, saveRecord, type PageRecord } from './store';
import { slugify } from '../../basic-page/page';
import { findAddOn, type AddOn } from '../../data/addOns';
import { basicPlan, paymentsToOwn, type Billing } from '../../data/plans';
import { contact, site } from '../../data/site';

/** Links in emails and at Stripe always use the real site, except in dev. */
export const origin = (requestUrl: URL) => (import.meta.env.DEV ? requestUrl.origin : env('BASIC_PAGE_ORIGIN') || site.url);

export function stripe() {
  const mock = import.meta.env.DEV ? env('STRIPE_MOCK_PORT') : '';
  return new Stripe(env('STRIPE_SECRET_KEY'), mock ? { host: '127.0.0.1', port: Number(mock), protocol: 'http' } : {});
}

export const idOf = (v: string | { id: string } | null | undefined) => (typeof v === 'string' ? v : (v?.id ?? ''));

/* ── checkout ───────────────────────────────────────────────────── */

interface Buyer {
  id: string;
  email: string;
  name: string;
}

/** One Stripe customer per account, so every page, add-on and receipt is together. */
export async function customerFor(user: Buyer): Promise<string> {
  const known = await customerOf(user.id);
  if (known) return known;
  const made = await stripe().customers.create({ email: user.email, ...(user.name ? { name: user.name } : {}), metadata: { account: user.id } }, { idempotencyKey: `account-${user.id}` });
  return keepCustomer(user.id, made.id);
}

const tax = () => {
  const auto = env('STRIPE_AUTOMATIC_TAX') === 'true';
  const rate = env('STRIPE_TAX_RATE_ID');
  return { all: auto ? { automatic_tax: { enabled: true } } : {}, line: !auto && rate ? { tax_rates: [rate] } : {} };
};

interface Sale {
  customer: string;
  name: string;
  /** cents */
  amount: number;
  every: 'month' | 'year' | null;
  metadata: Record<string, string>;
  success: string;
  cancel: string;
  extra?: Partial<Stripe.Checkout.SessionCreateParams>;
}

async function openCheckout({ customer, name, amount, every, metadata, success, cancel, extra }: Sale) {
  const { all, line } = tax();
  const session = await stripe().checkout.sessions.create({
    mode: every ? 'subscription' : 'payment',
    customer,
    customer_update: { address: 'auto', name: 'auto' },
    line_items: [
      {
        quantity: 1,
        price_data: { currency: 'cad', unit_amount: amount, tax_behavior: 'exclusive', product_data: { name }, ...(every ? { recurring: { interval: every } } : {}) },
        ...line,
      },
    ],
    ...all,
    billing_address_collection: 'required',
    metadata,
    ...(every ? { subscription_data: { metadata } } : { payment_intent_data: { metadata }, invoice_creation: { enabled: true, invoice_data: { metadata } } }),
    success_url: success,
    cancel_url: cancel,
    ...extra,
  });
  if (!session.url) throw new Error('stripe gave no checkout address');
  return { id: session.id, url: session.url };
}

/** Opens the payment page for a draft, or for a page that went offline. */
export async function checkoutUrl(record: PageRecord, billing: Billing, base: string, user: Buyer): Promise<string> {
  // Only one payment page open per website, so nobody pays twice by accident.
  if (record.checkout) await stripe().checkout.sessions.expire(record.checkout).catch(() => undefined);
  const opened = await openCheckout({
    customer: await customerFor(user),
    name: `Basic Page for ${record.page.name}`,
    amount: basicPlan.price[billing],
    every: billing === 'once' ? null : billing === 'monthly' ? 'month' : 'year',
    metadata: { basic_page: record.id, account: user.id },
    success: `${base}/start/done?session={CHECKOUT_SESSION_ID}`,
    cancel: `${base}${record.status === 'draft' ? `/start?site=${record.id}` : `/account/site/${record.id}`}`,
  });
  record.checkout = opened.id;
  if (record.status === 'draft') record.billing = billing;
  await saveRecord(record);
  return opened.url;
}

export async function addOnCheckoutUrl(addOn: AddOn, base: string, user: Buyer): Promise<string> {
  const { url } = await openCheckout({
    customer: await customerFor(user),
    name: addOn.name,
    amount: addOn.price * 100,
    every: addOn.monthly ? 'month' : null,
    metadata: { add_on: addOn.id, account: user.id },
    success: `${base}/account/add-ons?bought={CHECKOUT_SESSION_ID}`,
    cancel: `${base}/account/add-ons`,
    extra: {
      custom_fields: [
        { key: 'business', label: { type: 'custom', custom: 'Business name' }, type: 'text' },
        { key: 'notes', label: { type: 'custom', custom: 'What do you need?' }, type: 'text', optional: true },
      ],
    },
  });
  return url;
}

export const portalUrl = async (customer: string, back: string) => (await stripe().billingPortal.sessions.create({ customer, return_url: back })).url;

/* ── going online ───────────────────────────────────────────────── */

/** Puts a page online once its checkout is paid. Safe to run twice: Stripe's
 *  message and the thank-you page both call it, in either order. */
export async function publishPaid(session: Stripe.Checkout.Session, base: string): Promise<PageRecord | null> {
  const id = session.metadata?.basic_page;
  if (!id || session.status !== 'complete' || session.payment_status !== 'paid') return null;
  const record = await getRecord(id);
  if (!record) return null;
  // A checkout counts once. Without this, opening an old thank-you page after
  // cancelling would put the page back online for free.
  if (record.paid.includes(session.id) || !['draft', 'offline'].includes(record.status)) return record;

  if (!record.slug) record.slug = await claimSlug(slugify(record.page.name), id);
  const sub = idOf(session.subscription);
  if (session.mode === 'payment') record.billing = 'once';
  else if (sub) {
    const every = (await stripe().subscriptions.retrieve(sub)).items?.data[0]?.price.recurring?.interval;
    if (every) record.billing = every === 'year' ? 'yearly' : 'monthly';
  }
  record.status = session.mode === 'payment' ? 'owned' : 'live';
  record.customer = idOf(session.customer);
  record.subscription = sub;
  record.paid = [...record.paid, session.id];
  record.checkout = '';
  // Draft pictures clear themselves out after 30 days; saving again keeps them.
  await savePictures(id, await loadPictures(record), false);
  await saveRecord(record);
  if (record.owner) await linkSite(record.owner, id);

  const page = `${base}/p/${record.slug}`;
  // Kept on the customer in Stripe so we can open a page for someone who asks for help.
  if (record.customer) await stripe().customers.update(record.customer, { metadata: { [`page_${id.slice(0, 12)}`]: page, [`edit_${id.slice(0, 12)}`]: `${base}/start/edit#${editToken(id)}` } }).catch((e) => console.error('[basic-page] customer note', e));
  const to = session.customer_details?.email ?? '';
  await email(to, `${record.page.name} is online`, `Your page is online:\n${page}\n\nTo change your hours, photo or wording, or to see your plan and payments, sign in:\n${base}/account\n\nIf you need a hand, reply to this email.\n\nDennis De Leon\nThe Linova Group`).catch((e) => console.error('[basic-page] email', e));
  return record;
}

/** Tells Dennis about a new add-on. Stripe emails him about the payment too. */
export async function addOnBought(session: Stripe.Checkout.Session) {
  const addOn = findAddOn(session.metadata?.add_on);
  if (!addOn || session.payment_status !== 'paid') return;
  const answers = (session.custom_fields ?? []).map((f) => `${f.label.custom ?? f.key}: ${f.text?.value ?? ''}`).join('\n');
  await email(contact.email, `New add-on: ${addOn.name}`, `${session.customer_details?.name ?? 'A customer'} (${session.customer_details?.email ?? ''}) bought ${addOn.name}, $${addOn.price}${addOn.monthly ? ' a month' : ''}.\n\n${answers}`);
}

async function email(to: string, subject: string, text: string) {
  const key = env('RESEND_API_KEY');
  if (!key || !to) return;
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: env('BASIC_PAGE_EMAIL_FROM') || 'The Linova Group <pages@thelinovagroup.com>', to, reply_to: contact.email, subject, text }),
  });
  if (!res.ok) throw new Error(`resend answered ${res.status}`);
}

/* ── the plan, once it is running ───────────────────────────────── */

export const monthsToOwn = paymentsToOwn.monthly;

/** Months paid for so far. A yearly payment counts as 12, so switching between
 *  monthly and yearly never loses anyone their progress. */
export async function monthsPaid(subscription: string): Promise<number> {
  let months = 0;
  for await (const invoice of stripe().invoices.list({ subscription, status: 'paid', limit: 100 })) {
    if (invoice.amount_paid <= 0) continue;
    const days = Math.max(0, ...(invoice.lines?.data ?? []).filter((l) => l.amount > 0).map((l) => (l.period.end - l.period.start) / 86_400));
    months += days > 300 ? 12 : 1;
  }
  return months;
}

export interface PlanState {
  /** 'gone' once the subscription has ended */
  status: 'active' | 'late' | 'ending' | 'gone';
  /** when the next payment is, or when it ends */
  date: Date | null;
}

export function planState(sub: Stripe.Subscription): PlanState {
  const end = sub.items?.data[0]?.current_period_end;
  const date = end ? new Date(end * 1000) : null;
  if (['canceled', 'incomplete_expired', 'incomplete'].includes(sub.status)) return { status: 'gone', date: null };
  if (sub.cancel_at_period_end) return { status: 'ending', date };
  return { status: ['past_due', 'unpaid', 'paused'].includes(sub.status) ? 'late' : 'active', date };
}

export const setEnding = (subscription: string, ending: boolean) => stripe().subscriptions.update(subscription, { cancel_at_period_end: ending });

const yearly = (sub: Stripe.Subscription) => ({
  id: sub.items.data[0].id,
  price_data: { currency: 'cad', product: idOf(sub.items.data[0].price.product as string), unit_amount: basicPlan.price.yearly, tax_behavior: 'exclusive' as const, recurring: { interval: 'year' as const } },
});

/** What switching to yearly costs today, with unused monthly time taken off. */
export async function yearlyToday(sub: Stripe.Subscription): Promise<{ cents: number; at: number }> {
  const at = Math.floor(Date.now() / 1000);
  const preview = await stripe().invoices.createPreview({
    customer: idOf(sub.customer),
    subscription: sub.id,
    subscription_details: { items: [yearly(sub)], proration_behavior: 'always_invoice', proration_date: at },
  });
  return { cents: preview.amount_due, at };
}

/** Charges the card on file. If the card is refused, nothing changes. */
export async function switchToYearly(record: PageRecord, sub: Stripe.Subscription, at: number) {
  await stripe().subscriptions.update(sub.id, { items: [yearly(sub)], proration_behavior: 'always_invoice', proration_date: at, payment_behavior: 'error_if_incomplete' });
  await saveRecord({ ...((await getRecord(record.id)) ?? record), billing: 'yearly' });
}

/** After two years of payments the page is theirs: stop billing, keep it up. */
export async function checkOwnership(subscriptionId: string, id: string) {
  const record = await getRecord(id);
  if (!record || record.billing === 'once' || !['live', 'owned'].includes(record.status)) return;
  if (record.status === 'live') {
    if ((await monthsPaid(subscriptionId)) < monthsToOwn) return;
    // Marked as theirs first, so the "subscription ended" message that follows
    // can't take the page down.
    record.status = 'owned';
    await saveRecord(record);
  }
  // Also runs on a retry, so a hiccup at Stripe can never leave them paying.
  const sub = await stripe().subscriptions.retrieve(subscriptionId);
  if (sub.status !== 'canceled') await stripe().subscriptions.cancel(subscriptionId);
}

/** `subscription` is the plan that ended. An old one ending must not take down a
 *  page that has since been paid for again. */
export async function takeOffline(id: string, opts: { evenIfOwned?: boolean; subscription?: string } = {}) {
  const record = await getRecord(id);
  if (!record || record.status === 'draft' || record.status === 'offline') return;
  if (record.status === 'owned' && !opts.evenIfOwned) return;
  if (opts.subscription && record.subscription && record.subscription !== opts.subscription) return;
  record.status = 'offline';
  await saveRecord(record);
}
