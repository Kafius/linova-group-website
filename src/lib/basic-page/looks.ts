// The templates: every sample site on /industries, boiled down to its look.
// Colours, fonts and corners come straight from the sample site's own data
// file, so the two can never drift apart.
import type { DemoFont, DemoTheme } from '../../layouts/DemoLayout.astro';
import type { Hero, Look } from '../../basic-page/page';

const themes = import.meta.glob<DemoTheme>(['../../data/demos/*.ts', '!**/*.cms.ts'], { eager: true, import: 'theme' });
const faces = import.meta.glob<DemoFont[]>(['../../data/demos/*.ts', '!**/*.cms.ts'], { eager: true, import: 'fonts' });

/** The name customers see, and how the sample site opens: a photo behind the
 *  words, words beside a photo, or words above a wide one. */
const list: [slug: string, label: string, hero: Hero, edge?: 'hard'][] = [
  ['fnb-full-service', 'Bar and grill', 'cover'],
  ['fnb-quick-service-launch', 'Late-night counter', 'cover'],
  ['fnb-catering-events', 'Banquet table', 'split'],
  ['fnb-cafe-order-ahead', 'Café', 'split'],
  ['fnb-bakery-pre-order', 'Bakery', 'split'],
  ['fnb-food-truck-lite', 'Food truck', 'split', 'hard'],
  ['appointment-business', 'Barbershop', 'cover'],
  ['multi-service-spa-salon', 'Spa', 'split'],
  ['appointment-lite', 'Tailor', 'banner'],
  ['trades-lead-generation', 'Contractor', 'split'],
  ['b2b-commercial-services', 'Commercial', 'split'],
  ['automotive-book-a-bay', 'Garage', 'cover'],
  ['clinic-practitioner', 'Clinic', 'split'],
  ['retail-online-store', 'Corner shop', 'split'],
  ['retail-large-catalogue', 'Showroom', 'banner'],
  ['retail-grocery-order-ahead', 'Grocer', 'split'],
  ['retail-catalogue-wholesale', 'Bakehouse', 'banner'],
  ['b2b-distributor-wholesale', 'Warehouse', 'banner'],
  ['real-estate-agent', 'Agent', 'split'],
  ['venue-event-space', 'Event hall', 'banner'],
];

const from = <T>(files: Record<string, T>, slug: string): T => {
  const hit = Object.entries(files).find(([path]) => path.endsWith(`/${slug}.ts`));
  if (!hit?.[1]) throw new Error(`Basic Page template "${slug}" has no sample site data`);
  return hit[1];
};
const firstFamily = (stack: string) => /^"?([^",]+)/.exec(stack)![1];

export const looks: Look[] = list.map(([id, label, hero, edge]) => {
  const theme = from(themes, id);
  const heading = firstFamily(theme.displayFont);
  const body = firstFamily(theme.bodyFont);
  return {
    id,
    label,
    hero,
    hard: edge === 'hard',
    colors: { main: theme.accent.toLowerCase(), background: theme.ink.toLowerCase(), second: theme.paper.toLowerCase() },
    radius: theme.radius ?? '0',
    leading: theme.leading ?? '1.62',
    type: {
      heading,
      body,
      headingStack: theme.displayFont,
      bodyStack: theme.bodyFont,
      axes: theme.displayAxes ?? 'normal',
      files: from(faces, id)
        .filter((f) => f.family === heading || f.family === body)
        .map(({ family, file, weight }) => ({ family, file, weight })),
    },
  };
});

export const findLook = (id: unknown) => looks.find((l) => l.id === id);
