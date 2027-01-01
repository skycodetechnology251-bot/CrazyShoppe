import type { PlanOffer, SellerPlanState } from './types';

/**
 * Can sellers pay for their plan in this build? The build for Google Play is made with EXPO_PUBLIC_PLAN_PAYMENTS=off,
 * because Google Play doesn't allow a seller subscription to be sold in the app through Razorpay alone, or a link to pay for it elsewhere.
 * That build shows the running plan and nothing to buy.
 */
export const planPayments = process.env.EXPO_PUBLIC_PLAN_PAYMENTS !== 'off';

/** A mark in the finished app that the GitHub build reads to make sure each file got the right version. */
export const planBuild = process.env.EXPO_PUBLIC_PLAN_PAYMENTS === 'off' ? 'cs-plan-payments-off' : 'cs-plan-payments-on';

type PlanPrices = { price_monthly: number; price_quarterly?: number; price_yearly: number };
export const isFreePlan = (p: PlanPrices) => p.price_monthly <= 0 && !(p.price_quarterly ?? 0) && p.price_yearly <= 0;

/** The price of a plan for a period, or null when it isn't sold for it. */
export function cyclePrice(p: PlanOffer, cycle: string) {
  return p.cycles.find((c) => c.key === cycle) ?? null;
}

/** The period to show first: the shop's own when it is on offer, else the first one. */
export function startCycle(s: SellerPlanState): string {
  return s.cycles.find((c) => c.key === s.current.billing_cycle)?.key ?? s.cycles[0]?.key ?? 'monthly';
}

/** The label of a plan's button, or null when there is nothing to choose. */
export function planAction(p: PlanOffer, s: SellerPlanState, cycle: string): string | null {
  if (p.current && p.free) return null;
  if (!p.free && !cyclePrice(p, cycle)) return null;
  if (p.current) return !s.current.expires_at ? null : s.current.on_trial ? `Buy ${p.name}` : `Renew ${p.name}`;
  return p.free ? `Move to ${p.name}` : `Choose ${p.name}`;
}
