import { useMutation, useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BackBar } from '@/components/TopBar';
import { Button, Card, Empty, Field, Icon, Loading, T } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { toItems } from '@/lib/cartLogic';
import { useMoney } from '@/lib/hooks';
import type { PaymentMethod } from '@/lib/types';
import { useQuote } from '@/lib/useQuote';
import { useAuth } from '@/store/auth';
import { useCart } from '@/store/cart';
import { colors, radius, space } from '@/theme';

const METHODS: Record<PaymentMethod, { label: string; note: string; icon: string }> = {
  razorpay: { label: 'Pay online', note: 'UPI, cards, net banking and wallets via Razorpay', icon: 'account_balance_wallet' },
  card: { label: 'Credit / Debit card', note: 'Demo card payment', icon: 'credit_card' },
  cod: { label: 'Cash on delivery', note: 'Pay when your order arrives', icon: 'payments' },
  bank: { label: 'Bank transfer', note: 'We email the bank details after you order', icon: 'account_balance' },
};

export default function Checkout() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const money = useMoney();
  const user = useAuth((s) => s.user);
  const { lines, coupon, clear } = useCart();
  const quote = useQuote();
  const studio = useQuery({ queryKey: ['studio'], queryFn: api.studio, enabled: !!quote.data?.needs_measurements });

  const [f, setF] = useState({
    customer_name: user?.name ?? '',
    email: user?.email ?? '',
    phone: user?.phone ?? '',
    address: user?.address ?? '',
    city: user?.city ?? '',
    postcode: user?.postcode ?? '',
    country: user?.country ?? 'India',
    notes: '',
    card_number: '',
  });
  const [delivery, setDelivery] = useState<'shipping' | 'pickup'>('shipping');
  const [picked, setMethod] = useState<PaymentMethod | null>(null);
  const [measurements, setMeasurements] = useState<Record<string, string>>({});
  const q = quote.data;

  const method = picked && q?.payment_methods.includes(picked) ? picked : (q?.payment_methods[0] ?? null);
  useEffect(() => {
    if (!user) router.replace({ pathname: '/login', params: { next: '/checkout' } });
  }, [user, router]);

  const place = useMutation({
    mutationFn: () =>
      api.checkout({
        items: toItems(lines),
        coupon,
        ...f,
        delivery_method: delivery,
        payment_method: method!,
        measurements: q?.needs_measurements ? measurements : undefined,
        card_number: method === 'card' ? f.card_number : undefined,
      }),
    onSuccess: (r) => {
      clear();
      useAuth.getState().refresh();
      if (r.order.payment_method === 'razorpay' && r.order.awaiting_payment) {
        router.replace({ pathname: '/pay/[number]', params: { number: r.order.number, payment: r.payment ? JSON.stringify(r.payment) : '' } });
      } else {
        router.replace({ pathname: '/orders/[number]', params: { number: r.order.number, placed: '1' } });
      }
    },
    onError: (e) => Alert.alert('Could not place your order', e instanceof ApiError ? e.message : 'Please try again.'),
  });
  const err = place.error instanceof ApiError ? place.error : null;
  const set = (k: keyof typeof f) => (v: string) => setF({ ...f, [k]: v });

  if (!lines.length) return <View style={{ flex: 1 }}><BackBar title="Checkout" /><Empty icon="shopping_cart" title="Your cart is empty" action="Start shopping" onAction={() => router.navigate('/')} /></View>;
  if (!q) return <View style={{ flex: 1 }}><BackBar title="Checkout" /><Loading /></View>;

  const shipping = delivery === 'pickup' ? 0 : q.totals.shipping;
  const total = delivery === 'pickup' ? q.totals.total - q.totals.shipping : q.totals.total;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <BackBar title="Checkout" />
      <ScrollView contentContainerStyle={{ padding: space.page, gap: space.md, paddingBottom: 120 + insets.bottom }} keyboardShouldPersistTaps="handled">
        <Card style={{ gap: 12 }}>
          <T v="titleMd">Contact</T>
          <Field label="Full name" value={f.customer_name} onChangeText={set('customer_name')} error={err?.field('customer_name')} autoComplete="name" />
          <Field label="Email" value={f.email} onChangeText={set('email')} keyboardType="email-address" autoCapitalize="none" error={err?.field('email')} />
          <Field label="Phone" value={f.phone} onChangeText={set('phone')} keyboardType="phone-pad" error={err?.field('phone')} autoComplete="tel" />
        </Card>

        <Card style={{ gap: 12 }}>
          <T v="titleMd">Delivery</T>
          {q.pickup_available ? (
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Choice on={delivery === 'shipping'} icon="local_shipping" label="Ship to me" onPress={() => setDelivery('shipping')} />
              <Choice on={delivery === 'pickup'} icon="storefront" label="Local pickup" onPress={() => setDelivery('pickup')} />
            </View>
          ) : null}
          {delivery === 'shipping' ? (
            <>
              <Field label="Address" value={f.address} onChangeText={set('address')} error={err?.field('address')} autoComplete="street-address" />
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <View style={{ flex: 1 }}><Field label="City" value={f.city} onChangeText={set('city')} error={err?.field('city')} /></View>
                <View style={{ flex: 1 }}><Field label="PIN code" value={f.postcode} onChangeText={set('postcode')} keyboardType="number-pad" error={err?.field('postcode')} /></View>
              </View>
              <Field label="Country" value={f.country} onChangeText={set('country')} />
            </>
          ) : <T v="bodyMd" color={colors.onSurfaceVariant}>The maker will message you when your order is ready to collect.</T>}
        </Card>

        {q.needs_measurements ? (
          <Card style={{ gap: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Icon name="straighten" color={colors.primary} /><T v="titleMd">Your measurements</T></View>
            <T v="bodySm" color={colors.onSurfaceVariant}>For your made-to-measure items. Use inches, or add “cm”.</T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {(studio.data?.measurements ?? ['Bust / chest', 'Waist', 'Hip', 'Shoulder', 'Sleeve length', 'Length']).map((m) => (
                <View key={m} style={{ width: '48%' }}>
                  <Field label={m} value={measurements[m] ?? ''} onChangeText={(v) => setMeasurements({ ...measurements, [m]: v })} keyboardType="numbers-and-punctuation" />
                </View>
              ))}
            </View>
          </Card>
        ) : null}

        <Card style={{ gap: 10 }}>
          <T v="titleMd">Payment</T>
          {q.payment_methods.map((m) => (
            <Pressable key={m} onPress={() => setMethod(m)} style={[st.method, method === m && st.methodOn]}>
              <Icon name={METHODS[m].icon} color={method === m ? colors.primary : colors.onSurfaceVariant} />
              <View style={{ flex: 1 }}>
                <T v="labelLg">{METHODS[m].label}</T>
                <T v="bodySm" color={colors.onSurfaceVariant}>{METHODS[m].note}</T>
              </View>
              <Icon name={method === m ? 'radio_button_checked' : 'radio_button_unchecked'} color={method === m ? colors.primary : colors.outline} />
            </Pressable>
          ))}
          {method === 'card' ? <Field label="Card number" value={f.card_number} onChangeText={set('card_number')} keyboardType="number-pad" error={err?.field('card_number')} /> : null}
          {err?.field('payment_method') ? <T v="bodySm" color={colors.error}>{err.field('payment_method')}</T> : null}
        </Card>

        <Field label="Note for the maker (optional)" value={f.notes} onChangeText={set('notes')} multiline />

        <Card style={{ gap: 6 }}>
          <T v="titleSm" color={colors.onSurfaceVariant}>ORDER SUMMARY</T>
          <Line label={`Items (${q.totals.count})`} value={money(q.totals.subtotal)} />
          {q.totals.discount ? <Line label={`Coupon ${q.coupon?.code ?? ''}`} value={`−${money(q.totals.discount)}`} green /> : null}
          <Line label="Delivery" value={shipping ? money(shipping) : 'FREE'} green={!shipping} />
          {q.totals.tax ? <Line label="Tax" value={money(q.totals.tax)} /> : null}
          <Line label="Total" value={money(total)} bold />
        </Card>
      </ScrollView>
      <View style={[st.dock, { paddingBottom: insets.bottom + space.sm }]}>
        <View style={{ flex: 1 }}><T v="headlineMd">{money(total)}</T><T v="bodySm" color={colors.onSurfaceVariant}>{q.totals.count} items</T></View>
        <Button kind="buy" title={method === 'razorpay' ? 'Continue to Pay' : 'Place Order'} style={{ flex: 1.3 }} loading={place.isPending} disabled={!method} onPress={() => place.mutate()} />
      </View>
    </KeyboardAvoidingView>
  );
}

function Choice({ on, icon, label, onPress }: { on: boolean; icon: string; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[st.method, { flex: 1 }, on && st.methodOn]}>
      <Icon name={icon} color={on ? colors.primary : colors.onSurfaceVariant} />
      <T v="labelLg" color={on ? colors.primary : colors.onSurface}>{label}</T>
    </Pressable>
  );
}

function Line({ label, value, green, bold }: { label: string; value: string; green?: boolean; bold?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
      <T v={bold ? 'titleMd' : 'bodyMd'}>{label}</T>
      <T v={bold ? 'titleMd' : 'bodyMd'} color={green ? colors.success : colors.onSurface}>{value}</T>
    </View>
  );
}

const st = StyleSheet.create({
  method: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: radius.md, borderWidth: 1, borderColor: colors.outlineVariant },
  methodOn: { borderColor: colors.primary, borderWidth: 2, backgroundColor: colors.surfaceLow },
  dock: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.page, paddingTop: space.sm, backgroundColor: colors.surface, borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.outlineVariant },
});
