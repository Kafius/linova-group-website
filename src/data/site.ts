// Site-wide constants. Values that are still unknown are read from env and
// noted in the README (§0 of the rebuild brief).

export const site = {
  name: 'The Linova Group',
  shortName: 'Linova',
  // Vercel serves www and 301s the apex to it, so this is the canonical host.
  // Canonicals, og:url and JSON-LD are all built from it (BaseLayout,
  // lib/jsonld). If the apex is ever made primary in Vercel, change this and
  // `site` in astro.config.mjs together — they must always agree with what is
  // actually served, or every canonical points at a redirect.
  url: 'https://www.thelinovagroup.com',
  tagline: 'Machine-fast delivery. Human-real marketing.',
  description:
    'Web design, development, and marketing for small and mid-sized businesses across the GTA, Canada, and the US — a fast build system plus a human marketing team.',
  founder: 'Dennis De Leon',
  region: 'ON',
  country: 'CA',
  areaServed: ['Greater Toronto Area', 'Canada', 'United States'],
  logo: '/linova-logo.svg',
  ogImage: '/og/default.png',
} as const;

export const nav = {
  /** The header, in Dennis's order. */
  links: [
    { href: '/about', label: 'About' },
    { href: '/services', label: 'Services' },
    { href: '/work', label: 'Case Studies' },
    { href: '/plans', label: 'Plans' },
  ],
  /** The footer lists these too. */
  more: [
    { href: '/industries', label: 'Industries' },
    { href: '/contact', label: 'Contact' },
  ],
  cta: { href: '/book', label: 'Book a call' },
} as const;

/** Published contact details: the contact page, the footer and the business
 *  details Google reads. `phoneLink` is the same number for tapping to call. */
export const contact = {
  email: 'ddeleon@thelinovagroup.com',
  phone: '1-905-771-5746',
  phoneLink: 'tel:+19057715746',
} as const;

export type SocialProfile = {
  label: string;
  href: string;
  icon: 'instagram' | 'facebook' | 'linkedin' | 'tiktok';
};

/** Social profiles, in the order they should appear in the footer. The footer
 *  maps over this, so removing an entry removes its icon — an empty array
 *  renders no row at all rather than icons that go nowhere. */
export const social: SocialProfile[] = [
  { label: 'Instagram', href: 'https://instagram.com/thelinovagroup', icon: 'instagram' },
  { label: 'LinkedIn', href: 'https://linkedin.com/company/linova-group', icon: 'linkedin' },
];
