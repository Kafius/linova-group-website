// What the account pages say about a website's plan.
import type Stripe from 'stripe';
import { basicPlan, money, yearlyPerMonth, type Billing } from '../../data/plans';
import { findAddOn, type AddOn } from '../../data/addOns';
import { planState, stripe, type PlanState } from '../basic-page/billing';
import type { PageRecord } from '../basic-page/store';

export const day = (d: Date | null) => (d ? d.toLocaleDateString('en-CA', { dateStyle: 'long', timeZone: 'America/Toronto' }) : '');
export const dollars = (cents: number) => `$${(cents / 100).toLocaleString('en-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const priceLine = (billing: Billing) =>
  billing === 'once' ? 'Paid in full' : billing === 'yearly' ? `${money(yearlyPerMonth(basicPlan))} a month, billed ${money(basicPlan.price.yearly)} a year` : `${money(basicPlan.price.monthly)} a month`;

export interface Shown {
  label: string;
  tone: 'on' | 'warn' | '';
}

export function shownStatus(record: PageRecord, state?: PlanState | null): Shown {
  if (record.status === 'draft') return { label: 'Not online yet', tone: '' };
  if (record.status === 'offline') return { label: 'Offline', tone: 'warn' };
  if (record.status === 'owned') return { label: 'Online, and yours', tone: 'on' };
  if (state?.status === 'late') return { label: 'Payment problem', tone: 'warn' };
  if (state?.status === 'ending') return { label: `Online until ${day(state.date)}`, tone: 'warn' };
  return { label: 'Online', tone: 'on' };
}

/** Every plan and add-on this customer is paying for, from Stripe. */
export async function subscriptionsOf(customer: string): Promise<Stripe.Subscription[]> {
  if (!customer) return [];
  return (await stripe().subscriptions.list({ customer, limit: 100 })).data;
}

export interface Running {
  addOn: AddOn;
  subscription: string;
  state: PlanState;
}

export const runningAddOns = (subs: Stripe.Subscription[]): Running[] =>
  subs.flatMap((s) => {
    const addOn = findAddOn(s.metadata.add_on);
    const state = planState(s);
    return addOn && state.status !== 'gone' ? [{ addOn, subscription: s.id, state }] : [];
  });
