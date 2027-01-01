import { useQueryClient } from '@tanstack/react-query';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, ScrollView, View } from 'react-native';
import { RazorpayCheckout } from '@/components/RazorpayCheckout';
import { SellerGate } from '@/components/SellerBits';
import { BackBar } from '@/components/TopBar';
import { Button, Card, Empty, Loading, T } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { money } from '@/lib/format';
import { buyWithGoogle, lostPurchases } from '@/lib/google-play';
import { planMode } from '@/lib/plans';
import type { RazorpayResult } from '@/lib/razorpay';
import type { GoogleOffer, PlanInvoice, RazorpayPayment } from '@/lib/types';
import { colors, space } from '@/theme';

/**
 * Pays one plan invoice, with Razorpay, or in the app from Google Play the way the seller picks on Google's screen.
 * The plan starts when the website has checked the payment.
 */
export default function PayPlan() {
  if (planMode === 'off') return <Redirect href="/seller/plan" />;
  return (
    <SellerGate>
      <Pay />
    </SellerGate>
  );
}

type Step = 'starting' | 'google' | 'paying' | 'checking' | 'stopped' | 'paid';

function Pay() {
  const { invoice } = useLocalSearchParams<{ invoice: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const [step, setStep] = useState<Step>('starting');
  const [payment, setPayment] = useState<RazorpayPayment | null>(null);
  const [inv, setInv] = useState<PlanInvoice | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const id = useRef(invoice); // an upgrade from an earlier day gets a new invoice

  const paid = useCallback(() => {
    for (const k of ['seller-plan', 'seller-dashboard', 'seller-status', 'seller-product-form']) qc.invalidateQueries({ queryKey: [k] });
    setStep('paid');
  }, [qc]);

  const google = useCallback(async (offer: GoogleOffer) => {
    setStep('google');
    const r = await buyWithGoogle(offer);
    if (r.kind === 'stopped') {
      setMessage(r.message);
      return setStep('stopped');
    }
    setStep(r.kind === 'razorpay' ? 'starting' : 'checking');
    try {
      if (r.kind === 'razorpay') {
        const pay = await api.sellerPlanRazorpayChosen(id.current, r.token);
        setPayment(pay.payment);
        setMessage(pay.message);
        return setStep(pay.payment ? 'paying' : 'stopped');
      }
      const done = await api.sellerPlanGooglePurchase(r.token);
      if (done.paid) return paid();
      setMessage(done.message);
    } catch (e) {
      setMessage(e instanceof ApiError ? e.message : 'We could not reach the shop. If you paid, your plan starts when you open this page again with a connection. Do not pay twice.');
    }
    setStep('stopped');
  }, [paid]);

  const load = useCallback(async () => {
    try {
      const r = await api.sellerPlanPay(id.current);
      if (r.invoice) {
        setInv(r.invoice);
        id.current = String(r.invoice.id);
      }
      if (r.google) return await google(r.google);
      setPayment(r.payment);
      setMessage(r.message);
      setStep(r.payment ? 'paying' : 'stopped');
    } catch (e) {
      setMessage(e instanceof ApiError ? e.message : 'Could not start the payment.');
      setStep('stopped');
    }
  }, [google]);

  useEffect(() => {
    load();
  }, [load]);

  const again = () => {
    setStep('starting');
    load();
  };

  /** Asks the website, which asks Razorpay, and Google about purchases it may have missed: the money may have been taken although the app was not told. */
  const check = async (why: string) => {
    setStep('checking');
    try {
      for (const token of await lostPurchases().catch(() => [])) {
        if ((await api.sellerPlanGooglePurchase(token).catch(() => null))?.paid) return paid();
      }
      const r = await api.sellerPlanCheck(id.current);
      if (r.paid) return paid();
      setMessage(why);
    } catch {
      setMessage(why);
    }
    setStep('stopped');
  };

  const success = async (r: RazorpayResult) => {
    setStep('checking');
    try {
      await api.sellerPlanVerify(id.current, r);
      paid();
    } catch {
      await check('We could not confirm the payment yet. If money was taken, your plan starts within a few minutes. Do not pay again before then.');
    }
  };

  const back = () => (router.canGoBack() ? router.back() : router.replace('/seller/plan'));

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <BackBar title="Pay for your plan" />
      {step === 'paying' && payment && Platform.OS !== 'web' ? (
        <RazorpayCheckout payment={payment} onSuccess={success} onStop={check} />
      ) : step === 'starting' || step === 'google' || step === 'checking' ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 }}>
          <Loading />
          <T v="bodyMd" color={colors.onSurfaceVariant}>{step === 'checking' ? 'Confirming your payment…' : step === 'google' ? 'Choose how to pay on Google\'s screen…' : 'Starting secure payment…'}</T>
        </View>
      ) : step === 'paid' ? (
        <Empty icon="check_circle" title="Payment received" body={inv ? `${planMode === 'google' ? '' : `${money(inv.total)} paid. `}${inv.purpose === 'next' ? 'Your new plan starts when the current one ends.' : 'Your plan is running.'}` : 'Your plan is running.'} action="See my plan" onAction={back} />
      ) : (
        <ScrollView contentContainerStyle={{ padding: space.lg, gap: space.md }}>
          {inv ? (
            <Card style={{ gap: 6 }}>
              {inv.lines.map((l) => <Line key={l.name} name={l.name} total={l.total} />)}
              {inv.tax > 0 ? <Line name="GST" total={inv.tax} /> : null}
              <Line name="Total" total={inv.total} bold />
            </Card>
          ) : null}
          <Empty icon="error_outline" title="Payment not completed" body={Platform.OS === 'web' && step === 'paying' ? 'Online payment opens in the Android or iOS app.' : message ?? undefined} />
          <Button kind="buy" title="Try again" onPress={again} />
          <Button kind="outline" title="I have paid, check again" onPress={() => check(planMode === 'google' ? 'No payment for this invoice is confirmed yet.' : 'Razorpay has not confirmed a payment for this invoice yet.')} />
          <Button kind="ghost" title="Pay later" onPress={back} />
        </ScrollView>
      )}
    </View>
  );
}

function Line({ name, total, bold }: { name: string; total: number; bold?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
      <T v={bold ? 'titleMd' : 'bodyMd'} style={{ flex: 1 }}>{name}</T>
      <T v={bold ? 'titleMd' : 'bodyMd'}>{money(total)}</T>
    </View>
  );
}
