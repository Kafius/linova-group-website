// The five website plans: single source of truth for /plans, /start and the
// checkout. Prices are in cents so the checkout never does decimal maths.

export type Billing = 'monthly' | 'yearly' | 'once';

export interface Plan {
  id: 'basic' | 'one-pager' | 'starter' | 'standard' | 'business';
  name: string;
  detail: string;
  /** What the /plans card lists. The first five lines answer the same questions
   *  in the same order on every plan (pages, design, changes before launch,
   *  updates after launch, menu or selling), and each plan has one more line
   *  than the plan before it. Keep both when editing. industryPlans.ts swaps
   *  some lines for each industry. */
  adds: string[];
  price: Record<Billing, number>;
  /** true = the customer sets it up alone on /start; false = book a call */
  selfServe: boolean;
}

export const plans: Plan[] = [
  {
    id: 'basic',
    name: 'Basic Page',
    detail: 'One page from our template: your logo, hours, location, phone, and a link to your menu or booking.',
    adds: [
      '1 page',
      'Template design in your colours',
      'Preview before it goes live',
      'Hosting and security updates',
      'Your menu photos or booking link',
      'Hours, location and phone',
    ],
    price: { monthly: 999, yearly: 9590, once: 19900 },
    selfServe: true,
  },
  {
    id: 'one-pager',
    name: 'One Pager',
    detail: 'One page designed for you, with your full menu or services and a contact form.',
    adds: [
      '1 long, scrolling page',
      'Custom design, not a template',
      '1 round of changes before launch',
      'Hosting and security updates',
      'Your full menu or services',
      'Contact form and Google map',
      'Works with your own web address',
    ],
    price: { monthly: 1999, yearly: 19190, once: 49900 },
    selfServe: false,
  },
  {
    id: 'starter',
    name: 'Starter',
    detail: '2 to 5 pages, Google search setup, and online ordering with Clover or online booking.',
    adds: [
      '2 to 5 pages',
      'Custom design on every page',
      '2 rounds of changes before launch',
      'Up to 1 hour of updates a month',
      'Online ordering for pickup with Clover',
      'Google search setup',
      'Search keywords picked for you',
      'Monthly backups',
    ],
    price: { monthly: 4999, yearly: 47990, once: 99900 },
    selfServe: false,
  },
  {
    id: 'standard',
    name: 'Standard',
    detail: '6 to 10 pages, an online store, visitor reports, and pages you can edit yourself.',
    adds: [
      '6 to 10 pages',
      'Custom design, plus help with your wording',
      '3 rounds of changes before launch',
      'Up to 1 hour of updates a month',
      'Online store in place of Clover ordering',
      'Secure card checkout',
      'Pages you can edit yourself',
      'Visitor reports',
      'Blog or news section',
    ],
    price: { monthly: 9999, yearly: 95990, once: 199900 },
    selfServe: false,
  },
  {
    id: 'business',
    name: 'Business',
    detail: '11 to 20 pages, everything in Standard, plus online booking and priority support.',
    adds: [
      '11 to 20 pages',
      'Advanced page layouts',
      'Unlimited changes before launch',
      'Up to 3 hours of updates a month',
      'Online store and online booking',
      'Automatic booking confirmations',
      'Bookings sync to your calendar',
      'Pages built to collect leads',
      'Priority support',
      'Speed tuning',
    ],
    price: { monthly: 19999, yearly: 191990, once: 399900 },
    selfServe: false,
  },
];

export const basicPlan = plans[0];

/** How many paid bills until the customer owns the site outright (2 years). */
export const paymentsToOwn: Record<Exclude<Billing, 'once'>, number> = { monthly: 24, yearly: 2 };

/** A yearly price shown as its monthly cost. Wherever this is used, show the
 *  yearly bill beside it, because that is the amount the customer is charged. */
export const yearlyPerMonth = (plan: Plan) => Math.round(plan.price.yearly / 12);

/** Worked out from the prices, so the saving and the prices can't disagree. */
export const yearlyOff = Math.round((1 - basicPlan.price.yearly / (basicPlan.price.monthly * 12)) * 100);

export const money = (cents: number) =>
  `$${(cents / 100).toLocaleString('en-CA', {
    minimumFractionDigits: cents % 100 ? 2 : 0,
    maximumFractionDigits: 2,
  })}`;

/** The builder stays closed to the public until this is set to "true", so the
 *  code can be merged before the Stripe, Claude and storage keys exist. */
export const basicPageOpen = import.meta.env.PUBLIC_BASIC_PAGE_OPEN === 'true';
