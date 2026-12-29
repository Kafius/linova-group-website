// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import vercel from '@astrojs/vercel';
import react from '@astrojs/react';
import sanity from '@sanity/astro';
import sitemap from '@astrojs/sitemap';
import { loadEnv } from 'vite';

const env = loadEnv(process.env.NODE_ENV ?? 'production', process.cwd(), '');
const sanityProjectId = env.PUBLIC_LINOVA_SANITY_PROJECT_ID || process.env.PUBLIC_LINOVA_SANITY_PROJECT_ID;
const sanityDataset = env.PUBLIC_LINOVA_SANITY_DATASET || process.env.PUBLIC_LINOVA_SANITY_DATASET || 'production';

const basicPageOpen = (env.PUBLIC_BASIC_PAGE_OPEN || process.env.PUBLIC_BASIC_PAGE_OPEN) === 'true';

// The Studio mounts at /studio only once the Sanity project exists
// (PUBLIC_LINOVA_SANITY_PROJECT_ID set — see README). Until then the site
// builds without it and /work renders from the seeded local module.
const sanityIntegrations = sanityProjectId
  ? [
      sanity({
        projectId: sanityProjectId,
        dataset: sanityDataset,
        useCdn: false, // build-time fetches get fresh content
        studioBasePath: '/studio',
      }),
    ]
  : [];

export default defineConfig({
  // The host Vercel serves; the apex 301s here. Keep in step with
  // `url` in src/data/site.ts, which drives canonicals and JSON-LD.
  site: 'https://www.thelinovagroup.com',
  output: 'static',
  adapter: vercel(),
  redirects: {
    // /discovery was the old booking landing page; /book replaces it on the
    // same Calendly event. Kept as a permanent redirect so ads, emails and
    // bookmarks pointing at it still land somewhere real.
    '/discovery': '/book',
    // Work used to have a page per industry; it is one page now.
    '/work/section/contractors': '/work#contractors',
    '/work/section/restaurants': '/work#food',
    '/work/section/supply': '/work#shops',
    // The first sample site shipped at the bare /preview/ URL, before a
    // second playbook needed the same vertical. Demos are now nested by
    // playbook slug; this keeps any link already sent out working.
    '/industries/restaurants/preview': '/industries/restaurants/preview/fnb-full-service/',
  },
  build: {
    // Inline all page CSS — kills ~470ms of render-blocking requests on
    // mobile 4G (the styles are small; the fonts carry the real weight).
    inlineStylesheets: 'always',
  },
  integrations: [
    // The homepage star field (src/components/vendor) and the Studio are React.
    react(),
    ...sanityIntegrations,
    sitemap({
      // §14: /lp/* and /studio stay out of the sitemap (robots.txt disallows
      // them too); the styleguide is an internal build artifact. /work/section/*
      // and /industries/category/* are noindexed navigation views over content
      // /work and /industries already publish in full, and the thank-you pages
      // are confirmation screens with nothing to offer search.
      filter: (page) =>
        !page.includes('/lp/') &&
        !page.includes('/studio') &&
        // Sample client sites (/industries/<vertical>/preview/*) are fictional
        // businesses with invented addresses and phone numbers. They are sales
        // collateral, not pages that should rank under our domain, so they stay
        // out of the sitemap and carry noindex in DemoLayout.
        !page.includes('/preview') &&
        !page.includes('/work/section/') &&
        !page.includes('/industries/category/') &&
        !page.includes('/thank-you-') &&
        // Private or noindexed parts of the Basic Page builder.
        !/\/start\/(done|edit|terms)/.test(page) &&
        !page.includes('/account') &&
        (basicPageOpen || !page.includes('/start')) &&
        !page.includes('/styleguide'),
    }),
  ],
  vite: {
    plugins: [tailwindcss()],
  },
});
