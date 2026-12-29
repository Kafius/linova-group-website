// The three service pages. `groups` are slugs from services.ts, in order.
export const servicePages = [
  {
    id: 'websites', name: 'Websites', href: '/services/websites',
    line: 'We design it, build it, host it and keep it up to date.',
    groups: ['web-design-development', 'analytics-seo-support'],
  },
  {
    id: 'marketing', name: 'Marketing', href: '/services/marketing',
    line: 'Google, social media, ads and design, run for you by people.',
    groups: ['marketing-strategy-campaigns', 'social-media-content', 'brand-graphic-design'],
  },
  {
    id: 'payments', name: 'Payment processing', href: '/services/payment-processing',
    line: 'Take cards in your shop and online with Clover or Square.',
    groups: [],
  },
] as const;

export type ServicePageId = (typeof servicePages)[number]['id'];
export const servicePage = (id: ServicePageId) => servicePages.find((p) => p.id === id)!;
/** Which page a group from services.ts lives on. */
export const pageForGroup = (slug: string) => servicePages.find((p) => (p.groups as readonly string[]).includes(slug))!;
