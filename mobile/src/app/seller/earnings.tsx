import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Alert, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Section } from '@/components/FormBits';
import { SellerGate, StatusPill } from '@/components/SellerBits';
import { BackBar } from '@/components/TopBar';
import { Button, ErrorState, Icon, Loading, T } from '@/components/ui';
import { api } from '@/lib/api';
import { money, shortDate } from '@/lib/format';
import { colors, radius, space } from '@/theme';

export default function SellerEarnings() {
  return (
    <SellerGate>
      <Earnings />
    </SellerGate>
  );
}

function Earnings() {
  const router = useRouter();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['seller-earnings'], queryFn: api.sellerEarnings });
  const payout = useMutation({
    mutationFn: api.sellerPayout,
    onSuccess: (r) => {
      Alert.alert('Payout requested', r.message);
      qc.invalidateQueries({ queryKey: ['seller-earnings'] });
      qc.invalidateQueries({ queryKey: ['seller-dashboard'] });
    },
    onError: (e) => Alert.alert('Not requested', e instanceof Error ? e.message : 'Try again.'),
  });
  const d = q.data;
  return (
    <View style={{ flex: 1 }}>
      <BackBar title="Earnings & payouts" />
      {q.isPending ? <Loading /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : d ? (
        <ScrollView contentContainerStyle={{ padding: space.page, gap: space.md, paddingBottom: 40 }} refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => { q.refetch(); }} />}>
          <View style={st.hero}>
            <T v="bodyMd" color={colors.onHeaderMuted}>Ready to pay out</T>
            <T v="displayLg" color={colors.onHeader}>{money(d.balance)}</T>
            <T v="bodySm" color={colors.onHeaderMuted}>Earnings are paid {d.hold_days} days after an order is delivered.{d.next_payout_on ? ` Next amount is ready on ${shortDate(d.next_payout_on)}.` : ''}</T>
            <T v="bodySm" color={colors.onHeaderMuted}>
              {d.payout_mode === 'route'
                ? 'Online orders are paid to your bank automatically by Razorpay. Cash on delivery and bank transfer orders are paid by the marketplace.'
                : 'The marketplace pays you from its bank (NEFT, IMPS, UPI and more). You get a notification with the UTR when it is sent.'}
            </T>
            <Button title="Request payout" icon="payments" kind="primary" loading={payout.isPending} disabled={d.balance < 1} onPress={() => payout.mutate()} style={{ marginTop: 8 }} />
          </View>
          <View style={st.grid}>
            <Tile label="Waiting period" value={money(d.waiting)} />
            <Tile label="Orders in progress" value={money(d.pending)} />
            <Tile label="Paid to you" value={money(d.paid_total)} />
            {d.commission > 0
              ? <Tile label="Commission (older orders)" value={money(d.commission)} />
              : <Tile label="Commission" value="None" />}
          </View>
          <Pressable style={st.bank} onPress={() => router.push('/seller/bank')}>
            <Icon name="account_balance" color={d.bank.complete ? colors.success : colors.warning} />
            <View style={{ flex: 1 }}>
              <T v="titleSm">{d.bank.bank_name ? `${d.bank.bank_name}${d.bank.account_last4 ? ` ····${d.bank.account_last4}` : ''}` : 'Add your bank account'}</T>
              <T v="bodySm" color={d.bank.complete ? colors.onSurfaceVariant : colors.warning}>{d.bank.complete ? `${d.bank.account_holder ?? ''} · ${d.bank.ifsc ?? ''}` : 'Needed before you can be paid'}</T>
            </View>
            <Icon name="chevron_right" color={colors.outline} />
          </Pressable>
          <Section title="Payouts" icon="receipt_long">
            {d.payouts.length ? d.payouts.map((p) => (
              <Pressable key={p.id} style={st.line} onPress={() => router.push({ pathname: '/seller/payouts/[id]', params: { id: String(p.id) } })}>
                <View style={{ flex: 1 }}>
                  <T v="titleSm">{money(p.amount)}{p.items_count ? ` · ${p.items_count} ${p.items_count === 1 ? 'item' : 'items'}` : ''}</T>
                  <T v="bodySm" color={colors.onSurfaceVariant}>
                    {[`Requested ${shortDate(p.requested_at)}`, p.paid_at ? `paid ${shortDate(p.paid_at)}` : null, p.method_label ?? null, p.reference ? `UTR ${p.reference}` : null].filter(Boolean).join(' · ')}
                  </T>
                  {p.cancel_reason ? <T v="bodySm" color={colors.error}>Cancelled: {p.cancel_reason}. The amount is back in your balance.</T> : null}
                </View>
                <StatusPill status={p.status} />
                <Icon name="chevron_right" color={colors.outline} />
              </Pressable>
            )) : <T v="bodyMd" color={colors.onSurfaceVariant}>No payouts yet.</T>}
          </Section>
          <Section title="Recent sales" icon="shopping_bag">
            {d.items.length ? d.items.map((i, n) => (
              <View key={n} style={st.line}>
                <View style={{ flex: 1 }}>
                  <T v="bodyMd" numberOfLines={1}>{i.name}</T>
                  <T v="bodySm" color={colors.onSurfaceVariant}>#{i.order} · {i.quantity} × · {shortDate(i.at)}</T>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <T v="titleSm" color={colors.success}>{money(i.earning)}</T>
                  <StatusPill status={i.status} />
                </View>
              </View>
            )) : <T v="bodyMd" color={colors.onSurfaceVariant}>No sales yet.</T>}
          </Section>
        </ScrollView>
      ) : null}
    </View>
  );
}

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <View style={st.tile}>
      <T v="bodySm" color={colors.onSurfaceVariant}>{label}</T>
      <T v="titleLg">{value}</T>
    </View>
  );
}

const st = StyleSheet.create({
  hero: { backgroundColor: colors.header, borderRadius: radius.lg, padding: space.lg, gap: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: { flexBasis: '48%', flexGrow: 1, backgroundColor: colors.surface, borderRadius: radius.md, padding: space.md, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.outlineVariant },
  bank: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.surface, borderRadius: radius.md, padding: space.md, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.outlineVariant },
  line: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4 },
});
