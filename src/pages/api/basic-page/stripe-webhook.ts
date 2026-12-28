// Stripe tells us here when a page is paid for, cancelled or refunded.
// Any failure answers 500 so Stripe sends the message again.
import type { APIRoute } from 'astro';
import type Stripe from 'stripe';
import { checkOwnership, origin, publishPaid, stripe, takeOffline } from '../../../lib/basic-page/billing';
import { env, ready } from '../../../lib/basic-page/env';

export const prerender = false;

const idOf = (v: string | { id: string } | null | undefined) => (typeof v === 'string' ? v : (v?.id ?? ''));

export const POST: APIRoute = async ({ request, url }) => {
  if (!ready()) return new Response('not configured', { status: 503 });
  let event: Stripe.Event;
  try {
    event = await stripe().webhooks.constructEventAsync(await request.text(), request.headers.get('stripe-signature') ?? '', env('STRIPE_WEBHOOK_SECRET'));
  } catch {
    return new Response('bad signature', { status: 400 });
  }

  try {
    switch (event.type) {
      case 'checkout.session.completed':
      case 'checkout.session.async_payment_succeeded':
        await publishPaid(event.data.object, origin(url));
        break;
      case 'invoice.paid': {
        const sub = event.data.object.parent?.subscription_details;
        const id = sub?.metadata?.basic_page;
        if (id) await checkOwnership(idOf(sub!.subscription), id);
        break;
      }
      case 'customer.subscription.deleted': {
        const id = event.data.object.metadata.basic_page;
        if (id) await takeOffline(id);
        break;
      }
      case 'charge.refunded': {
        // Only a full refund of a one-time purchase takes the page down.
        const charge = event.data.object;
        const intent = idOf(charge.payment_intent);
        if (charge.refunded && intent) {
          const id = (await stripe().paymentIntents.retrieve(intent)).metadata.basic_page;
          if (id) await takeOffline(id, { evenIfOwned: true });
        }
        break;
      }
    }
  } catch (err) {
    console.error('[basic-page] webhook', event.type, err);
    return new Response('failed', { status: 500 });
  }
  return new Response('ok');
};
