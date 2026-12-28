// Every client on /work, grouped by industry in the order shown.
//
// Clients whose sites are live only: no pitches, sample sites or work in progress. To add one, save a 1200x750
// picture of the homepage as src/assets/work/clients/<slug>.jpg and add a line.
export interface WorkClient {
  /** Also the picture's file name. */
  slug: string;
  name: string;
  /** What the business is and where, from their own site. */
  about: string;
  url: string;
  /** /work/<caseStudy>, where one is written. */
  caseStudy?: string;
}

export const workGroups: { slug: string; name: string; clients: WorkClient[] }[] = [
  {
    slug: 'food', name: 'Restaurants & cafés',
    clients: [
      { slug: 'bikong', name: "Bikong's Express", about: 'Filipino kitchen in London, Ontario', url: 'https://www.bikong.ca', caseStudy: 'bikong' },
      { slug: '808-street-grill', name: '808 Street Grill', about: 'Caribbean and Chinese food and wings in Markham', url: 'https://www.808streetgrill.com' },
      { slug: 'jj-kapuso', name: 'J&J Kapuso', about: 'Filipino restaurant and catering in Scarborough', url: 'https://www.jjkapuso.com' },
      { slug: 'macao-london', name: 'Macao Imperial Tea London', about: 'Bubble tea and dimsum in London, Ontario', url: 'https://www.macaoimperialtealondon.com' },
    ],
  },
  {
    slug: 'contractors', name: 'Contractors & builders',
    clients: [
      { slug: 'cherry-grove', name: 'Cherry Grove Group', about: 'Landscaping and interlocking across the GTA', url: 'https://www.cherrygrovegroup.com', caseStudy: 'cherry-grove-group' },
      { slug: 'next-level-drafting', name: 'Next Level Drafting', about: 'Civil 3D and CAD drafting for engineers and contractors', url: 'https://www.nextleveldrafting.ca' },
    ],
  },
  {
    slug: 'clinics', name: 'Clinics',
    clients: [
      { slug: 'starr-medical', name: 'Starr Medical Aesthetics', about: 'Laser clinic in North York', url: 'https://www.starrmedicalaesthetics.com' },
    ],
  },
  {
    slug: 'auto-transport', name: 'Auto & transport',
    clients: [
      { slug: 'rigid-auto-care', name: 'Rigid Auto Care', about: 'Auto body and mechanical repair in Markham', url: 'https://www.rigidautocare.com' },
      { slug: 'easycare', name: 'EasyCare Transit', about: 'Medical transportation in Toronto, the GTA and Durham', url: 'https://www.ecaretransinc.com' },
    ],
  },
  {
    slug: 'shops', name: 'Shops & suppliers',
    clients: [
      { slug: 'liveroof', name: 'LiveRoof Ontario', about: 'Green roof systems, grown in Ontario', url: 'https://www.liveroofontario.ca', caseStudy: 'liveroof-ontario' },
      { slug: 'markham-collectibles', name: 'Markham Collectibles', about: 'Toys and collectibles in Markham', url: 'https://www.markhamcollectibles.com' },
      { slug: 'pacific-rim', name: 'Pacific Rim Enterprises', about: 'Brings Philippine brands to Canada', url: 'https://www.pacificrimenterprises.ca' },
    ],
  },
  {
    slug: 'schools', name: 'Schools & lessons',
    clients: [
      { slug: 'mta', name: 'Markham Taekwondo Academy', about: 'Taekwondo school in Markham', url: 'https://www.markhamtaekwondo.com' },
    ],
  },
  {
    slug: 'business', name: 'Business services',
    clients: [
      { slug: 'dataverse', name: 'Dataverse', about: 'Data entry and back-office support', url: 'https://www.dataverse.ph' },
      { slug: 'gms', name: 'Global Music Solutions', about: 'Cue sheet processing for performing rights societies', url: 'https://www.globalmusicsolutions.ca' },
    ],
  },
];
