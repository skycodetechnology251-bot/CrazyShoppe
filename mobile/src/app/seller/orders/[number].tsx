import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { FormError, Section } from '@/components/FormBits';
import { SellerGate, StatusPill } from '@/components/SellerBits';
import { BackBar } from '@/components/TopBar';
import { Button, ErrorState, Field, Loading, T } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { money, shortDate, titleCase } from '@/lib/format';
import type { Courier, SellerOrderDetail } from '@/lib/types';
import { colors, radius, space } from '@/theme';

export default function SellerOrderScreen() {
  return (
    <SellerGate>
      <OrderScreen />
    </SellerGate>
  );
}

function OrderScreen() {
  const { number } = useLocalSearchParams<{ number: string }>();
  const q = useQuery({ queryKey: ['seller-order', number], queryFn: () => api.sellerOrder(number!) });
  return (
    <View style={{ flex: 1 }}>
      <BackBar title={`Order #${number}`} />
      {q.isPending ? <Loading /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : <Detail o={q.data.data} />}
    </View>
  );
}

const ACTION: Record<string, { label: string; icon: string }> = {
  processing: { label: 'Accept & start packing', icon: 'inventory' },
  shipped: { label: 'Mark shipped', icon: 'local_shipping' },
  delivered: { label: 'Mark delivered', icon: 'task_alt' },
  cancelled: { label: 'Cancel my items', icon: 'cancel' },
};

function Detail({ o }: { o: SellerOrderDetail }) {
  const qc = useQueryClient();
  const [ship, setShip] = useState(false);
  const [carrier, setCarrier] = useState('');
  const [awb, setAwb] = useState('');
  const update = (r: { data: SellerOrderDetail; message: string }) => {
    qc.setQueryData(['seller-order', o.number], { data: r.data });
    qc.invalidateQueries({ queryKey: ['seller-orders'] });
    qc.invalidateQueries({ queryKey: ['seller-dashboard'] });
  };
  const status = useMutation({
    mutationFn: (d: { status: string; carrier?: string; tracking_number?: string }) => api.sellerOrderStatus(o.number, d),
    onSuccess: (r) => {
      update(r);
      setShip(false);
    },
  });
  const err = status.error instanceof ApiError ? status.error : null;
  const go = (s: string) => {
    if (s === 'shipped') return setShip(true);
    const run = () => status.mutate({ status: s });
    if (s === 'cancelled') Alert.alert('Cancel your items in this order?', 'The shopper is told and refunded for these items. This cannot be undone.', [{ text: 'Keep order', style: 'cancel' }, { text: 'Cancel items', style: 'destructive', onPress: run }]);
    else if (s === 'delivered') Alert.alert('Mark as delivered?', 'Only do this once the shopper has the parcel.', [{ text: 'Not yet', style: 'cancel' }, { text: 'Delivered', onPress: run }]);
    else run();
  };

  return (
    <ScrollView contentContainerStyle={{ padding: space.page, gap: space.md, paddingBottom: 48 }}>
      <View style={st.head}>
        <View style={{ flex: 1, gap: 4 }}>
          <T v="titleLg">{o.customer_name}</T>
          <T v="bodySm" color={colors.onSurfaceVariant}>Placed {shortDate(o.placed_at)} · {o.payment_method === 'cod' ? 'Cash on delivery' : `Paid online (${o.payment_status})`}</T>
        </View>
        <StatusPill status={o.status} />
      </View>

      {o.next_statuses.length ? (
        <Section title="Next step" icon="flag">
          {o.next_statuses.filter((s) => s !== 'cancelled').map((s) => (
            <Button key={s} title={ACTION[s]?.label ?? titleCase(s)} icon={ACTION[s]?.icon} loading={status.isPending && status.variables?.status === s} onPress={() => go(s)} />
          ))}
          {ship ? (
            <View style={{ gap: space.sm }}>
              <Field label="Courier name" value={carrier} onChangeText={setCarrier} placeholder="Delhivery, Blue Dart, India Post…" error={err?.field('carrier')} />
              <Field label="Tracking / AWB number (optional)" value={awb} onChangeText={setAwb} autoCapitalize="characters" />
              <Button title="Save as shipped" icon="check" loading={status.isPending} disabled={!carrier.trim()} onPress={() => status.mutate({ status: 'shipped', carrier: carrier.trim(), tracking_number: awb.trim() || undefined })} />
            </View>
          ) : null}
          {o.next_statuses.includes('cancelled') ? <Button title={ACTION.cancelled.label} kind="ghost" icon="cancel" onPress={() => go('cancelled')} /> : null}
          <FormError error={status.error} shown={['carrier']} />
        </Section>
      ) : null}

      {o.shiprocket && o.status !== 'cancelled' && o.status !== 'delivered' ? <Shiprocket o={o} onUpdate={update} /> : null}
      {o.shipment && !o.shiprocket ? <Tracking o={o} /> : null}

      <Section title="Items" icon="shopping_bag">
        {o.items.map((i) => (
          <View key={i.id} style={st.item}>
            <Image source={i.image} style={st.thumb} />
            <View style={{ flex: 1, gap: 2 }}>
              <T v="titleSm" numberOfLines={2}>{i.name}</T>
              {Object.entries(i.options ?? {}).length ? <T v="bodySm" color={colors.onSurfaceVariant}>{Object.entries(i.options).map(([k, v]) => `${titleCase(k)}: ${v}`).join(' · ')}</T> : null}
              <T v="bodySm" color={colors.onSurfaceVariant}>{i.quantity} × {money(i.price)} = {money(i.total)}</T>
              {i.carrier ? <T v="bodySm" color={colors.primary}>{i.carrier}{i.tracking_number ? ` · ${i.tracking_number}` : ''}</T> : null}
            </View>
            <StatusPill status={i.status} />
          </View>
        ))}
        <View style={st.sum}><T v="bodyMd">Order total (your items)</T><T v="titleSm">{money(o.total)}</T></View>
        {o.commission > 0
          ? <View style={st.sum}><T v="bodyMd" color={colors.onSurfaceVariant}>Marketplace commission</T><T v="bodyMd" color={colors.onSurfaceVariant}>−{money(o.commission)}</T></View>
          : <View style={st.sum}><T v="bodyMd" color={colors.onSurfaceVariant}>Marketplace commission</T><T v="bodyMd" color={colors.success}>None</T></View>}
        <View style={st.sum}><T v="titleSm">You get</T><T v="titleMd" color={colors.success}>{money(o.earning)}</T></View>
      </Section>

      <Section title={o.delivery_method === 'pickup' ? 'Pickup from your shop' : 'Deliver to'} icon="location_on">
        <T v="bodyLg">{o.customer_name}</T>
        {o.delivery_method !== 'pickup' ? <T v="bodyMd" selectable>{[o.address, o.city, o.postcode, o.country].filter(Boolean).join(', ')}</T> : null}
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          {o.phone ? <Button small kind="outline" icon="call" title={o.phone} onPress={() => Linking.openURL(`tel:${o.phone}`)} /> : null}
          {o.email ? <Button small kind="outline" icon="mail" title="Email" onPress={() => Linking.openURL(`mailto:${o.email}`)} /> : null}
        </View>
        {o.notes ? <T v="bodyMd" color={colors.onSurfaceVariant}>Note: {o.notes}</T> : null}
      </Section>

      {o.events.length ? (
        <Section title="History" icon="history">
          {o.events.map((e, i) => (
            <View key={i} style={{ flexDirection: 'row', gap: 10 }}>
              <View style={st.dot} />
              <View style={{ flex: 1 }}>
                <T v="titleSm">{e.title}</T>
                {e.note ? <T v="bodySm" color={colors.onSurfaceVariant}>{e.note}</T> : null}
                <T v="bodySm" color={colors.outline}>{shortDate(e.at)}</T>
              </View>
            </View>
          ))}
        </Section>
      ) : null}
    </ScrollView>
  );
}

function Tracking({ o }: { o: SellerOrderDetail }) {
  const s = o.shipment!;
  return (
    <Section title="Courier tracking" icon="local_shipping">
      <T v="titleSm">{s.courier ?? 'Courier'}{s.awb ? ` · AWB ${s.awb}` : ''}</T>
      <T v="bodyMd" color={colors.primary}>{s.status_label}</T>
      {s.track_url ? <Button small kind="outline" icon="open_in_new" title="Track parcel" onPress={() => WebBrowser.openBrowserAsync(s.track_url!)} /> : null}
    </Section>
  );
}

/** Ship with Shiprocket: book the parcel, choose a courier, print the label, request pickup. */
function Shiprocket({ o, onUpdate }: { o: SellerOrderDetail; onUpdate: (r: { data: SellerOrderDetail; message: string }) => void }) {
  const s = o.shipment;
  const [pkg, setPkg] = useState({ weight: String(o.package.weight), length: String(o.package.length), breadth: String(o.package.breadth), height: String(o.package.height) });
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const booked = !!s && s.status !== 'cancelled';
  const needCourier = booked && !s!.awb;
  const couriers = useQuery({ queryKey: ['seller-couriers', o.number], queryFn: () => api.sellerCouriers(o.number), enabled: needCourier, retry: 0 });
  const act = useMutation({
    mutationFn: ({ action, d }: { action: 'book' | 'courier' | 'pickup' | 'refresh' | 'cancel'; d?: Record<string, unknown> }) => api.sellerShipment(o.number, action, d),
    onSuccess: (r) => {
      onUpdate(r);
      setMsg({ ok: !r.data.shipment?.error, text: r.message });
    },
    onError: (e) => setMsg({ ok: false, text: e instanceof Error ? e.message : 'Shiprocket did not answer. Try again.' }),
  });
  const label = useMutation({
    mutationFn: () => api.sellerLabel(o.number),
    onSuccess: (r) => WebBrowser.openBrowserAsync(r.url),
    onError: (e) => setMsg({ ok: false, text: e instanceof Error ? e.message : 'The label is not ready yet.' }),
  });
  const name = (c: Courier) => c.courier_name ?? c.name ?? 'Courier';
  const cid = (c: Courier) => c.courier_company_id ?? c.id;
  const price = (c: Courier) => c.rate ?? c.freight_charge;
  return (
    <Section title="Ship with Shiprocket" icon="local_shipping" sub={!booked ? 'Book a courier pickup from your shop. The shopper gets live tracking.' : undefined}>
      {!booked ? (
        <>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={{ flex: 1 }}><Field label="Weight (kg)" value={pkg.weight} onChangeText={(v) => setPkg({ ...pkg, weight: v })} keyboardType="decimal-pad" /></View>
            <View style={{ flex: 1 }}><Field label="Length (cm)" value={pkg.length} onChangeText={(v) => setPkg({ ...pkg, length: v })} keyboardType="decimal-pad" /></View>
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={{ flex: 1 }}><Field label="Width (cm)" value={pkg.breadth} onChangeText={(v) => setPkg({ ...pkg, breadth: v })} keyboardType="decimal-pad" /></View>
            <View style={{ flex: 1 }}><Field label="Height (cm)" value={pkg.height} onChangeText={(v) => setPkg({ ...pkg, height: v })} keyboardType="decimal-pad" /></View>
          </View>
          <Button title="Book parcel" icon="inventory_2" loading={act.isPending} onPress={() => act.mutate({ action: 'book', d: pkg })} />
        </>
      ) : (
        <>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <T v="titleSm" style={{ flex: 1 }}>{s!.courier ? `${s!.courier}${s!.awb ? ` · AWB ${s!.awb}` : ''}` : 'Parcel booked'}</T>
            <StatusPill status="processing" label={s!.status_label} />
          </View>
          {s!.expected_delivery ? <T v="bodySm" color={colors.onSurfaceVariant}>Expected delivery {shortDate(s!.expected_delivery)}</T> : null}
          {s!.error ? <T v="bodySm" color={colors.error}>{s!.error}</T> : null}
          {needCourier ? (
            couriers.isPending ? <Loading style={{ padding: 12 }} /> : couriers.isError ? (
              <T v="bodySm" color={colors.error}>{couriers.error instanceof Error ? couriers.error.message : 'Could not load couriers.'}</T>
            ) : (
              <View style={{ gap: 6 }}>
                <T v="labelMd" color={colors.onSurfaceVariant}>Choose a courier</T>
                {(couriers.data?.data ?? []).slice(0, 8).map((c) => (
                  <Pressable key={String(cid(c))} style={st.courier} disabled={act.isPending} onPress={() => act.mutate({ action: 'courier', d: { courier_id: cid(c), rate: price(c) } })}>
                    <View style={{ flex: 1 }}>
                      <T v="titleSm">{name(c)}{c.recommended ? ' · Recommended' : ''}</T>
                      <T v="bodySm" color={colors.onSurfaceVariant}>{c.etd ? `Delivers by ${c.etd}` : c.estimated_delivery_days ? `${c.estimated_delivery_days} days` : ''}</T>
                    </View>
                    {price(c) != null ? <T v="titleSm" color={colors.primary}>{money(price(c)!)}</T> : null}
                  </Pressable>
                ))}
                <Button small kind="outline" title="Use the recommended courier" loading={act.isPending} onPress={() => act.mutate({ action: 'courier' })} />
              </View>
            )
          ) : (
            <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
              <Button small icon="print" title="Courier label" loading={label.isPending} onPress={() => label.mutate()} />
              <Button small kind="outline" icon="schedule" title="Request pickup" loading={act.isPending && act.variables?.action === 'pickup'} onPress={() => act.mutate({ action: 'pickup' })} />
              <Button small kind="outline" icon="refresh" title="Refresh tracking" loading={act.isPending && act.variables?.action === 'refresh'} onPress={() => act.mutate({ action: 'refresh' })} />
              {s!.track_url ? <Button small kind="ghost" icon="open_in_new" title="Track" onPress={() => WebBrowser.openBrowserAsync(s!.track_url!)} /> : null}
            </View>
          )}
          {s!.activities.slice(0, 4).map((a, i) => (
            <T key={i} v="bodySm" color={colors.onSurfaceVariant}>{[a.date, a.activity ?? a.status, a.location].filter(Boolean).join(' · ')}</T>
          ))}
          <Button small kind="ghost" icon="cancel" title="Cancel courier booking" onPress={() => Alert.alert('Cancel the courier booking?', 'You can book the parcel again afterwards.', [{ text: 'Keep', style: 'cancel' }, { text: 'Cancel booking', style: 'destructive', onPress: () => act.mutate({ action: 'cancel' }) }])} />
        </>
      )}
      {msg ? <T v="bodySm" color={msg.ok ? colors.success : colors.error}>{msg.text}</T> : null}
    </Section>
  );
}

const st = StyleSheet.create({
  head: { flexDirection: 'row', gap: 12, alignItems: 'center', backgroundColor: colors.surface, borderRadius: radius.lg, padding: space.lg, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.outlineVariant },
  item: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  thumb: { width: 56, height: 56, borderRadius: radius.sm, backgroundColor: colors.surfaceContainer },
  sum: { flexDirection: 'row', justifyContent: 'space-between' },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.gold, marginTop: 5 },
  courier: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: colors.outlineVariant, borderRadius: radius.md, padding: space.md },
});

