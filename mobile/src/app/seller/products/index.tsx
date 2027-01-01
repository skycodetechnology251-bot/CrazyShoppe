import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, FlatList, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SellerGate, StatusPill } from '@/components/SellerBits';
import { BackBar, HeaderIcon } from '@/components/TopBar';
import { Button, Chip, Empty, ErrorState, Icon, Loading, T } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { money } from '@/lib/format';
import type { SellerProductRow } from '@/lib/types';
import { colors, fonts, radius, space } from '@/theme';

const FILTERS: { key: string; label: string; status?: string; stock?: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'active', label: 'Live', status: 'active' },
  { key: 'pending', label: 'In review', status: 'pending' },
  { key: 'draft', label: 'Drafts', status: 'draft' },
  { key: 'low', label: 'Low stock', stock: 'low' },
  { key: 'out', label: 'Sold out', stock: 'out' },
];

export default function SellerProducts() {
  return (
    <SellerGate>
      <Products />
    </SellerGate>
  );
}

function Products() {
  const router = useRouter();
  const [filter, setFilter] = useState('all');
  const [q, setQ] = useState('');
  const [search, setSearch] = useState('');
  const f = FILTERS.find((x) => x.key === filter)!;
  const list = useInfiniteQuery({
    queryKey: ['seller-products', filter, search],
    queryFn: ({ pageParam }) => api.sellerProducts({ status: f.status, stock: f.stock, q: search || undefined, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.meta.current_page < last.meta.last_page ? last.meta.current_page + 1 : undefined),
  });
  const rows = list.data?.pages.flatMap((p) => p.data) ?? [];
  const stats = list.data?.pages[0]?.stats;
  const add = () => router.push({ pathname: '/seller/products/[id]', params: { id: 'new' } });

  return (
    <View style={{ flex: 1 }}>
      <BackBar title="Products & stock" right={<><HeaderIcon icon="qr_code_scanner" label="Scan a product" onPress={() => router.push({ pathname: '/scan', params: { seller: '1' } })} /><HeaderIcon icon="add" label="Add product" onPress={add} /></>} />
      <View style={{ padding: space.page, paddingBottom: 0, gap: space.sm }}>
        <View style={st.search}>
          <Icon name="search" size={20} color={colors.onSurfaceVariant} />
          <TextInput value={q} onChangeText={setQ} onSubmitEditing={() => setSearch(q.trim())} placeholder="Search name, SKU or barcode" placeholderTextColor={colors.outline} returnKeyType="search" style={st.searchInput} />
          {q ? <Pressable onPress={() => { setQ(''); setSearch(''); }} hitSlop={8}><Icon name="close" size={18} color={colors.outline} /></Pressable> : null}
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {FILTERS.map((x) => <Chip key={x.key} label={x.label} active={filter === x.key} onPress={() => setFilter(x.key)} />)}
        </ScrollView>
        {stats ? <T v="bodySm" color={colors.onSurfaceVariant}>{stats.listings} products · {stats.units_sold} units sold · {stats.low_stock} low · {stats.sold_out} sold out</T> : null}
      </View>
      {list.isPending ? <Loading /> : list.isError ? <ErrorState error={list.error} onRetry={() => list.refetch()} /> : (
        <FlatList
          data={rows}
          keyExtractor={(p) => String(p.id)}
          contentContainerStyle={{ padding: space.page, gap: space.sm, paddingBottom: 90 }}
          refreshing={list.isRefetching && !list.isFetchingNextPage}
          onRefresh={() => list.refetch()}
          onEndReached={() => list.hasNextPage && !list.isFetchingNextPage && list.fetchNextPage()}
          ListEmptyComponent={<Empty icon="inventory_2" title={filter === 'all' && !search ? 'No products yet' : 'Nothing here'} body={filter === 'all' && !search ? 'Add your first product with photos, price and stock.' : undefined} action={filter === 'all' && !search ? 'Add product' : undefined} onAction={add} />}
          ListFooterComponent={list.isFetchingNextPage ? <Loading style={{ padding: 16 }} /> : undefined}
          renderItem={({ item }) => <ProductRow p={item} />}
        />
      )}
      <View style={st.fab}><Button title="Add product" icon="add" onPress={add} /></View>
    </View>
  );
}

function ProductRow({ p }: { p: SellerProductRow }) {
  const router = useRouter();
  const qc = useQueryClient();
  const [stock, setStock] = useState(String(p.stock));
  const save = useMutation({
    mutationFn: (n: number) => api.sellerStock(p.id, { stock: n }),
    onSuccess: (r) => {
      setStock(String(r.data.stock));
      qc.invalidateQueries({ queryKey: ['seller-products'] });
      qc.invalidateQueries({ queryKey: ['seller-dashboard'] });
    },
    onError: (e) => {
      setStock(String(p.stock));
      if (e instanceof ApiError && e.field('variants')) {
        Alert.alert('Sizes and colours', 'This product has sizes or colours. Open it to set the stock for each one.', [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Open', onPress: () => router.push({ pathname: '/seller/products/[id]', params: { id: String(p.id) } }) },
        ]);
      } else Alert.alert('Stock not saved', e instanceof Error ? e.message : 'Try again.');
    },
  });
  const n = Number(stock);
  const commit = (v: number) => {
    const next = Math.max(0, Math.round(v));
    setStock(String(next));
    if (next !== p.stock) save.mutate(next);
  };
  return (
    <Pressable style={st.row} onPress={() => router.push({ pathname: '/seller/products/[id]', params: { id: String(p.id) } })}>
      <Image source={p.image} style={st.thumb} contentFit="cover" />
      <View style={{ flex: 1, gap: 3 }}>
        <T v="titleSm" numberOfLines={2}>{p.name}</T>
        {p.category ? <T v="bodySm" color={colors.onSurfaceVariant} numberOfLines={1}>{p.category}</T> : null}
        <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
          <T v="titleSm" color={colors.primary}>{money(p.price)}</T>
          <StatusPill status={p.status} label={p.status === 'active' ? 'Live' : p.status === 'pending' ? 'In review' : undefined} />
          {p.units_sold ? <T v="bodySm" color={colors.onSurfaceVariant}>{p.units_sold} sold</T> : null}
        </View>
        <View style={st.stepper}>
          <T v="bodySm" color={p.stock <= 0 ? colors.error : p.low_stock ? colors.warning : colors.onSurfaceVariant}>Stock</T>
          <Pressable style={st.stepBtn} onPress={() => commit(n - 1)} disabled={save.isPending || n <= 0} accessibilityLabel="One less"><Icon name="remove" size={18} color={colors.primary} /></Pressable>
          <TextInput value={stock} onChangeText={(v) => setStock(v.replace(/\D+/g, ''))} onEndEditing={() => commit(Number(stock || 0))} keyboardType="number-pad" style={st.stockInput} selectTextOnFocus />
          <Pressable style={st.stepBtn} onPress={() => commit(n + 1)} disabled={save.isPending} accessibilityLabel="One more"><Icon name="add" size={18} color={colors.primary} /></Pressable>
          {save.isPending ? <T v="bodySm" color={colors.outline}>Saving…</T> : null}
        </View>
      </View>
    </Pressable>
  );
}

const st = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.outlineVariant, paddingHorizontal: 12 },
  searchInput: { flex: 1, paddingVertical: 10, fontFamily: fonts.body, fontSize: 15, color: colors.onSurface },
  row: { flexDirection: 'row', gap: 12, backgroundColor: colors.surface, borderRadius: radius.md, padding: space.md, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.outlineVariant },
  thumb: { width: 72, height: 72, borderRadius: radius.sm, backgroundColor: colors.surfaceContainer },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  stepBtn: { width: 30, height: 30, borderRadius: 15, borderWidth: 1, borderColor: colors.outlineVariant, alignItems: 'center', justifyContent: 'center' },
  stockInput: { minWidth: 52, textAlign: 'center', borderWidth: 1, borderColor: colors.outlineVariant, borderRadius: radius.sm, paddingVertical: 4, fontFamily: fonts.semibold, fontSize: 14, color: colors.onSurface },
  fab: { position: 'absolute', left: space.page, right: space.page, bottom: space.lg },
});
