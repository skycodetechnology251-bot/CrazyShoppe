import type { PlanOffer, SellerPlanState } from './types';

/**
 * How sellers pay for their plan in this build (EXPO_PUBLIC_PLAN_PAYMENTS):
 *   on      with Razorpay. The APK you share yourself.
 *   google  Google's own screen asks: Google Play or Razorpay. The .aab for Google Play, which doesn't allow Razorpay alone. It sells
 *           plans only while the website says that this is set up (Admin → Subscription plans → Google Play).
 *   off     nothing to buy, only the running plan.
 */
export const planMode: 'on' | 'google' | 'off' = process.env.EXPO_PUBLIC_PLAN_PAYMENTS === 'off' ? 'off' : process.env.EXPO_PUBLIC_PLAN_PAYMENTS === 'google' ? 'google' : 'on';

/** A mark in the finished app that the GitHub build reads to make sure each file got the right version. */
export const planBuild = process.env.EXPO_PUBLIC_PLAN_PAYMENTS === 'off' ? 'cs-plan-payments-off' : process.env.EXPO_PUBLIC_PLAN_PAYMENTS === 'google' ? 'cs-plan-payments-google' : 'cs-plan-payments-on';

/** May this app sell plans? `google` is what the website says about Google Play billing; older websites say nothing. */
export const sellsPlans = (google: boolean | undefined, mode = planMode) => mode === 'on' || (mode === 'google' && google === true);

type PlanPrices = { price_monthly: number; price_quarterly?: number; price_yearly: number };
export const isFreePlan = (p: PlanPrices) => p.price_monthly <= 0 && !(p.price_quarterly ?? 0) && p.price_yearly <= 0;

/** The price of a plan for a period, or null when it isn't sold for it. */
export function cyclePrice(p: PlanOffer, cycle: string) {
  return p.cycles.find((c) => c.key === cycle) ?? null;
}

/** 1 → "1 month", 12 → "1 year", 24 → "2 years". */
export function periodText(months: number): string {
  const [n, unit] = months % 12 === 0 ? [months / 12, 'year'] : [months, 'month'];
  return `${n} ${unit}${n === 1 ? '' : 's'}`;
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
