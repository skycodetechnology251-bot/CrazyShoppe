import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { ManufacturerTag } from '@/components/Manufacturer';
import { BackBar, CartButton } from '@/components/TopBar';
import { Button, Chip, Empty, ErrorState, Icon, Loading, RatingPill, T } from '@/components/ui';
import { api } from '@/lib/api';
import { useStartChat } from '@/lib/chat';
import { colors, radius, space } from '@/theme';

/** Manufacturers selling on the site, by category, with a quick way to ask for a bulk quote. */
export default function Manufacturers() {
  const params = useLocalSearchParams<{ category?: string }>();
  const router = useRouter();
  const startChat = useStartChat();
  const [category, setCategory] = useState<string | undefined>(params.category || undefined);
  const cats = useQuery({ queryKey: ['categories'], queryFn: api.categories });
  const q = useInfiniteQuery({
    queryKey: ['manufacturers', category],
    queryFn: ({ pageParam }) => api.manufacturers({ category, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: (l) => (l.meta.current_page < l.meta.last_page ? l.meta.current_page + 1 : undefined),
  });
  const stores = q.data?.pages.flatMap((p) => p.data) ?? [];
  const catName = q.data?.pages[0]?.category?.name;
  const topCats = (cats.data?.data ?? []).filter((c) => !c.parent_id);

  return (
    <View style={{ flex: 1 }}>
      <BackBar title="Manufacturers" right={<CartButton />} />
      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ padding: space.page, gap: 8 }}>
          <Chip label="All" active={!category} onPress={() => setCategory(undefined)} />
          {topCats.map((c) => <Chip key={c.id} label={c.name} active={category === c.slug} onPress={() => setCategory(c.slug)} />)}
        </ScrollView>
      </View>
      {q.isPending ? <Loading /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : (
        <FlatList
          data={stores}
          keyExtractor={(s) => String(s.id)}
          contentContainerStyle={{ paddingHorizontal: space.page, paddingBottom: 32, gap: space.sm }}
          onEndReached={() => q.hasNextPage && !q.isFetchingNextPage && q.fetchNextPage()}
          ListHeaderComponent={<T v="bodySm" color={colors.onSurfaceVariant}>Buy straight from the factory{catName ? ` in ${catName}` : ''}. Many offer bulk prices; chat with them for a quote.</T>}
          ListFooterComponent={q.isFetchingNextPage ? <ActivityIndicator color={colors.primary} /> : undefined}
          ListEmptyComponent={<Empty icon="factory" title={`No manufacturers${catName ? ` in ${catName}` : ''} yet`} action={category ? 'See all' : undefined} onAction={() => setCategory(undefined)} />}
          renderItem={({ item: s }) => (
            <Pressable style={st.card} onPress={() => router.push({ pathname: '/store/[slug]', params: { slug: s.slug } })}>
              <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                <View style={st.logo}>{s.logo ? <Image source={s.logo} style={{ width: 52, height: 52 }} /> : <T v="titleSm" color={colors.primary}>{s.initials}</T>}</View>
                <View style={{ flex: 1, gap: 3 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <T v="titleSm" numberOfLines={1} style={{ flexShrink: 1 }}>{s.name}</T>
                    {s.is_verified ? <Icon name="verified" size={16} color={colors.primary} /> : null}
                  </View>
                  <ManufacturerTag small />
                  {s.tagline ? <T v="bodySm" color={colors.onSurfaceVariant} numberOfLines={2}>{s.tagline}</T> : null}
                </View>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <RatingPill rating={s.rating} small />
                <T v="bodySm" color={colors.onSurfaceVariant} style={{ flex: 1 }} numberOfLines={1}>
                  {[s.location, s.products_count != null ? `${s.products_count} product${s.products_count === 1 ? '' : 's'}${catName ? ` in ${catName}` : ''}` : null].filter(Boolean).join(' · ')}
                </T>
              </View>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Button small kind="outline" title="View products" style={{ flex: 1 }} onPress={() => router.push({ pathname: '/store/[slug]', params: { slug: s.slug } })} />
                <Button small icon="chat" title="Chat" style={{ flex: 1 }} onPress={() => startChat(s.slug, { draft: `Hi, I'd like a bulk quote${catName ? ` for ${catName}` : ''}. Quantity: ` })} />
              </View>
            </Pressable>
          )}
        />
      )}
    </View>
  );
}

const st = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.outlineVariant, padding: space.md, gap: 10 },
  logo: { width: 52, height: 52, borderRadius: 26, overflow: 'hidden', backgroundColor: colors.surfaceContainer, alignItems: 'center', justifyContent: 'center' },
});
