import { useInfiniteQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SellerGate, StatusPill } from '@/components/SellerBits';
import { BackBar } from '@/components/TopBar';
import { Chip, Empty, ErrorState, Icon, Loading, T } from '@/components/ui';
import { api } from '@/lib/api';
import { money, shortDate } from '@/lib/format';
import { colors, fonts, radius, space } from '@/theme';

const TABS = [
  { key: '', label: 'All' },
  { key: 'pending', label: 'New' },
  { key: 'processing', label: 'Packing' },
  { key: 'shipped', label: 'Shipped' },
  { key: 'delivered', label: 'Delivered' },
  { key: 'cancelled', label: 'Cancelled' },
];

export default function SellerOrders() {
  return (
    <SellerGate>
      <Orders />
    </SellerGate>
  );
}

function Orders() {
  const router = useRouter();
  const params = useLocalSearchParams<{ status?: string }>();
  const [status, setStatus] = useState(params.status ?? '');
  const [q, setQ] = useState('');
  const [search, setSearch] = useState('');
  const list = useInfiniteQuery({
    queryKey: ['seller-orders', status, search],
    queryFn: ({ pageParam }) => api.sellerOrders({ status: status || undefined, q: search || undefined, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.meta.current_page < last.meta.last_page ? last.meta.current_page + 1 : undefined),
  });
  const rows = list.data?.pages.flatMap((p) => p.data) ?? [];
  const counts = list.data?.pages[0]?.counts ?? {};
  return (
    <View style={{ flex: 1 }}>
      <BackBar title="Orders" />
      <View style={{ padding: space.page, paddingBottom: 0, gap: space.sm }}>
        <View style={st.search}>
          <Icon name="search" size={20} color={colors.onSurfaceVariant} />
          <TextInput value={q} onChangeText={setQ} onSubmitEditing={() => setSearch(q.trim())} placeholder="Order number or customer" placeholderTextColor={colors.outline} returnKeyType="search" style={st.searchInput} />
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {TABS.map((t) => <Chip key={t.key} label={t.key && counts[t.key] ? `${t.label} (${counts[t.key]})` : t.label} active={status === t.key} onPress={() => setStatus(t.key)} />)}
        </ScrollView>
      </View>
      {list.isPending ? <Loading /> : list.isError ? <ErrorState error={list.error} onRetry={() => list.refetch()} /> : (
        <FlatList
          data={rows}
          keyExtractor={(o) => o.number}
          contentContainerStyle={{ padding: space.page, gap: space.sm }}
          refreshing={list.isRefetching && !list.isFetchingNextPage}
          onRefresh={() => list.refetch()}
          onEndReached={() => list.hasNextPage && !list.isFetchingNextPage && list.fetchNextPage()}
          ListEmptyComponent={<Empty icon="local_shipping" title="No orders here" body={status === 'pending' ? 'New orders show up here. We also send you a notification.' : undefined} />}
          ListFooterComponent={list.isFetchingNextPage ? <Loading style={{ padding: 16 }} /> : undefined}
          renderItem={({ item: o }) => (
            <Pressable style={st.row} onPress={() => router.push({ pathname: '/seller/orders/[number]', params: { number: o.number } })}>
              <Image source={o.first_image} style={st.thumb} />
              <View style={{ flex: 1, gap: 2 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                  <T v="titleSm">#{o.number}</T>
                  <StatusPill status={o.status} />
                </View>
                <T v="bodyMd" numberOfLines={1}>{o.customer_name} · {o.items_count} {o.items_count === 1 ? 'item' : 'items'}</T>
                <T v="bodySm" color={colors.onSurfaceVariant} numberOfLines={1}>{o.first_name}</T>
                <T v="bodySm" color={colors.onSurfaceVariant}>{shortDate(o.placed_at)} · {money(o.total)} · you get {money(o.earning)}{o.payment_method === 'cod' ? ' · Cash on delivery' : ''}</T>
              </View>
            </Pressable>
          )}
        />
      )}
    </View>
  );
}

const st = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.outlineVariant, paddingHorizontal: 12 },
  searchInput: { flex: 1, paddingVertical: 10, fontFamily: fonts.body, fontSize: 15, color: colors.onSurface },
  row: { flexDirection: 'row', gap: 12, backgroundColor: colors.surface, borderRadius: radius.md, padding: space.md, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.outlineVariant },
  thumb: { width: 60, height: 60, borderRadius: radius.sm, backgroundColor: colors.surfaceContainer },
});
