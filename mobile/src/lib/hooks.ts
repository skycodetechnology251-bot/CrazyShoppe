import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter, type Href } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useEffect } from 'react';
import { Linking } from 'react-native';
import { api } from './api';
import { money } from './format';
import { lostPurchases } from './google-play';
import { planMode } from './plans';
import type { Target } from './types';

export function useShopConfig() {
  return useQuery({ queryKey: ['config'], queryFn: api.config, staleTime: 10 * 60 * 1000 });
}

/** Formats money with the shop's currency symbol (₹ by default). */
export function useMoney() {
  const { data } = useShopConfig();
  const symbol = data?.currency.symbol ?? '₹';
  return useCallback((n: number | null | undefined) => money(n, symbol), [symbol]);
}

/** Href for a banner / notification target inside the app, or null for an outside link. */
export function hrefFor(t: Target | null | undefined): Href | null {
  if (!t) return null;
  switch (t.type) {
    case 'product':
      return { pathname: '/product/[slug]', params: { slug: t.value } };
    case 'store':
      return { pathname: '/store/[slug]', params: { slug: t.value } };
    case 'tailor':
      return { pathname: '/tailor/[slug]', params: { slug: t.value } };
    case 'order':
      return { pathname: '/orders/[number]', params: { number: t.value } };
    case 'category':
      return { pathname: '/explore', params: { category: t.value } };
    case 'explore': {
      const params: Record<string, string> = {};
      for (const [k, v] of Object.entries(t.value ?? {})) params[k.replace(/\[\]$/, '')] = Array.isArray(v) ? v.join(',') : String(v);
      return { pathname: '/explore', params };
    }
    case 'studio':
      return '/studio';
    case 'conversation':
      return { pathname: '/messages/[id]', params: { id: t.value } };
    case 'manufacturers':
      return { pathname: '/manufacturers', params: t.value ? { category: t.value } : {} };
    case 'seller_order':
      return { pathname: '/seller/orders/[number]', params: { number: t.value } };
    case 'seller_chat':
      return { pathname: '/seller/inbox/[id]', params: { id: t.value } };
    case 'seller':
      return t.value === 'products' ? '/seller/products' : t.value === 'orders' ? '/seller/orders' : t.value === 'earnings' ? '/seller/earnings' : t.value === 'inbox' ? '/seller/inbox' : t.value === 'verification' ? '/seller/verification' : t.value === 'subscription' ? '/seller/plan' : '/seller';
    case 'notifications':
      return '/notifications';
    case 'url':
      // Seller pages the website links to that the app also has (the website sends these as plain links).
      if (typeof t.value === 'string' && /\/vendor\/price-alerts\/?(\?.*)?$/.test(t.value)) return '/seller/price-alerts';
      if (typeof t.value === 'string' && /\/vendor\/payouts\/?(\?.*)?$/.test(t.value)) return '/seller/earnings';
      if (typeof t.value === 'string' && /\/vendor\/subscription(\/.*)?$/.test(t.value)) return '/seller/plan';
      return null;
    default:
      return null;
  }
}

export function useOpenTarget() {
  const router = useRouter();
  return useCallback(
    (t: Target | null | undefined, fallbackUrl?: string | null) => {
      const href = hrefFor(t);
      if (href) return router.push(href);
      const url = t?.type === 'url' ? t.value : fallbackUrl;
      if (url) WebBrowser.openBrowserAsync(url).catch(() => Linking.openURL(url));
    },
    [router],
  );
}

/** In the app from Google Play: tell the website about plan purchases it may not know, once each time the screen opens. */
export function useLostPurchases() {
  const qc = useQueryClient();
  useEffect(() => {
    if (planMode !== 'google') return;
    (async () => {
      let started = false;
      for (const token of await lostPurchases()) {
        const r = await api.sellerPlanGooglePurchase(token).catch(() => null);
        started ||= !!r?.paid;
      }
      if (started) for (const k of ['seller-plan', 'seller-dashboard', 'seller-status', 'seller-product-form']) qc.invalidateQueries({ queryKey: [k] });
    })().catch(() => undefined); // no Play Store or no connection: next time
  }, [qc]);
}
