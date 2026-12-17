import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { CategoryBubble } from '@/components/CategoryRail';
import { ProductCard, useGridWidth } from '@/components/ProductCard';
import { Sheet } from '@/components/Sheet';
import { TopBar } from '@/components/TopBar';
import { Button, Chip, Empty, ErrorState, Icon, Loading, T } from '@/components/ui';
import { api, type ExploreParams } from '@/lib/api';
import { useMoney } from '@/lib/hooks';
import type { Facets } from '@/lib/types';
import { colors, fonts, radius, space } from '@/theme';

const SORTS = [
  ['relevance', 'Relevance'],
  ['popular', 'Popularity'],
  ['price_asc', 'Price: low to high'],
  ['price_desc', 'Price: high to low'],
  ['rating', 'Customer rating'],
  ['discount', 'Biggest discount'],
  ['newest', 'Newest first'],
] as const;

type Filters = Omit<ExploreParams, 'page' | 'per_page' | 'facets'>;

const list = (v: string | string[] | undefined) => (Array.isArray(v) ? v : v ? v.split(',') : []).filter(Boolean);
const flag = (v: string | string[] | undefined) => v === '1' || v === 'true';

export default function Explore() {
  const params = useLocalSearchParams<Record<string, string>>();
  const router = useRouter();
  const width = useGridWidth();
  const money = useMoney();

  const fromParams = (): Filters => ({
    q: params.q || undefined,
    category: params.category || undefined,
    sort: params.sort || 'relevance',
    min: params.min || undefined,
    max: params.max || undefined,
    size: list(params.size),
    color: list(params.color),
    maker: list(params.maker),
    discount: params.discount ? Number(params.discount) : undefined,
    rating: params.rating ? Number(params.rating) : undefined,
    deals: flag(params.deals),
    pickup: flag(params.pickup),
    verified: flag(params.verified),
    manufacturer: flag(params.manufacturer),
    bulk: flag(params.bulk),
    in_stock: flag(params.in_stock),
  });
  const [f, setF] = useState<Filters>(fromParams);
  // A new link into Explore (category tile, banner, search) replaces the filters.
  const paramKey = JSON.stringify(params);
  const [seenKey, setSeenKey] = useState(paramKey);
  if (seenKey !== paramKey) {
    setSeenKey(paramKey);
    setF(fromParams());
  }

  const [sortOpen, setSortOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);

  const cats = useQuery({ queryKey: ['categories'], queryFn: api.categories, staleTime: 10 * 60 * 1000 });
  const q = useInfiniteQuery({
    queryKey: ['products', f],
    queryFn: ({ pageParam }) => api.products({ ...f, page: pageParam, per_page: 20, facets: pageParam === 1 }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.meta.current_page < last.meta.last_page ? last.meta.current_page + 1 : undefined),
    placeholderData: keepPreviousData,
  });
  const first = q.data?.pages[0];
  const products = useMemo(() => q.data?.pages.flatMap((p) => p.data) ?? [], [q.data]);
  const facets = first?.facets ?? null;

  const set = (patch: Partial<Filters>) => setF((cur) => ({ ...cur, ...patch }));
  const activeCount = [f.min, f.max, f.discount, f.rating].filter(Boolean).length + (f.size?.length ?? 0) + (f.color?.length ?? 0) + (f.maker?.length ?? 0);
  const topCats = cats.data?.data ?? [];
  const current = first?.category;
  const subcats = current?.children ?? [];

  const header = (
    <View>
      {topCats.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={st.cats} contentContainerStyle={{ paddingHorizontal: space.page, gap: 2 }}>
          <CategoryBubble c={{ id: 0, name: 'All', slug: '', icon: 'apps', image: null, parent_id: null, is_apparel: false }} size={48} active={!f.category} onPress={() => set({ category: undefined })} />
          {topCats.map((c) => (
            <CategoryBubble key={c.id} c={c} size={48} active={f.category === c.slug || current?.parent_id === c.id} onPress={() => set({ category: c.slug })} />
          ))}
        </ScrollView>
      ) : null}
      {subcats.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: space.page, gap: space.sm, paddingVertical: space.sm }}>
          {subcats.map((c) => <Chip key={c.id} label={c.name} active={f.category === c.slug} onPress={() => set({ category: c.slug })} />)}
        </ScrollView>
      ) : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={st.bar} contentContainerStyle={{ paddingHorizontal: space.page, gap: space.sm, alignItems: 'center' }}>
        <Pressable style={st.tool} onPress={() => setSortOpen(true)}>
          <Icon name="swap_vert" size={16} />
          <T v="labelSm">{SORTS.find((s) => s[0] === f.sort)?.[1] ?? 'Sort'}</T>
        </Pressable>
        <Pressable style={[st.tool, activeCount ? st.toolOn : null]} onPress={() => setFilterOpen(true)}>
          <Icon name="tune" size={16} color={activeCount ? colors.primary : colors.onSurface} />
          <T v="labelSm" color={activeCount ? colors.primary : colors.onSurface}>Filter{activeCount ? ` (${activeCount})` : ''}</T>
        </Pressable>
        <Toggle label="Deals" on={!!f.deals} onPress={() => set({ deals: !f.deals })} />
        <Toggle label="4★ & above" on={f.rating === 4} onPress={() => set({ rating: f.rating === 4 ? undefined : 4 })} />
        <Toggle label="Verified makers" on={!!f.verified} onPress={() => set({ verified: !f.verified })} />
        <Toggle label="Manufacturers" on={!!f.manufacturer} onPress={() => set({ manufacturer: !f.manufacturer })} />
        <Toggle label="Bulk prices" on={!!f.bulk} onPress={() => set({ bulk: !f.bulk })} />
        <Toggle label="Local pickup" on={!!f.pickup} onPress={() => set({ pickup: !f.pickup })} />
        <Toggle label="In stock" on={!!f.in_stock} onPress={() => set({ in_stock: !f.in_stock })} />
      </ScrollView>
      {first ? (
        <View style={st.count}>
          <T v="titleSm">{current ? current.name : f.q ? `Results for "${f.q}"` : 'All products'}</T>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Pressable onPress={() => router.push({ pathname: '/manufacturers', params: current ? { category: current.slug } : {} })} hitSlop={6} style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
              <Icon name="factory" size={14} color={colors.primary} />
              <T v="labelSm" color={colors.primary}>Manufacturers</T>
            </Pressable>
            <T v="bodySm" color={colors.onSurfaceVariant}>{first.meta.total} items</T>
          </View>
        </View>
      ) : null}
    </View>
  );

  return (
    <View style={{ flex: 1 }}>
      <TopBar searchValue={f.q} />
      {q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : (
        <FlatList
          data={products}
          keyExtractor={(p) => String(p.id)}
          numColumns={2}
          ListHeaderComponent={header}
          columnWrapperStyle={{ gap: space.sm, paddingHorizontal: space.page }}
          contentContainerStyle={{ gap: space.sm, paddingBottom: 32 }}
          renderItem={({ item }) => <ProductCard p={item} width={width} />}
          onEndReachedThreshold={0.6}
          onEndReached={() => q.hasNextPage && !q.isFetchingNextPage && q.fetchNextPage()}
          refreshing={q.isRefetching && !q.isFetchingNextPage}
          onRefresh={() => q.refetch()}
          ListEmptyComponent={q.isPending ? <Loading /> : (
            <Empty icon="search_off" title="Nothing matches yet" body="Try removing a filter or searching for something else." action="Clear filters" onAction={() => { setF({ sort: 'relevance' }); router.setParams({}); }} />
          )}
          ListFooterComponent={q.isFetchingNextPage ? <ActivityIndicator style={{ margin: 16 }} color={colors.primary} /> : undefined}
        />
      )}

      <Sheet visible={sortOpen} onClose={() => setSortOpen(false)} title="Sort by">
        {SORTS.map(([key, label]) => (
          <Pressable key={key} style={st.radioRow} onPress={() => { set({ sort: key }); setSortOpen(false); }}>
            <T v="bodyLg">{label}</T>
            <Icon name={f.sort === key ? 'radio_button_checked' : 'radio_button_unchecked'} color={f.sort === key ? colors.primary : colors.outline} />
          </Pressable>
        ))}
      </Sheet>

      {filterOpen ? <FilterSheet visible onClose={() => setFilterOpen(false)} facets={facets} value={f} money={money} onApply={(v) => { setF(v); setFilterOpen(false); }} /> : null}
    </View>
  );
}

function Toggle({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[st.tool, on && st.toolOn]}>
      {on ? <Icon name="check" size={14} color={colors.primary} /> : null}
      <T v="labelSm" color={on ? colors.primary : colors.onSurface}>{label}</T>
    </Pressable>
  );
}

function FilterSheet({ visible, onClose, facets, value, onApply, money }: { visible: boolean; onClose: () => void; facets: Facets | null; value: Filters; onApply: (f: Filters) => void; money: (n: number) => string }) {
  const [d, setD] = useState<Filters>(value);
  const toggle = (key: 'size' | 'color' | 'maker', v: string) =>
    setD((cur) => {
      const arr = cur[key] ?? [];
      return { ...cur, [key]: arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v] };
    });
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Filters"
      footer={
        <>
          <Button kind="outline" title="Clear all" style={{ flex: 1 }} onPress={() => setD({ q: d.q, category: d.category, sort: d.sort })} />
          <Button title="Show results" style={{ flex: 2 }} onPress={() => onApply(d)} />
        </>
      }
    >
      <View style={{ gap: 8 }}>
        <T v="titleMd">Price</T>
        {facets ? <T v="bodySm" color={colors.onSurfaceVariant}>From {money(facets.price.min)} to {money(facets.price.max)}</T> : null}
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TextInput placeholder="Min" keyboardType="numeric" value={d.min ? String(d.min) : ''} onChangeText={(t) => setD({ ...d, min: t.replace(/[^0-9.]/g, '') || undefined })} style={st.input} placeholderTextColor={colors.outline} />
          <TextInput placeholder="Max" keyboardType="numeric" value={d.max ? String(d.max) : ''} onChangeText={(t) => setD({ ...d, max: t.replace(/[^0-9.]/g, '') || undefined })} style={st.input} placeholderTextColor={colors.outline} />
        </View>
      </View>
      {facets?.sizes.length ? (
        <View style={{ gap: 8 }}>
          <T v="titleMd">Size</T>
          <View style={st.wrap}>{facets.sizes.map((s) => <Chip key={s} label={s} active={d.size?.includes(s)} onPress={() => toggle('size', s)} />)}</View>
        </View>
      ) : null}
      {facets?.colors.length ? (
        <View style={{ gap: 8 }}>
          <T v="titleMd">Colour</T>
          <View style={st.wrap}>
            {facets.colors.map((c) => (
              <Pressable key={c.name} onPress={() => toggle('color', c.name)} style={[st.swatchRow, d.color?.includes(c.name) && st.toolOn]}>
                <View style={[st.swatch, { backgroundColor: c.hex || '#ccc' }]} />
                <T v="labelSm" color={d.color?.includes(c.name) ? colors.primary : colors.onSurface}>{c.name}</T>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}
      <View style={{ gap: 8 }}>
        <T v="titleMd">Discount</T>
        <View style={st.wrap}>{[10, 20, 30, 50].map((p) => <Chip key={p} label={`${p}% or more`} active={d.discount === p} onPress={() => setD({ ...d, discount: d.discount === p ? undefined : p })} />)}</View>
      </View>
      <View style={{ gap: 8 }}>
        <T v="titleMd">Customer rating</T>
        <View style={st.wrap}>{[4, 3].map((r) => <Chip key={r} icon="star" label={`${r} & above`} active={d.rating === r} onPress={() => setD({ ...d, rating: d.rating === r ? undefined : r })} />)}</View>
      </View>
      {facets?.makers.length ? (
        <View style={{ gap: 8 }}>
          <T v="titleMd">Makers</T>
          {facets.makers.slice(0, 20).map((m) => (
            <Pressable key={m.slug} style={st.radioRow} onPress={() => toggle('maker', m.slug)}>
              <T v="bodyMd">{m.name} <T v="bodySm" color={colors.onSurfaceVariant}>({m.count})</T></T>
              <Icon name={d.maker?.includes(m.slug) ? 'check_box' : 'check_box_outline_blank'} color={d.maker?.includes(m.slug) ? colors.primary : colors.outline} />
            </Pressable>
          ))}
        </View>
      ) : null}
    </Sheet>
  );
}

const st = StyleSheet.create({
  cats: { backgroundColor: colors.surface, paddingVertical: space.sm },
  bar: { backgroundColor: colors.surface, borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.outlineVariant, paddingVertical: space.sm },
  tool: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.md, borderWidth: 1, borderColor: colors.outlineVariant, backgroundColor: colors.surface },
  toolOn: { borderColor: colors.primary, backgroundColor: colors.surfaceLow },
  count: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: space.page, paddingVertical: space.sm },
  radioRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 6 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  input: { flex: 1, borderWidth: 1, borderColor: colors.outlineVariant, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 10, fontFamily: fonts.body, fontSize: 15, color: colors.onSurface },
  swatchRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.full, borderWidth: 1, borderColor: colors.outlineVariant },
  swatch: { width: 16, height: 16, borderRadius: 8, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.outline },
});
