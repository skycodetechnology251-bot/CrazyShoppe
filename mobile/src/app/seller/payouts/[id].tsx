import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Section } from '@/components/FormBits';
import { SellerGate, StatusPill } from '@/components/SellerBits';
import { BackBar } from '@/components/TopBar';
import { ErrorState, Loading, T } from '@/components/ui';
import { api } from '@/lib/api';
import { money, shortDate } from '@/lib/format';
import { colors, radius, space } from '@/theme';

export default function SellerPayout() {
  return (
    <SellerGate>
      <Payout />
    </SellerGate>
  );
}

/** One payout: how and when it was paid, and the order items it pays for. */
function Payout() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const q = useQuery({ queryKey: ['seller-payout', id], queryFn: () => api.sellerPayoutDetail(id) });
  const p = q.data;
  const commission = p ? p.items.reduce((sum, i) => sum + i.commission, 0) : 0;
  return (
    <View style={{ flex: 1 }}>
      <BackBar title="Payout" />
      {q.isPending ? <Loading /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : p ? (
        <ScrollView contentContainerStyle={{ padding: space.page, gap: space.md, paddingBottom: 40 }} refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => { q.refetch(); }} />}>
          <View style={st.hero}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <T v="bodyMd" color={colors.onHeaderMuted}>Payout #{p.id}</T>
              <StatusPill status={p.status} />
            </View>
            <T v="displayLg" color={colors.onHeader}>{money(p.amount)}</T>
            <T v="bodySm" color={colors.onHeaderMuted}>
              {p.status === 'paid' ? `Paid ${shortDate(p.paid_at)}` : p.status === 'cancelled' ? 'Cancelled' : 'Waiting to be paid'} · requested {shortDate(p.requested_at)}
            </T>
          </View>
          {p.cancel_reason ? (
            <Section title="Why it was cancelled" icon="error">
              <T v="bodyMd" color={colors.error}>{p.cancel_reason}</T>
              <T v="bodySm" color={colors.onSurfaceVariant}>The amount went back to your balance and will be paid again.</T>
            </Section>
          ) : null}
          <Section title="Payment" icon="account_balance">
            <Row label="Method" value={p.method_label ?? p.method ?? '—'} />
            <Row label="UTR / reference" value={p.reference ?? '—'} />
            <Row label="Paid to" value={p.pay_to ?? '—'} />
            {p.note ? <Row label="Note" value={p.note} /> : null}
          </Section>
          <Section title={`Orders in this payout (${p.items.length})`} icon="receipt_long">
            {p.items.length ? p.items.map((i, n) => (
              <Pressable key={n} style={st.line} disabled={!i.order} onPress={() => i.order && router.push({ pathname: '/seller/orders/[number]', params: { number: i.order } })}>
                <View style={{ flex: 1 }}>
                  <T v="bodyMd" numberOfLines={1}>{i.name}</T>
                  <T v="bodySm" color={colors.onSurfaceVariant}>{i.order ? `#${i.order} · ` : ''}{i.quantity} × · delivered {shortDate(i.delivered_at)}</T>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <T v="titleSm" color={colors.success}>{money(i.earning)}</T>
                  {i.commission > 0 ? <T v="bodySm" color={colors.onSurfaceVariant}>of {money(i.total)}</T> : null}
                </View>
              </Pressable>
            )) : <T v="bodyMd" color={colors.onSurfaceVariant}>No order items are linked to this payout.</T>}
            {commission > 0 ? <T v="bodySm" color={colors.onSurfaceVariant}>{money(commission)} commission was taken on orders placed before commission was removed.</T> : null}
          </Section>
        </ScrollView>
      ) : null}
    </View>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={st.row}>
      <T v="bodyMd" color={colors.onSurfaceVariant}>{label}</T>
      <T v="titleSm" style={{ flexShrink: 1, textAlign: 'right' }} selectable>{value}</T>
    </View>
  );
}

const st = StyleSheet.create({
  hero: { backgroundColor: colors.header, borderRadius: radius.lg, padding: space.lg, gap: 4 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 2 },
});
