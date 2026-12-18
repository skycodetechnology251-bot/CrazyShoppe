import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import * as WebBrowser from 'expo-web-browser';
import { Link, useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { BackBar } from '@/components/TopBar';
import { Button, Card, ErrorState, Icon, Loading, T } from '@/components/ui';
import { api } from '@/lib/api';
import { shortDate, titleCase } from '@/lib/format';
import { useMoney } from '@/lib/hooks';
import { colors, radius, space } from '@/theme';
import { STATUS_COLOR } from '@/lib/status';

const STEPS = ['pending', 'processing', 'shipped', 'delivered'];
const PAY: Record<string, string> = { razorpay: 'Paid online', card: 'Card', cod: 'Cash on delivery', bank: 'Bank transfer' };

export default function OrderScreen() {
  const { number, placed } = useLocalSearchParams<{ number: string; placed?: string }>();
  const router = useRouter();
  const money = useMoney();
  const q = useQuery({ queryKey: ['order', number], queryFn: () => api.order(number).then((r) => r.data) });
  const o = q.data;
  const step = o ? STEPS.indexOf(o.status) : -1;

  return (
    <View style={{ flex: 1 }}>
      <BackBar title={`Order #${number}`} />
      {q.isPending ? <Loading /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : o ? (
        <ScrollView contentContainerStyle={{ padding: space.page, gap: space.md, paddingBottom: 40 }}>
          {placed ? (
            <View style={st.success}>
              <Icon name="check_circle" size={40} color={colors.success} />
              <T v="headlineMd">{o.awaiting_payment ? 'Order saved' : 'Order placed!'}</T>
              <T v="bodyMd" color={colors.onSurfaceVariant} style={{ textAlign: 'center' }}>
                {o.awaiting_payment ? 'Your payment is not complete yet. Pay now to confirm it.' : 'We have told the makers. You will get updates here and by email.'}
              </T>
            </View>
          ) : null}

          {o.awaiting_payment ? <Button kind="buy" icon="account_balance_wallet" title={`Pay ${money(o.total)} now`} onPress={() => router.push({ pathname: '/pay/[number]', params: { number: o.number } })} /> : null}

          <Card style={{ gap: 12 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <T v="titleMd">Status</T>
              <T v="labelLg" color={STATUS_COLOR[o.status] ?? colors.onSurface}>{titleCase(o.status)}</T>
            </View>
            {o.status !== 'cancelled' ? (
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                {STEPS.map((s, i) => (
                  <View key={s} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', width: '100%' }}>
                      <View style={[st.bar, { backgroundColor: i === 0 ? 'transparent' : i <= step ? colors.success : colors.outlineVariant }]} />
                      <View style={[st.node, { backgroundColor: i <= step ? colors.success : colors.outlineVariant }]}>{i <= step ? <Icon name="check" size={12} color="#fff" /> : null}</View>
                      <View style={[st.bar, { backgroundColor: i === STEPS.length - 1 ? 'transparent' : i < step ? colors.success : colors.outlineVariant }]} />
                    </View>
                    <T v="labelSm" color={i <= step ? colors.onSurface : colors.onSurfaceVariant}>{titleCase(s)}</T>
                  </View>
                ))}
              </View>
            ) : null}
            {o.events.map((e, i) => (
              <View key={i} style={{ flexDirection: 'row', gap: 10 }}>
                <Icon name="radio_button_checked" size={16} color={i === 0 ? colors.primary : colors.outline} />
                <View style={{ flex: 1 }}>
                  <T v="labelLg">{e.title}</T>
                  {e.note ? <T v="bodySm" color={colors.onSurfaceVariant}>{e.note}</T> : null}
                  <T v="bodySm" color={colors.outline}>{shortDate(e.at)}</T>
                </View>
              </View>
            ))}
          </Card>

          {o.shipments?.length ? (
            <Card style={{ gap: 12 }}>
              <T v="titleMd">Tracking</T>
              {o.shipments.map((sh) => (
                <View key={sh.awb} style={st.shipment}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Icon name="local_shipping" color={colors.primary} />
                    <View style={{ flex: 1 }}>
                      <T v="labelLg">{sh.courier || 'Courier'}{sh.store ? ` · ${sh.store}` : ''}</T>
                      <T v="bodySm" color={colors.onSurfaceVariant} selectable>AWB {sh.awb}</T>
                    </View>
                    <T v="labelMd" color={sh.delivered_at ? colors.success : colors.secondary}>{sh.status_label}</T>
                  </View>
                  {sh.delivered_at ? (
                    <T v="bodySm" color={colors.success}>Delivered {shortDate(sh.delivered_at)}</T>
                  ) : sh.expected_delivery ? (
                    <T v="bodySm" color={colors.onSurfaceVariant}>Expected by {shortDate(sh.expected_delivery)}</T>
                  ) : null}
                  {sh.activities.slice(0, 4).map((a, i) => (
                    <View key={i} style={{ flexDirection: 'row', gap: 8 }}>
                      <Icon name="radio_button_checked" size={14} color={i === 0 ? colors.primary : colors.outline} />
                      <View style={{ flex: 1 }}>
                        <T v="bodySm">{a.activity || a.status}</T>
                        <T v="bodySm" color={colors.outline}>{[a.location, a.date].filter(Boolean).join(' · ')}</T>
                      </View>
                    </View>
                  ))}
                  {sh.track_url ? <Button kind="outline" small icon="open_in_new" title="Track parcel" onPress={() => WebBrowser.openBrowserAsync(sh.track_url!)} /> : null}
                </View>
              ))}
            </Card>
          ) : null}

          <Card style={{ gap: 12 }}>
            <T v="titleMd">Items</T>
            {o.items.map((it) => (
              <View key={it.id} style={{ flexDirection: 'row', gap: 10 }}>
                <Image source={it.image} style={st.thumb} contentFit="cover" />
                <View style={{ flex: 1, gap: 2 }}>
                  {it.product_slug ? (
                    <Link href={{ pathname: '/product/[slug]', params: { slug: it.product_slug } }}><T v="titleSm" numberOfLines={2}>{it.name}</T></Link>
                  ) : <T v="titleSm">{it.name}</T>}
                  {Object.keys(it.options).length ? <T v="bodySm" color={colors.onSurfaceVariant}>{Object.entries(it.options).map(([k, v]) => `${k}: ${v}`).join(' · ')}</T> : null}
                  <T v="bodySm" color={colors.onSurfaceVariant}>Qty {it.quantity} · {money(it.total)}{it.store ? ` · ${it.store.name}` : ''}</T>
                  <T v="labelSm" color={STATUS_COLOR[it.status] ?? colors.onSurface}>{titleCase(it.status)}{it.tailor_stage ? ` · Tailor: ${titleCase(it.tailor_stage)}` : ''}</T>
                  {it.tracking_number ? <T v="bodySm">Tracking: {it.carrier ? `${it.carrier} ` : ''}{it.tracking_number}</T> : null}
                </View>
              </View>
            ))}
          </Card>

          <Card style={{ gap: 6 }}>
            <T v="titleMd">Payment</T>
            <Row label="Items" value={money(o.subtotal)} />
            {o.discount ? <Row label={`Coupon ${o.coupon_code ?? ''}`} value={`−${money(o.discount)}`} /> : null}
            <Row label="Delivery" value={o.shipping ? money(o.shipping) : 'FREE'} />
            {o.tax ? <Row label="Tax" value={money(o.tax)} /> : null}
            <Row label="Total" value={money(o.total)} bold />
            <T v="bodySm" color={colors.onSurfaceVariant}>{PAY[o.payment_method] ?? o.payment_method} · {titleCase(o.payment_status)}</T>
          </Card>

          <Card style={{ gap: 4 }}>
            <T v="titleMd">{o.delivery_method === 'pickup' ? 'Local pickup' : 'Delivery address'}</T>
            <T v="bodyMd">{o.customer_name}</T>
            {o.delivery_method === 'shipping' ? <T v="bodyMd" color={colors.onSurfaceVariant}>{[o.address, o.city, o.postcode, o.country].filter(Boolean).join(', ')}</T> : null}
            {o.phone ? <T v="bodyMd" color={colors.onSurfaceVariant}>{o.phone}</T> : null}
          </Card>

          {o.invoice_url ? (
            <Pressable onPress={() => WebBrowser.openBrowserAsync(o.invoice_url!)} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'center' }}>
              <Icon name="receipt" size={18} color={colors.primary} />
              <T v="labelLg" color={colors.primary}>View invoice (website sign-in needed)</T>
            </Pressable>
          ) : null}
          <Button kind="outline" title="Continue shopping" onPress={() => router.navigate('/')} />
        </ScrollView>
      ) : null}
    </View>
  );
}

function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
      <T v={bold ? 'titleMd' : 'bodyMd'}>{label}</T>
      <T v={bold ? 'titleMd' : 'bodyMd'}>{value}</T>
    </View>
  );
}

const st = StyleSheet.create({
  shipment: { gap: 8, padding: space.md, borderRadius: radius.md, backgroundColor: colors.surfaceLow },
  success: { alignItems: 'center', gap: 6, backgroundColor: colors.successContainer, borderRadius: radius.lg, padding: space.lg },
  bar: { flex: 1, height: 3 },
  node: { width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  thumb: { width: 64, height: 64, borderRadius: radius.sm, backgroundColor: colors.surfaceLow },
});
