// What a customer can add from their account. Names, prices and what is included
// come from marketingPlans.ts, so /plans/marketing and the account always agree.
import { managementPlans, oneOffs, postingPlans } from './marketingPlans';

export interface AddOn {
  id: string;
  name: string;
  /** Dollars. */
  price: number;
  monthly: boolean;
  detail: string;
  includes: string[];
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');

export const addOns: AddOn[] = [
  ...managementPlans.map((p) => ({ id: p.id, name: p.name, price: p.price, monthly: true, detail: p.note, includes: p.includes })),
  ...postingPlans.map((p) => ({ id: p.id, name: p.name, price: p.price, monthly: true, detail: p.note, includes: p.includes })),
  ...oneOffs.map((o) => ({ id: `once-${slug(o.name)}`, name: o.name, price: o.price, monthly: false, detail: o.detail, includes: [] })),
];

/** "Complete" already holds the other three, so nobody should pay for both. */
const complete = 'complete';
export const partsOfComplete = managementPlans.map((p) => p.id).filter((id) => id !== complete);
export const includedAlready = (id: string, has: Set<string>) => has.has(complete) && partsOfComplete.includes(id);
export const doublesUp = (id: string, has: Set<string>) => id === complete && partsOfComplete.some((p) => has.has(p));

export const findAddOn = (id: unknown) => addOns.find((a) => a.id === id);
