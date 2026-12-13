import Constants from 'expo-constants';

/**
 * Your CrazyShoppe website address (the Laravel marketplace). Set EXPO_PUBLIC_API_URL in .env,
 * or "extra.apiUrl" in app.json. The app calls <url>/api/v1/…
 */
const fromEnv = process.env.EXPO_PUBLIC_API_URL;
const fromConfig = (Constants.expoConfig?.extra as { apiUrl?: string } | undefined)?.apiUrl;

export const SITE_URL = String(fromEnv || fromConfig || 'http://localhost:8000').replace(/\/+$/, '');
export const API_URL = `${SITE_URL}/api/v1`;
