import Constants from 'expo-constants';

/**
 * The CrazyShoppe website the app talks to. The app calls <url>/api/v1/…
 *
 * The address is fixed to https://crazyshoppe.com, so the app opens straight into the store with no setup
 * screen. A different build can point elsewhere with EXPO_PUBLIC_API_URL or "extra.apiUrl" in app.json.
 */
export const DEFAULT_SITE_URL = 'https://crazyshoppe.com';

const fromEnv = process.env.EXPO_PUBLIC_API_URL;
const fromConfig = (Constants.expoConfig?.extra as { apiUrl?: string } | undefined)?.apiUrl;

export function normalizeUrl(raw: string): string {
  let u = String(raw || '').trim().replace(/\/+$/, '');
  if (u && !/^https?:\/\//i.test(u)) u = `https://${u}`;
  return u;
}

function usable(u: string): boolean {
  return /^https?:\/\/[^\s/]+/i.test(u) && !/your-domain\.com/i.test(u);
}

const built = normalizeUrl(fromEnv || fromConfig || '');
const siteUrl = usable(built) ? built : DEFAULT_SITE_URL;

export function getSiteUrl(): string {
  return siteUrl;
}
export function getApiUrl(): string {
  return `${siteUrl}/api/v1`;
}
