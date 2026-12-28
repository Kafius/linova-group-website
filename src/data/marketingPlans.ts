// Marketing plans for /plans/marketing, from the quotes Dennis sends
// (Q-1035, Q-1036, Q-1037). His quotes used round prices; these follow the
// price list, where every price ends in 9.
export interface MarketingPlan {
  /** Used in /book?plan=<id>. */
  id: string;
  name: string;
  /** Dollars a month. */
  price: number;
  /** One line under the price. */
  note: string;
  includes: string[];
}

/** One design on its own; the posting plans' savings are worked out from it. */
const singleDesign = 49;
const posting = (posts: number, price: number, often: string): MarketingPlan => ({
  id: `posts-${posts}`,
  name: `${posts} posts a month`,
  price,
  note: price < posts * singleDesign ? `Save $${posts * singleDesign - price} a month` : `$${Math.round(price / posts)} a post`,
  includes: [`${posts} custom designs`, often, 'Posts, stories or flyers', 'In your colours and logo', 'Sized for Instagram and Facebook'],
});

export const postingPlans = [
  posting(4, 189, 'About 1 a week'),
  posting(8, 349, 'About 2 a week'),
  posting(12, 499, 'About 3 a week'),
];

const single: MarketingPlan[] = [
  {
    id: 'google-profile', name: 'Google profile', price: 79, note: 'For each location',
    includes: ['Replies to your reviews', 'Answers to customer questions', 'A promotion post every week', 'Hours, holiday hours and photos'],
  },
  {
    id: 'website-search', name: 'Website and local search', price: 149, note: 'For one website',
    includes: ['News and promotions on your website', 'Search keyword tracking', 'Fixes that help you rank', 'Matching details on every listing', 'Monthly report'],
  },
  {
    id: 'social-media', name: 'Social media', price: 249, note: 'Instagram and Facebook',
    includes: ['Your posts published for you', 'Replies to comments', 'Replies to messages', 'Instagram stories shared to Facebook', 'Promotions on both accounts'],
  },
];
const complete = 429;
export const managementPlans: MarketingPlan[] = [
  ...single,
  {
    id: 'complete', name: 'Complete', price: complete, note: `Save $${single.reduce((sum, p) => sum + p.price, 0) - complete} a month`,
    includes: ['Google profile management', 'Website and local search', 'Social media management', 'Every promotion matched on all of them', 'Menu, price and hours changes everywhere', 'Monthly report'],
  },
];

export const oneOffs = [
  { name: 'Small design', detail: 'One post, story or flyer', price: singleDesign },
  { name: 'Reel', detail: 'Editing, captions and music, ready to post', price: 49 },
  { name: 'Large design', detail: 'A poster, sign, menu board, brochure or slide deck', price: 99 },
  { name: 'Google profile setup', detail: "Only if you don't have one yet", price: 99 },
  { name: 'Visitor reports setup', detail: 'Google Analytics, so you can see visits, calls and bookings', price: 199 },
];

export const marketingPlans = [...postingPlans, ...managementPlans];
