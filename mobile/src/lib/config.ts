import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';

/**
 * Your CrazyShoppe website address (the Laravel marketplace). The app calls <url>/api/v1/…
 *
 * Set it at build time with EXPO_PUBLIC_API_URL in .env or "extra.apiUrl" in app.json. If the build has no
 * real address (still "your-domain.com"), the app asks for it on first launch and remembers it. It can also be
 * changed later from Account → Website address.
 */
const fromEnv = process.env.EXPO_PUBLIC_API_URL;
const fromConfig = (Constants.expoConfig?.extra as { apiUrl?: string } | undefined)?.apiUrl;
const STORE_KEY = 'cs_site_url';

export function normalizeUrl(raw: string): string {
  let u = String(raw || '').trim().replace(/\/+$/, '');
  if (u && !/^https?:\/\//i.test(u)) u = `https://${u}`;
  return u;
}

/** True when the address is missing or still the example placeholder. */
export function isPlaceholder(u: string | null | undefined): boolean {
  return !u || /your-domain\.com/i.test(u);
}

export const BUILT_IN_SITE_URL = normalizeUrl(fromEnv || fromConfig || '');

let siteUrl = isPlaceholder(BUILT_IN_SITE_URL) ? '' : BUILT_IN_SITE_URL;

export function getSiteUrl(): string {
  return siteUrl;
}
export function getApiUrl(): string {
  return `${siteUrl}/api/v1`;
}

/** Loads a saved address (from the first-launch screen or Account → Website address). */
export async function loadSiteUrl(): Promise<string> {
  try {
    const saved = await AsyncStorage.getItem(STORE_KEY);
    if (saved && !isPlaceholder(saved)) siteUrl = saved;
  } catch {
    // Keep the built-in address.
  }
  return siteUrl;
}

export async function saveSiteUrl(raw: string): Promise<string> {
  siteUrl = normalizeUrl(raw);
  await AsyncStorage.setItem(STORE_KEY, siteUrl).catch(() => {});
  return siteUrl;
}

/** Checks that the address answers like a CrazyShoppe website (version 1.12.0 or newer). */
export async function probeSiteUrl(raw: string): Promise<{ ok: true; url: string; name: string } | { ok: false; error: string }> {
  const url = normalizeUrl(raw);
  if (!/^https?:\/\/[^\s/]+\.[^\s/]+/i.test(url) && !/^https?:\/\/(localhost|\d+\.\d+\.\d+\.\d+)/i.test(url)) {
    return { ok: false, error: 'Enter your website address, for example crazyshoppe.in' };
  }
  try {
    const res = await fetch(`${url}/api/v1/config`, { headers: { Accept: 'application/json' } });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data) return { ok: false, error: 'That site did not answer like a CrazyShoppe store (it needs website version 1.12.0 or newer).' };
    return { ok: true, url, name: String(data.site_name || 'CrazyShoppe') };
  } catch {
    return { ok: false, error: 'Could not reach that address. Check it and your internet connection.' };
  }
}
