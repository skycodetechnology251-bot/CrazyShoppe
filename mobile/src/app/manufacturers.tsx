import { useInfiniteQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, View } from 'react-native';
import { BackBar, CartButton } from '@/components/TopBar';
import { Empty, ErrorState, Icon, Loading, RatingPill, T } from '@/components/ui';
import { api } from '@/lib/api';
import { colors, radius, space } from '@/theme';

/** Manufacturers (wholesale sellers), optionally only those selling in a category. */
export default function Manufacturers() {
  const { category } = useLocalSearchParams<{ category?: string }>();
  const router = useRouter();
  const q = useInfiniteQuery({
    queryKey: ['manufacturers', category],
    queryFn: ({ pageParam }) => api.manufacturers({ category, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: (l) => (l.meta.current_page < l.meta.last_page ? l.meta.current_page + 1 : undefined),
  });
  const cat = q.data?.pages[0]?.category;
  const rows = q.data?.pages.flatMap((p) => p.data) ?? [];
  return (
    <View style={{ flex: 1 }}>
      <BackBar title={cat ? `${cat.name} manufacturers` : 'Manufacturers'} right={<CartButton />} />
      {q.isPending ? <Loading /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : (
        <FlatList
          data={rows}
          keyExtractor={(s) => String(s.id)}
          contentContainerStyle={{ padding: space.page, gap: space.sm }}
          onEndReached={() => q.hasNextPage && !q.isFetchingNextPage && q.fetchNextPage()}
          ListHeaderComponent={<T v="bodyMd" color={colors.onSurfaceVariant}>Buy in bulk straight from the makers. Minimum orders and bulk prices are shown on each product.</T>}
          ListFooterComponent={q.isFetchingNextPage ? <ActivityIndicator color={colors.primary} /> : undefined}
          ListEmptyComponent={<Empty icon="factory" title="No manufacturers yet" />}
          renderItem={({ item: s }) => (
            <Pressable style={st.row} onPress={() => router.push({ pathname: '/store/[slug]', params: { slug: s.slug } })}>
              <View style={st.logo}>{s.logo ? <Image source={s.logo} style={{ width: 56, height: 56 }} /> : <T v="titleMd" color={colors.primary}>{s.initials}</T>}</View>
              <View style={{ flex: 1, gap: 3 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <T v="titleSm" numberOfLines={1} style={{ flexShrink: 1 }}>{s.name}</T>
                  {s.is_verified ? <Icon name="verified" size={16} color={colors.primary} /> : null}
                </View>
                {s.tagline ? <T v="bodySm" color={colors.onSurfaceVariant} numberOfLines={1}>{s.tagline}</T> : null}
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <RatingPill rating={s.rating} small />
                  <T v="bodySm" color={colors.onSurfaceVariant}>{s.products_count ?? 0} products{s.location ? ` · ${s.location}` : ''}</T>
                </View>
              </View>
              <Icon name="chevron_right" color={colors.outline} />
            </Pressable>
          )}
        />
      )}
    </View>
  );
}

const st = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: space.md, backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.outlineVariant },
  logo: { width: 56, height: 56, borderRadius: 28, overflow: 'hidden', backgroundColor: colors.surfaceContainer, alignItems: 'center', justifyContent: 'center' },
});
