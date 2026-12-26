import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, FlatList, StyleSheet, View } from 'react-native';
import { SellerGate, StatusPill } from '@/components/SellerBits';
import { BackBar } from '@/components/TopBar';
import { Button, Chip, Empty, ErrorState, Loading, T } from '@/components/ui';
import { api } from '@/lib/api';
import { money, shortDate } from '@/lib/format';
import type { PriceAlert } from '@/lib/types';
import { colors, radius, space } from '@/theme';

export default function SellerPriceAlerts() {
  return (
    <SellerGate>
      <Alerts />
    </SellerGate>
  );
}

/** Competitor price alerts: another shop changed the price of a product you also sell. */
function Alerts() {
  const [status, setStatus] = useState<'new' | 'all'>('new');
  const q = useInfiniteQuery({
    queryKey: ['seller-price-alerts', status],
    queryFn: ({ pageParam }) => api.sellerPriceAlerts(status, pageParam),
    initialPageParam: 1,
    getNextPageParam: (last) => last.next_page ?? undefined,
  });
  const rows = q.data?.pages.flatMap((p) => p.data) ?? [];
  return (
    <View style={{ flex: 1 }}>
      <BackBar title="Price alerts" />
      <View style={st.tabs}>
        <Chip label={`Open${q.data ? ` (${q.data.pages[0].open})` : ''}`} active={status === 'new'} onPress={() => setStatus('new')} />
        <Chip label="All" active={status === 'all'} onPress={() => setStatus('all')} />
      </View>
      {q.isPending ? <Loading /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : (
        <FlatList
          data={rows}
          keyExtractor={(a) => String(a.id)}
          contentContainerStyle={{ padding: space.page, gap: space.md, paddingBottom: 40, flexGrow: 1 }}
          refreshing={q.isRefetching}
          onRefresh={() => { q.refetch(); }}
          onEndReached={() => { if (q.hasNextPage && !q.isFetchingNextPage) q.fetchNextPage(); }}
          ListHeaderComponent={<T v="bodySm" color={colors.onSurfaceVariant}>When another shop changes the price of a product you also sell, you see it here with a suggested price. One tap changes your price; sizes and colours with the same price follow.</T>}
          ListEmptyComponent={<Empty icon="price_check" title={status === 'new' ? 'No open price alerts' : 'No price alerts yet'} body="Your prices are in line with other shops." />}
          renderItem={({ item }) => <AlertCard alert={item} />}
        />
      )}
    </View>
  );
}

function AlertCard({ alert: a }: { alert: PriceAlert }) {
  const qc = useQueryClient();
  const router = useRouter();
  const m = useMutation({
    mutationFn: (d: 'apply' | 'dismiss') => api.sellerPriceAlertAct(a.id, d),
    onSuccess: (r, d) => {
      qc.invalidateQueries({ queryKey: ['seller-price-alerts'] });
      qc.invalidateQueries({ queryKey: ['seller-dashboard'] });
      qc.invalidateQueries({ queryKey: ['seller-products'] });
      qc.invalidateQueries({ queryKey: ['seller-product'] });
      if (d === 'apply') Alert.alert(r.price_changed ? 'Price changed' : 'Price kept', r.price_changed ? `${a.product.name} now sells for ${money(r.data.product.price)}.` : 'Your price was already changed.');
    },
    onError: (e) => Alert.alert('Not saved', e instanceof Error ? e.message : 'Try again.'),
  });
  const open = a.status === 'new';
  const lower = a.action === 'lower';
  return (
    <View style={st.card}>
      <View style={st.head}>
        <Image source={a.product.image} style={st.thumb} />
        <View style={{ flex: 1, gap: 2 }}>
          <T v="titleSm" numberOfLines={2}>{a.product.name ?? 'Product'}</T>
          <T v="bodySm" color={colors.onSurfaceVariant}>Your price {money(a.own_price ?? a.product.price)} · {shortDate(a.created_at)}</T>
        </View>
        {!open ? <StatusPill status={a.status === 'applied' ? 'delivered' : 'draft'} label={a.status === 'applied' ? 'Price changed' : 'Kept my price'} /> : null}
      </View>
      <View style={st.change}>
        <T v="bodyMd">
          <T v="titleSm">{a.competitor.store ?? 'Another shop'}</T> changed its price{a.old_price != null ? ` from ${money(a.old_price)}` : ''} to <T v="titleSm">{money(a.new_price)}</T>.
        </T>
        {a.reason ? <T v="bodySm" color={colors.onSurfaceVariant}>{a.reason}</T> : null}
      </View>
      {open && a.suggested_price != null ? (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button small style={{ flex: 1 }} icon={lower ? 'trending_down' : 'trending_up'} title={`${lower ? 'Lower' : 'Raise'} to ${money(a.suggested_price)}`} loading={m.isPending && m.variables === 'apply'} onPress={() => m.mutate('apply')} />
          <Button small kind="outline" style={{ flex: 1 }} title="Keep my price" loading={m.isPending && m.variables === 'dismiss'} onPress={() => m.mutate('dismiss')} />
        </View>
      ) : null}
      <Button small kind="ghost" icon="edit" title="Open product" onPress={() => router.push({ pathname: '/seller/products/[id]', params: { id: String(a.product.id) } })} />
    </View>
  );
}

const st = StyleSheet.create({
  tabs: { flexDirection: 'row', gap: 8, paddingHorizontal: space.page, paddingTop: space.md },
  card: { backgroundColor: colors.surface, borderRadius: radius.md, padding: space.md, gap: space.sm, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.outlineVariant },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  thumb: { width: 52, height: 52, borderRadius: radius.sm, backgroundColor: colors.surfaceContainer },
  change: { backgroundColor: colors.surfaceLow, borderRadius: radius.sm, padding: space.sm, gap: 4 },
});
