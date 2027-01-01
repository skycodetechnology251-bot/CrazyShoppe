import type { Purchase } from 'expo-iap';
import { planMode } from './plans';
import type { GoogleOffer } from './types';

/** What happened on Google's payment screen. */
export type GoogleResult =
  | { kind: 'bought'; token: string } // paid through Google, or waiting for the money; the website asks Google which
  | { kind: 'razorpay'; token: string } // the seller picked Razorpay; the token goes with the report to Google
  | { kind: 'stopped'; message: string | null };

/** The library is only loaded in the app from Google Play. */
async function store() {
  const iap = await import('expo-iap');
  await iap.initConnection({ enableBillingProgramAndroid: 'user-choice-billing' });
  return iap;
}

/** Opens Google's screen for one plan and waits for what the seller does there. */
export async function buyWithGoogle(offer: GoogleOffer): Promise<GoogleResult> {
  let iap: Awaited<ReturnType<typeof store>>;
  try {
    iap = await store();
    const found = await iap.fetchProducts({ skus: [offer.product_id], type: 'in-app' });
    if (!found?.some((p) => p.id === offer.product_id)) return { kind: 'stopped', message: 'Google Play does not offer this plan yet. Please try again later.' };
  } catch {
    return { kind: 'stopped', message: 'Google Play could not be opened. Check that you are signed in to the Play Store and online, then try again.' };
  }
  return new Promise((resolve) => {
    const listeners: { remove: () => void }[] = [];
    let over = false;
    const end = (r: GoogleResult) => {
      if (over) return;
      over = true;
      listeners.forEach((l) => l.remove());
      resolve(r);
    };
    const failed = async (e: unknown) => {
      const code = (e as { code?: string } | null)?.code;
      if (code === iap.ErrorCode.UserCancelled) return end({ kind: 'stopped', message: null });
      if (code === iap.ErrorCode.AlreadyOwned) {
        const token = (await openPurchases().catch(() => [])).find((p) => p.productId === offer.product_id)?.purchaseToken;
        if (token) return end({ kind: 'bought', token });
      }
      end({ kind: 'stopped', message: 'Google Play did not complete the payment. Please try again.' });
    };
    listeners.push(
      iap.purchaseUpdatedListener((p) => {
        if (p.productId === offer.product_id && p.purchaseToken) end({ kind: 'bought', token: p.purchaseToken });
      }),
      iap.userChoiceBillingListenerAndroid((d) => end({ kind: 'razorpay', token: d.externalTransactionToken })),
      iap.purchaseErrorListener(failed),
    );
    iap
      .requestPurchase({ type: 'in-app', request: { google: { skus: [offer.product_id], obfuscatedAccountId: offer.account_id, obfuscatedProfileId: offer.profile_id } } })
      .catch(failed);
  });
}

async function openPurchases(): Promise<Purchase[]> {
  return (await store()).getAvailablePurchases();
}

/** Plan purchases the website has not used up yet, for example because the app was closed right after paying. */
export async function lostPurchases(): Promise<string[]> {
  if (planMode !== 'google') return [];
  return (await openPurchases()).filter((p) => p.productId.startsWith('plan_') && p.purchaseToken).map((p) => p.purchaseToken!);
}
