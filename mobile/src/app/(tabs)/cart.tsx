import { Image } from 'expo-image';
import { Link, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Price } from '@/components/Price';
import { Button, Card, Empty, Icon, T } from '@/components/ui';
import { lineKey } from '@/lib/cartLogic';
import { useMoney } from '@/lib/hooks';
import { useQuote } from '@/lib/useQuote';
import { useAuth } from '@/store/auth';
import { useCart } from '@/store/cart';
import { colors, fonts, radius, space } from '@/theme';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function Cart() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const money = useMoney();
  const { lines, coupon, setQty, remove, setCoupon } = useCart();
  const user = useAuth((s) => s.user);
  const quote = useQuote();
  const [code, setCode] = useState('');
  const q = quote.data;
  const count = lines.reduce((n, l) => n + l.qty, 0);

  const serverLine = (i: number) => {
    const l = lines[i];
    return q?.lines.find((s) => s.product.id === l.product_id && (s.variant?.id ?? null) === (l.variant_id ?? null) && (s.tailor_id ?? null) === (l.tailor_id ?? null));
  };

  return (
    <View style={{ flex: 1 }}>
      <View style={[st.head, { paddingTop: insets.top + 8 }]}>
        <T v="titleLg" color={colors.onHeader}>My Cart{count ? ` (${count})` : ''}</T>
        <View style={st.safe}><Icon name="verified_user" size={14} color={colors.onGold} /><T v="labelSm" color={colors.onGold}>Safe Pay</T></View>
      </View>
      {!lines.length ? (
        <Empty icon="shopping_cart" title="Your cart is empty" body="Find something handmade you'll love." action="Start shopping" onAction={() => router.navigate('/')} />
      ) : (
        <>
          <ScrollView contentContainerStyle={{ padding: space.page, gap: space.sm, paddingBottom: 120 }}>
            {user?.address ? (
              <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <T v="titleSm">Deliver to: {user.name}</T>
                  <T v="bodySm" color={colors.onSurfaceVariant} numberOfLines={1}>{[user.address, user.city, user.postcode].filter(Boolean).join(', ')}</T>
                </View>
                <Link href="/profile"><T v="labelMd" color={colors.primary}>Change</T></Link>
              </Card>
            ) : null}

            {lines.map((l, i) => {
              const s = serverLine(i);
              const issue = q?.issues.find((x) => x.index === i);
              const key = lineKey(l);
              return (
                <Card key={key} style={{ gap: 10 }}>
                  <View style={{ flexDirection: 'row', gap: 12 }}>
                    <Link href={{ pathname: '/product/[slug]', params: { slug: l.slug } }} asChild>
                      <Pressable><Image source={l.image} style={st.thumb} contentFit="cover" /></Pressable>
                    </Link>
                    <View style={{ flex: 1, gap: 3 }}>
                      <T v="titleSm" numberOfLines={2}>{l.name}</T>
                      {l.store ? <T v="bodySm" color={colors.onSurfaceVariant}>Seller: {l.store}</T> : null}
                      {Object.entries(l.options ?? {}).length ? (
                        <T v="bodySm" color={colors.onSurfaceVariant}>{Object.entries(l.options ?? {}).map(([k, v]) => `${k}: ${v}`).join(' · ')}</T>
                      ) : null}
                      <Price price={s?.price ?? l.price} compare={l.compare_price} size="md" />
                      {s ? <T v="bodySm" color={s.shipping ? colors.onSurfaceVariant : colors.success}>{s.shipping ? `Delivery ${money(s.shipping)}` : 'Free delivery'}</T> : null}
                      {s && s.price < l.price && (s.min_order_qty ?? 1) <= s.qty ? <T v="bodySm" color={colors.success}>Bulk price applied</T> : null}
                      {issue ? <T v="bodySm" color={colors.error}>{issue.message}</T> : null}
                      {!issue && s?.below_min_order ? <T v="bodySm" color={colors.error}>Minimum order {s.min_order_qty} (sizes and colours together)</T> : null}
                    </View>
                  </View>
                  <View style={st.lineFoot}>
                    <View style={st.stepper}>
                      <Pressable style={st.stepBtn} onPress={() => setQty(key, l.qty - 1)} accessibilityLabel="Decrease quantity"><T v="labelLg">−</T></Pressable>
                      <TextInput
                        key={`${key}:${l.qty}`}
                        defaultValue={String(l.qty)}
                        keyboardType="number-pad"
                        accessibilityLabel="Quantity"
                        onEndEditing={(e) => setQty(key, Number(e.nativeEvent.text.replace(/[^0-9]/g, '')) || l.qty)}
                        style={st.qtyInput}
                      />
                      <Pressable style={st.stepBtn} onPress={() => setQty(key, l.qty + 1)} accessibilityLabel="Increase quantity"><T v="labelLg">+</T></Pressable>
                    </View>
                    <Pressable onPress={() => remove(key)} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      <Icon name="delete" size={18} color={colors.onSurfaceVariant} />
                      <T v="labelSm" color={colors.onSurfaceVariant}>Remove</T>
                    </Pressable>
                  </View>
                </Card>
              );
            })}

            <Card style={{ gap: 8 }}>
              <T v="titleSm">Coupons</T>
              {coupon && q?.coupon ? (
                <View style={st.applied}>
                  <Icon name="local_offer" size={18} color={colors.success} />
                  <T v="bodyMd" style={{ flex: 1 }}><T v="labelLg">{q.coupon.code}</T> applied{q.coupon.description ? ` · ${q.coupon.description}` : ''}</T>
                  <Pressable onPress={() => setCoupon(null)}><T v="labelMd" color={colors.error}>Remove</T></Pressable>
                </View>
              ) : (
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <TextInput value={code} onChangeText={setCode} autoCapitalize="characters" placeholder="Enter coupon code" placeholderTextColor={colors.outline} style={st.input} />
                  <Button small title="Apply" disabled={!code.trim()} onPress={() => { setCoupon(code); setCode(''); }} />
                </View>
              )}
              {coupon && q?.coupon_error ? <T v="bodySm" color={colors.error}>{coupon}: {q.coupon_error}</T> : null}
            </Card>

            {q ? (
              <Card style={{ gap: 8 }}>
                <T v="titleSm" color={colors.onSurfaceVariant}>PRICE DETAILS</T>
                <Row label={`Price (${q.totals.count} items)`} value={money(q.totals.compare)} />
                {q.totals.compare > q.totals.subtotal ? <Row label="Discount" value={`−${money(q.totals.compare - q.totals.subtotal)}`} green /> : null}
                {q.totals.discount ? <Row label="Coupon" value={`−${money(q.totals.discount)}`} green /> : null}
                <Row label="Delivery charges" value={q.totals.shipping ? money(q.totals.shipping) : 'FREE'} green={!q.totals.shipping} />
                {q.totals.tax ? <Row label={`Tax (${q.totals.tax_rate}%)`} value={money(q.totals.tax)} /> : null}
                <View style={st.divider} />
                <Row label="Total amount" value={money(q.totals.total)} bold />
                {q.totals.savings > 0 ? <T v="labelMd" color={colors.success}>You will save {money(q.totals.savings)} on this order</T> : null}
              </Card>
            ) : null}
          </ScrollView>

          <View style={st.dock}>
            <View style={{ flex: 1 }}>
              {q ? <T v="headlineMd">{money(q.totals.total)}</T> : <T v="bodyMd">Updating prices…</T>}
              {q && q.totals.compare > q.totals.total ? <T v="bodySm" color={colors.onSurfaceVariant} style={{ textDecorationLine: 'line-through' }}>{money(q.totals.compare)}</T> : null}
            </View>
            <Button kind="buy" title="Place Order" style={{ flex: 1 }} disabled={!q || !q.lines.length || q.lines.some((x) => x.below_min_order)} onPress={() => router.push(user ? '/checkout' : { pathname: '/login', params: { next: '/checkout' } })} />
          </View>
        </>
      )}
    </View>
  );
}

function Row({ label, value, green, bold }: { label: string; value: string; green?: boolean; bold?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
      <T v={bold ? 'titleMd' : 'bodyMd'}>{label}</T>
      <T v={bold ? 'titleMd' : 'bodyMd'} color={green ? colors.success : colors.onSurface}>{value}</T>
    </View>
  );
}


const st = StyleSheet.create({
  head: { backgroundColor: colors.header, paddingHorizontal: space.page, paddingBottom: space.md, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  safe: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.gold, borderRadius: radius.sm, paddingHorizontal: 8, paddingVertical: 3 },
  thumb: { width: 80, height: 80, borderRadius: radius.sm, backgroundColor: colors.surfaceLow },
  lineFoot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.outlineVariant },
  stepper: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: colors.outlineVariant, borderRadius: radius.md, overflow: 'hidden' },
  qtyInput: { minWidth: 52, textAlign: 'center', paddingVertical: 4, fontFamily: fonts.semibold, fontSize: 14, color: colors.onSurface },
  stepBtn: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceLow },
  input: { flex: 1, borderWidth: 1, borderColor: colors.outlineVariant, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 8, fontFamily: fonts.body, fontSize: 14, color: colors.onSurface },
  applied: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.successContainer, padding: 10, borderRadius: radius.md },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.outlineVariant, marginVertical: 4 },
  dock: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.page, backgroundColor: colors.surface, borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.outlineVariant },
});
