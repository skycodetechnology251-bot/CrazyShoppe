/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cyclePrice, isFreePlan, periodText, planAction, planMode, sellsPlans, startCycle } from '../plans.ts';
import { checkoutHtml, upiUrls } from '../razorpay.ts';
import type { PlanOffer, SellerPlanState } from '../types.ts';

const offer = (d: Partial<PlanOffer>) => ({ id: 1, name: 'Starter', free: false, current: false, cycles: [{ key: 'monthly', label: 'Monthly', months: 1, price: 399, sale_price: 399 }], ...d }) as PlanOffer;
const state = (d: Partial<SellerPlanState['current']>, cycles = ['monthly', 'yearly']) => ({ current: { billing_cycle: 'monthly', expires_at: null, on_trial: false, ...d }, cycles: cycles.map((key) => ({ key, label: key })) }) as SellerPlanState;

test('plan buttons: choose, renew, buy after a trial, nothing for the running free plan', () => {
  assert.equal(planAction(offer({}), state({}), 'monthly'), 'Choose Starter');
  assert.equal(planAction(offer({}), state({}), 'yearly'), null);
  assert.equal(planAction(offer({ current: true }), state({ expires_at: '2027-02-01' }), 'monthly'), 'Renew Starter');
  assert.equal(planAction(offer({ current: true }), state({ expires_at: '2027-02-01', on_trial: true }), 'monthly'), 'Buy Starter');
  assert.equal(planAction(offer({ current: true }), state({}), 'monthly'), null);
  assert.equal(planAction(offer({ name: 'Free', free: true, current: true, cycles: [] }), state({}), 'monthly'), null);
  assert.equal(planAction(offer({ name: 'Free', free: true, cycles: [] }), state({}), 'monthly'), 'Move to Free');
});

test('plan periods and prices', () => {
  assert.equal(startCycle(state({ billing_cycle: 'yearly' })), 'yearly');
  assert.equal(startCycle(state({ billing_cycle: 'quarterly' })), 'monthly');
  assert.equal(cyclePrice(offer({}), 'monthly')?.sale_price, 399);
  assert.equal(isFreePlan({ price_monthly: 0, price_yearly: 0 }), true);
  assert.equal(isFreePlan({ price_monthly: 0, price_quarterly: 900, price_yearly: 0 }), false);
  assert.deepEqual([1, 3, 12, 24].map(periodText), ['1 month', '3 months', '1 year', '2 years']);
  assert.equal(startCycle(state({ billing_cycle: 'two_years' }, ['monthly', 'yearly', 'two_years'])), 'two_years');
  assert.equal(planMode, 'on');
});

test('only the app from Google Play waits for the website to say that Google billing is set up', () => {
  assert.equal(sellsPlans(undefined, 'on'), true);
  assert.equal(sellsPlans(undefined, 'google'), false);
  assert.equal(sellsPlans(false, 'google'), false);
  assert.equal(sellsPlans(true, 'google'), true);
  assert.equal(sellsPlans(true, 'off'), false);
});

test('the checkout page carries the order and cannot be broken by a shop name', () => {
  const html = checkoutHtml({ provider: 'razorpay', key_id: 'rzp_test_x', razorpay_order_id: 'order_1', amount: 39900, currency: 'INR', name: '</script><script>alert(1)</script>', description: 'd', prefill: { name: 'n', email: 'e', contact: null }, order_number: 'I-1' }, '#F9BD00');
  assert.ok(html.includes('"order_id":"order_1"') && html.includes('"amount":39900'));
  assert.ok(html.includes('"webview_intent":true')); // without it Razorpay hides UPI in the app
  assert.ok(!html.includes('<script>alert'));
});

test('UPI links open the app the buyer picked, then any UPI app', () => {
  assert.deepEqual(upiUrls('intent://pay?pa=a@b&am=399#Intent;scheme=upi;package=com.phonepe.app;end'), ['phonepe://pay?pa=a@b&am=399', 'upi://pay?pa=a@b&am=399']);
  assert.deepEqual(upiUrls('intent://pay?pa=a@b#Intent;package=com.google.android.apps.nbu.paisa.user;scheme=upi;end'), ['tez://upi/pay?pa=a@b', 'upi://pay?pa=a@b']);
  assert.deepEqual(upiUrls('intent://pay?pa=a@b#Intent;package=x;scheme=tez;end'), ['tez://pay?pa=a@b']);
  assert.deepEqual(upiUrls('upi://pay?pa=a@b'), ['upi://pay?pa=a@b']);
});
