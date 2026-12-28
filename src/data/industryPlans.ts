// The Starter plan written out for each industry: /plans/[industry].
//
// Every one of these is the normal Starter plan at the normal price. Keep each
// list inside what Starter covers (plans.ts): 2 to 5 pages, Google search
// setup, and ONE ordering or booking system. Anything beyond that belongs in
// `extras`, with its price from the price list.
import type { Plan } from './plans';

export type ExtraId = 'social' | 'graphics' | 'reels' | 'seo' | 'edit' | 'store' | 'booking' | 'reports' | 'crm' | 'page';

/** Prices are the Pricing tab of the financial model. */
export const extras: Record<ExtraId, { name: string; price: string; detail: string }> = {
  social: { name: 'Social media management', price: '$249 a month', detail: 'We plan, post and reply on Instagram and Facebook.' },
  graphics: { name: '8 graphics', price: '$349', detail: 'Posts, ads and signs in your brand. One on its own is $49.' },
  reels: { name: '8 short videos', price: '$349', detail: 'Edited with captions and music. One on its own is $49.' },
  seo: { name: 'Monthly Google search work', price: '$149 a month', detail: 'Ongoing improvements and a report on where you rank.' },
  edit: { name: 'Edit the site yourself', price: '$199', detail: 'Change words, photos and prices without calling us.' },
  store: { name: 'Full online store', price: '$499', detail: 'Products, cart and card payments on your own site.' },
  booking: { name: 'Online booking', price: '$199', detail: 'Customers pick a time, and it lands in your calendar.' },
  reports: { name: 'Visitor reports', price: '$199', detail: 'See how many people visit, call and book.' },
  crm: { name: 'Leads sent to your CRM', price: '$399', detail: 'Form requests go straight into HubSpot, Pipedrive and others.' },
  page: { name: 'Extra page', price: '$249', detail: 'For when you need one more page than your plan has.' },
};

/** The part that is the same for everyone. */
export const everyStarter = {
  heading: 'In every Starter plan',
  items: [
    '2 to 5 pages, designed for your business',
    'Made for phones first',
    'Google search setup and keywords',
    '2 rounds of changes before launch',
    'Up to 1 hour of updates a month',
    'Hosting, security updates and backups',
    'Works with your own web address',
  ],
};

export interface IndustryPlan {
  slug: string;
  /** On the picker. */
  name: string;
  /** "<title> Starter plan" */
  title: string;
  /** What it covers, in one plain sentence. */
  intro: string;
  /** src/assets/industries/<photo>.jpg */
  photo?: string;
  /** Shown as a photo on the picker, instead of in the list below. */
  featured?: boolean;
  groups: { heading: string; items: string[] }[];
  extras: ExtraId[];
  /** Which set of lines the five plan cards use. */
  cards: keyof typeof cardLines;
}

const visit = ['Hours, holiday hours and Google map', 'Tap to call from a phone', 'Your Google reviews, if you want them shown', 'Instagram and Facebook links'];

export const industryPlans: IndustryPlan[] = [
  {
    slug: 'restaurants', name: 'Restaurants & takeout', title: 'Restaurant', photo: 'restaurants', featured: true, cards: 'food',
    intro: 'Your menu, Clover ordering, delivery app links and table requests, set up on one website.',
    groups: [
      { heading: 'Menu', items: ['Your full menu as a page, not a PDF', 'Photos of your best dishes', 'Daily and weekly specials', 'Spice, halal, vegan and allergy notes'] },
      { heading: 'Ordering', items: ['Online ordering for pickup with Clover', 'Uber Eats, DoorDash and SkipTheDishes buttons', 'Links to any other ordering app you use', 'Tap to call in an order'] },
      { heading: 'Tables and events', items: ['Reservation link or table request form', 'Catering and private event requests', 'Hours, holiday hours and Google map', 'Instagram and Facebook links'] },
    ],
    extras: ['social', 'graphics', 'reels', 'edit'],
  },
  {
    slug: 'contractors', name: 'Contractors & builders', title: 'Contractor', photo: 'contractors', featured: true, cards: 'trades',
    intro: 'Your past jobs, a quote form and site visit booking, set up so homeowners can reach you.',
    groups: [
      { heading: 'Your work', items: ['Project photo gallery', 'Before and after photos', 'A section for each service', 'Licence, insurance and warranty details'] },
      { heading: 'Quotes and visits', items: ['Quote request form with photo upload', 'Online booking for site visits', 'Tap to call or text', 'How your process works, step by step'] },
      { heading: 'Getting found', items: ['The towns and areas you serve', 'Google map', 'Your Google reviews, if you want them shown', 'Instagram, Facebook and HomeStars links'] },
    ],
    extras: ['seo', 'social', 'crm', 'page'],
  },
  {
    slug: 'salons-barbers', name: 'Salons & barbers', title: 'Salon and barber', photo: 'barbershops', featured: true, cards: 'personal',
    intro: 'Online booking, your price list and photos of your work, on one website.',
    groups: [
      { heading: 'Booking', items: ['Online booking', 'Or a link to Booksy, Fresha or Square', 'Walk-in times', 'Deposit and cancellation policy'] },
      { heading: 'Services', items: ['Full price list', 'A profile for each barber or stylist', 'Photo gallery of your work', 'Products you carry'] },
      { heading: 'Finding you', items: visit },
    ],
    extras: ['social', 'reels', 'graphics', 'store'],
  },
  {
    slug: 'clinics', name: 'Clinics', title: 'Clinic', photo: 'clinic', featured: true, cards: 'health',
    intro: 'Appointment booking, your treatments, your practitioners and billing details, on one website.',
    groups: [
      { heading: 'Appointments', items: ['Online appointment booking', 'Or a link to Jane or your booking system', 'New patient forms to download', 'Cancellation policy'] },
      { heading: 'Care', items: ['Your full list of treatments', 'A profile for each practitioner', 'Direct billing and insurance details', 'Answers to common questions'] },
      { heading: 'Visiting', items: ['Hours, holiday hours and Google map', 'Parking and accessibility details', 'Tap to call from a phone', 'Contact form'] },
    ],
    extras: ['seo', 'page', 'edit', 'reports'],
  },
  {
    slug: 'auto-shops', name: 'Auto shops', title: 'Auto shop', photo: 'auto', featured: true, cards: 'vehicles',
    intro: 'Service booking, repair prices and an estimate form, set up for drivers on their phones.',
    groups: [
      { heading: 'Booking', items: ['Online booking for service', 'Estimate form with photo upload', 'Tap to call, at the top of every page', 'Towing and drop-off details'] },
      { heading: 'Services', items: ['Repairs and starting prices', 'The makes and models you work on', 'Tire change and seasonal offers', 'Warranty and safety inspection details'] },
      { heading: 'Trust', items: ['Certifications and years in business', 'Photos of your shop and team', 'Your Google reviews, if you want them shown', 'Hours and Google map'] },
    ],
    extras: ['seo', 'social', 'graphics', 'reports'],
  },
  {
    slug: 'retail', name: 'Retail shops', title: 'Retail', photo: 'retail', featured: true, cards: 'shops',
    intro: 'Your products, pickup orders with Clover and links to where you already sell.',
    groups: [
      { heading: 'Products', items: ['Your main products with photos and prices', 'New arrivals and sales', 'Brands you carry', 'Gift card details'] },
      { heading: 'Selling', items: ['Online orders for pickup with Clover', 'Links to your Instagram, Facebook or Etsy shop', '"Do you have this?" request form', 'Returns and exchange policy'] },
      { heading: 'Visiting', items: visit },
    ],
    extras: ['store', 'social', 'graphics', 'reels'],
  },

  {
    slug: 'cafes', name: 'Cafés & bubble tea', title: 'Café', photo: 'cafes', cards: 'food',
    intro: 'Your drinks menu, order ahead with Clover and delivery app links, on one website.',
    groups: [
      { heading: 'Menu', items: ['Drinks, food and toppings, with prices', 'Photos of your best sellers', 'Seasonal drinks', 'Allergy and dairy-free notes'] },
      { heading: 'Ordering', items: ['Order ahead for pickup with Clover', 'Uber Eats, DoorDash and SkipTheDishes buttons', 'Loyalty program details', 'Large order requests'] },
      { heading: 'Visiting', items: visit },
    ],
    extras: ['social', 'reels', 'graphics', 'edit'],
  },
  {
    slug: 'bakeries', name: 'Bakeries', title: 'Bakery', photo: 'bakeries', cards: 'food',
    intro: 'Your daily bakes, pre-orders with Clover and a custom cake form, on one website.',
    groups: [
      { heading: 'Baking', items: ['Your full list of bakes, with prices', 'What is baked on which day', 'Photo gallery of cakes', 'Allergy and ingredient notes'] },
      { heading: 'Ordering', items: ['Pre-orders for pickup with Clover', 'Custom cake request form with photo upload', 'Order deadlines for holidays', 'Uber Eats and DoorDash buttons'] },
      { heading: 'Visiting', items: visit },
    ],
    extras: ['social', 'graphics', 'reels', 'edit'],
  },
  {
    slug: 'food-trucks', name: 'Food trucks', title: 'Food truck', photo: 'food-trucks', cards: 'food',
    intro: 'Where you are today, your menu, Clover ordering and event requests, on one website.',
    groups: [
      { heading: 'Where you are', items: ['Weekly schedule at the top of the page', 'Google map for each stop', 'Festivals and events coming up', 'Instagram and Facebook links'] },
      { heading: 'Menu and orders', items: ['Your full menu, with prices', 'Order ahead for pickup with Clover', 'Links to any ordering app you use', 'Allergy and dietary notes'] },
      { heading: 'Private events', items: ['Event request form', 'Packages and minimums', 'Photos from past events', 'Tap to call from a phone'] },
    ],
    extras: ['social', 'graphics', 'reels', 'edit'],
  },
  {
    slug: 'caterers', name: 'Caterers', title: 'Catering', photo: 'caterers', cards: 'food',
    intro: 'Your packages, a quote form and tray orders with Clover, on one website.',
    groups: [
      { heading: 'Food', items: ['Menus and packages, with per-person prices', 'Trays and drop-off options', 'Halal, vegan and allergy notes', 'Photos from past events'] },
      { heading: 'Orders and quotes', items: ['Quote form with date, place and guest count', 'Tray orders for pickup with Clover', 'Minimums and order deadlines', 'Tasting requests'] },
      { heading: 'Trust', items: ['Areas you serve', 'Client reviews', 'Insurance and food safety details', 'Instagram and Facebook links'] },
    ],
    extras: ['graphics', 'social', 'crm', 'page'],
  },
  {
    slug: 'event-venues', name: 'Event venues', title: 'Venue', photo: 'venue', cards: 'other',
    intro: 'Your rooms, tour booking and an event request form, on one website.',
    groups: [
      { heading: 'Your space', items: ['Photo gallery for each room', 'Capacity and layouts', 'What is included, and price ranges', 'Floor plan to download'] },
      { heading: 'Tours and requests', items: ['Online booking for tours', 'Event request form with date and guest count', 'Catering and vendor rules', 'Answers to common questions'] },
      { heading: 'Getting there', items: visit },
    ],
    extras: ['reels', 'social', 'crm', 'page'],
  },
  {
    slug: 'spas', name: 'Spas & massage', title: 'Spa', photo: 'spas-salons', cards: 'personal',
    intro: 'Online booking, your treatments and prices, and your team, on one website.',
    groups: [
      { heading: 'Booking', items: ['Online booking', 'Or a link to your booking app', 'Group and couples requests', 'Deposit and cancellation policy'] },
      { heading: 'Treatments', items: ['Full price list, with times', 'A profile for each therapist', 'Packages and memberships', 'Insurance receipt details'] },
      { heading: 'Visiting', items: visit },
    ],
    extras: ['social', 'store', 'graphics', 'reels'],
  },
  {
    slug: 'gyms', name: 'Gyms & trainers', title: 'Gym', cards: 'personal',
    intro: 'Your class schedule, trial booking and membership prices, on one website.',
    groups: [
      { heading: 'Joining', items: ['Online booking for a trial or first session', 'Membership options and prices', 'Links to your membership app', 'Waiver to download'] },
      { heading: 'Training', items: ['Class schedule', 'A profile for each trainer', 'Photos of your space and equipment', 'Member stories'] },
      { heading: 'Visiting', items: visit },
    ],
    extras: ['reels', 'social', 'graphics', 'crm'],
  },
  {
    slug: 'schools', name: 'Schools & lessons', title: 'School', photo: 'schools', cards: 'personal',
    intro: 'Your programs, class schedule and trial booking, for dojos, music, dance and tutoring.',
    groups: [
      { heading: 'Programs', items: ['Programs by age and level', 'Class schedule', 'Prices and what is included', 'A profile for each teacher'] },
      { heading: 'Signing up', items: ['Online booking for a trial class', 'Registration form', 'Camp and term dates', 'Answers to common parent questions'] },
      { heading: 'Visiting', items: visit },
    ],
    extras: ['social', 'graphics', 'edit', 'page'],
  },
  {
    slug: 'cleaning', name: 'Cleaning companies', title: 'Cleaning company', photo: 'cleaning', cards: 'trades',
    intro: 'A quote form, walkthrough booking and proof you are insured, for homes and offices.',
    groups: [
      { heading: 'Services', items: ['Home and office cleaning, kept separate', 'What each clean includes', 'One-time and repeat options', 'Before and after photos'] },
      { heading: 'Quotes', items: ['Quote form with rooms, size and how often', 'Online booking for walkthroughs', 'Tap to call or text', 'Cancellation policy'] },
      { heading: 'Trust', items: ['Insurance, bonding and background checks', 'The towns and areas you serve', 'Your Google reviews, if you want them shown', 'Job application form'] },
    ],
    extras: ['seo', 'crm', 'social', 'page'],
  },
  {
    slug: 'real-estate', name: 'Real estate agents', title: 'Real estate', cards: 'trades',
    intro: 'Your listings, viewing booking and a home value form, on a site that is yours.',
    groups: [
      { heading: 'Listings', items: ['Your current listings, with photos', 'Sold homes', 'A link to full MLS search', 'The neighbourhoods you know'] },
      { heading: 'Leads', items: ['Online booking for viewings and calls', '"What is my home worth?" form', 'Separate forms for buyers and sellers', 'Tap to call or text'] },
      { heading: 'About you', items: ['Your profile and brokerage details', 'Client reviews', 'Buyer and seller guides to download', 'Instagram, Facebook and LinkedIn links'] },
    ],
    extras: ['crm', 'social', 'graphics', 'edit'],
  },
  {
    slug: 'car-wash', name: 'Car wash & detailing', title: 'Car wash', photo: 'carwash', cards: 'vehicles',
    intro: 'Your wash prices, detailing booking and membership details, on one website.',
    groups: [
      { heading: 'Washes', items: ['Wash packages and prices', 'Membership options', 'What each package includes', 'Fleet requests'] },
      { heading: 'Detailing', items: ['Online booking for detailing', 'Before and after photos', 'Ceramic, tint and film options', 'Estimate form with photo upload'] },
      { heading: 'Visiting', items: visit },
    ],
    extras: ['reels', 'social', 'graphics', 'seo'],
  },
  {
    slug: 'movers-transport', name: 'Movers & transport', title: 'Transport', photo: 'transport', cards: 'vehicles',
    intro: 'A booking request form, the areas you cover and your vehicles, on one website.',
    groups: [
      { heading: 'Booking', items: ['Online booking', 'Request form with pickup, drop-off and date', 'Tap to call dispatch', 'Repeat trip requests'] },
      { heading: 'Services', items: ['Each service you offer, with prices or ranges', 'Photos of your vehicles', 'Accessibility and equipment details', 'The areas you cover'] },
      { heading: 'Trust', items: ['Insurance and licence details', 'Your drivers and their training', 'Your Google reviews, if you want them shown', 'Job application form'] },
    ],
    extras: ['seo', 'crm', 'social', 'page'],
  },
  {
    slug: 'grocers', name: 'Grocers & butchers', title: 'Grocery', photo: 'grocery', cards: 'shops',
    intro: 'Your weekly specials, counter list and pickup orders with Clover, on one website.',
    groups: [
      { heading: 'In store', items: ['Weekly specials', 'Departments and what is in each', 'Counter and cut list, with prices', 'Halal, organic and local details'] },
      { heading: 'Ordering', items: ['Orders for pickup with Clover', 'Instacart and Uber Eats buttons', 'Holiday and special order form', 'Platters and trays'] },
      { heading: 'Visiting', items: visit },
    ],
    extras: ['graphics', 'social', 'edit', 'store'],
  },
  {
    slug: 'furniture', name: 'Furniture & appliances', title: 'Furniture store', photo: 'furniture', cards: 'other',
    intro: 'Your main pieces, showroom booking and delivery details, on one website.',
    groups: [
      { heading: 'Products', items: ['Your main pieces with photos and prices', 'Categories and brands', 'Sales and clearance', 'Sizes and materials'] },
      { heading: 'Buying', items: ['Online booking for showroom visits', '"Ask about this piece" form', 'Financing details', 'Delivery, assembly and returns'] },
      { heading: 'Visiting', items: visit },
    ],
    extras: ['store', 'social', 'graphics', 'edit'],
  },
  {
    slug: 'tailors', name: 'Tailors & alterations', title: 'Tailor', photo: 'tailoring', cards: 'personal',
    intro: 'Your price list, fitting appointments and photos of your work, on one website.',
    groups: [
      { heading: 'Services', items: ['Alterations price list', 'Bridal and formal wear', 'Suits and custom work', 'Repairs, leather and dry cleaning'] },
      { heading: 'Appointments', items: ['Online booking for fittings', 'Rush service and turnaround times', 'Request form with photo upload', 'Tap to call from a phone'] },
      { heading: 'Finding you', items: ['Photo gallery of your work', 'Hours, holiday hours and Google map', 'Your Google reviews, if you want them shown', 'Instagram and Facebook links'] },
    ],
    extras: ['social', 'graphics', 'seo', 'page'],
  },
  {
    slug: 'pet-care', name: 'Pet care', title: 'Pet care', cards: 'personal',
    intro: 'Online booking, your prices and pet requirements, for groomers, walkers and boarding.',
    groups: [
      { heading: 'Booking', items: ['Online booking', 'New pet form', 'Vaccine and drop-off rules', 'Cancellation policy'] },
      { heading: 'Services', items: ['Prices by size or breed', 'Grooming, walking, daycare and boarding', 'Photo gallery', 'A profile for each team member'] },
      { heading: 'Finding you', items: visit },
    ],
    extras: ['social', 'reels', 'graphics', 'store'],
  },
  {
    slug: 'offices', name: 'Lawyers & accountants', title: 'Professional office', cards: 'other',
    intro: 'Your services, your team and consultation booking, on one website.',
    groups: [
      { heading: 'Services', items: ['A section for each service', 'Who you work with', 'Fees, or how you charge', 'Answers to common questions'] },
      { heading: 'New clients', items: ['Online booking for consultations', 'Contact form that sorts by service', 'Checklists and forms to download', 'Tap to call from a phone'] },
      { heading: 'Trust', items: ['A profile for each partner and staff member', 'Licences and memberships', 'Client reviews, where your rules allow them', 'Hours and Google map'] },
    ],
    extras: ['seo', 'crm', 'page', 'edit'],
  },
  {
    slug: 'suppliers', name: 'Suppliers & wholesale', title: 'Supplier', photo: 'supply', cards: 'other',
    intro: 'Your product lines, spec sheets and a quote form for trade buyers.',
    groups: [
      { heading: 'Products', items: ['Your product lines, by category', 'Spec sheets to download', 'Brands you carry', 'Photos of finished projects'] },
      { heading: 'Trade buyers', items: ['Quote request form', 'Trade account application', 'Online booking for a rep or a call', 'Order minimums and delivery areas'] },
      { heading: 'Contact', items: ['A contact for each department', 'Warehouse hours and Google map', 'Tap to call from a phone', 'LinkedIn link'] },
    ],
    extras: ['crm', 'store', 'edit', 'page'],
  },
  {
    slug: 'other', name: 'Something else', title: 'Custom', cards: 'other',
    intro: 'A website for the way your business works. Tell us what you do on the call, and we fill in the rest.',
    groups: [
      { heading: 'What you do', items: ['Your full list of services or products', 'Prices, if you want them shown', 'Photo gallery', 'Answers to common questions'] },
      { heading: 'Getting customers', items: ['Online booking, or Clover ordering', 'Links to any app you already use', 'Contact or quote form', 'Tap to call or text'] },
      { heading: 'Finding you', items: visit },
    ],
    extras: ['seo', 'social', 'edit', 'page'],
  },
];

type Lines = Record<Plan['id'], Record<number, string>>;

/** The five plan cards: lines that replace the same line in a plan's `adds`. */
export const cardLines = {
  food: {
    basic: { 4: 'Your menu photos or booking link' },
    'one-pager': { 4: 'Your full menu, easy to read on a phone' },
    starter: { 4: 'Online ordering for pickup with Clover' },
    standard: { 4: 'Online store in place of Clover ordering', 8: 'Specials and events section' },
    business: { 4: 'Online store and online booking', 7: 'Catering and event request pages' },
  },
  personal: {
    basic: { 4: 'Link to your booking page' },
    'one-pager': { 4: 'Your full price list' },
    starter: { 4: 'Online booking' },
    standard: { 4: 'Online store for your products', 8: 'News and offers section' },
    business: { 4: 'Booking for each staff member', 7: 'A page for each service' },
  },
  health: {
    basic: { 4: 'Link to your booking page' },
    'one-pager': { 4: 'Your full list of treatments' },
    starter: { 4: 'Online appointment booking' },
    standard: { 4: 'Online store for your products', 8: 'Articles or news section' },
    business: { 4: 'Booking for each practitioner', 7: 'A page for each treatment' },
  },
  trades: {
    basic: { 4: 'Call button for quotes', 5: 'Hours, service area and phone' },
    'one-pager': { 4: 'Your full list of services', 5: 'Quote request form and Google map' },
    starter: { 4: 'Online booking for visits' },
    standard: { 4: 'Online payments for deposits', 8: 'Project or listing section' },
    business: { 4: 'Booking for each team member', 7: 'A page for each area you serve' },
  },
  vehicles: {
    basic: { 4: 'Link to your booking page' },
    'one-pager': { 4: 'Your full list of services' },
    starter: { 4: 'Online booking' },
    standard: { 4: 'Online payments for services', 8: 'News and offers section' },
    business: { 4: 'Booking for each bay or vehicle', 7: 'A page for each service' },
  },
  shops: {
    basic: { 4: 'Link to your online shop' },
    'one-pager': { 4: 'Your main products or services' },
    starter: { 4: 'Online ordering for pickup with Clover' },
    standard: { 4: 'Online store in place of Clover ordering', 8: 'News and offers section' },
    business: { 4: 'Online store and online booking', 7: 'A page for each product line' },
  },
  other: {
    basic: { 4: 'Link to your booking or ordering page' },
    'one-pager': { 4: 'Your full list of services' },
    starter: { 4: 'Online booking or Clover ordering' },
    standard: { 4: 'Online store or online payments' },
    business: { 4: 'Online store and online booking' },
  },
} satisfies Record<string, Lines>;

export const linesFor = (plan: Plan, cards: keyof typeof cardLines): string[] => {
  const swaps: Record<number, string> = cardLines[cards][plan.id];
  return plan.adds.map((line, i) => swaps[i] ?? line);
};
