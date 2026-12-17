import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, FlatList, ScrollView, StyleSheet, View } from 'react-native';
import { ManufacturerTag } from '@/components/Manufacturer';
import { ProductCard, useGridWidth } from '@/components/ProductCard';
import { BackBar, CartButton } from '@/components/TopBar';
import { Button, Chip, Empty, ErrorState, Icon, Loading, RatingPill, T } from '@/components/ui';
import { api } from '@/lib/api';
import { useStartChat } from '@/lib/chat';
import { useAuth } from '@/store/auth';
import { colors, space } from '@/theme';

export default function StoreScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const router = useRouter();
  const width = useGridWidth();
  const user = useAuth((s) => s.user);
  const qc = useQueryClient();
  const startChat = useStartChat();
  const [sort, setSort] = useState('popular');
  const [category, setCategory] = useState<string | undefined>();
  const q = useInfiniteQuery({
    queryKey: ['store', slug, sort, category],
    queryFn: ({ pageParam }) => api.store(slug, { sort, category, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: (l) => (l.meta.current_page < l.meta.last_page ? l.meta.current_page + 1 : undefined),
  });
  const follow = useMutation({ mutationFn: () => api.follow(slug), onSuccess: () => qc.invalidateQueries({ queryKey: ['store', slug] }) });
  const s = q.data?.pages[0]?.data;
  const products = q.data?.pages.flatMap((p) => p.products) ?? [];

  return (
    <View style={{ flex: 1 }}>
      <BackBar title={s?.name} right={<CartButton />} />
      {q.isPending ? <Loading /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : (
        <FlatList
          data={products}
          numColumns={2}
          keyExtractor={(p) => String(p.id)}
          columnWrapperStyle={{ gap: space.sm, paddingHorizontal: space.page }}
          contentContainerStyle={{ gap: space.sm, paddingBottom: 32 }}
          onEndReached={() => q.hasNextPage && !q.isFetchingNextPage && q.fetchNextPage()}
          ListFooterComponent={q.isFetchingNextPage ? <ActivityIndicator color={colors.primary} /> : undefined}
          ListHeaderComponent={s ? (
            <View>
              <View style={{ height: 130, backgroundColor: colors.primaryContainer }}>{s.banner ? <Image source={s.banner} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}</View>
              <View style={st.head}>
                <View style={st.logo}>{s.logo ? <Image source={s.logo} style={{ width: 72, height: 72 }} /> : <T v="headlineMd" color={colors.primary}>{s.initials}</T>}</View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <T v="headlineLg">{s.name}</T>
                  {s.is_verified ? <Icon name="verified" color={colors.primary} /> : null}
                </View>
                {s.is_manufacturer ? <ManufacturerTag /> : null}
                {s.tagline ? <T v="bodyMd" color={colors.onSurfaceVariant} style={{ textAlign: 'center' }}>{s.tagline}</T> : null}
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <RatingPill rating={s.rating} />
                  <T v="bodySm" color={colors.onSurfaceVariant}>{s.followers} followers{s.location ? ` · ${s.location}` : ''}</T>
                </View>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Button
                    small
                    kind={s.following ? 'outline' : 'primary'}
                    icon={s.following ? 'check' : 'add'}
                    title={s.following ? 'Following' : 'Follow'}
                    loading={follow.isPending}
                    onPress={() => (user ? follow.mutate() : router.push('/login'))}
                  />
                  <Button
                    small
                    kind="outline"
                    icon="chat"
                    title={s.is_manufacturer ? 'Chat for bulk quote' : 'Chat'}
                    onPress={() => startChat(s.slug, s.is_manufacturer ? { draft: "Hi, I'd like a bulk quote. Product(s) and quantity: " } : {})}
                  />
                </View>
                {s.description ? <T v="bodyMd" color={colors.onSurfaceVariant}>{s.description}</T> : null}
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ padding: space.page, gap: 8 }}>
                {[['popular', 'Popular'], ['rating', 'Top rated'], ['price_asc', 'Price ↑'], ['price_desc', 'Price ↓']].map(([k, l]) => <Chip key={k} label={l} active={sort === k} onPress={() => setSort(k)} />)}
                {s.categories.map((c) => <Chip key={c.id} label={c.name} active={category === c.slug} onPress={() => setCategory(category === c.slug ? undefined : c.slug)} />)}
              </ScrollView>
            </View>
          ) : undefined}
          ListEmptyComponent={<Empty title="No products yet" icon="storefront" />}
          renderItem={({ item }) => <ProductCard p={item} width={width} />}
        />
      )}
    </View>
  );
}

const st = StyleSheet.create({
  head: { backgroundColor: colors.surface, alignItems: 'center', paddingHorizontal: space.lg, paddingBottom: space.lg, gap: 8 },
  logo: { marginTop: -36, width: 72, height: 72, borderRadius: 36, borderWidth: 3, borderColor: colors.surface, backgroundColor: colors.surfaceContainer, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
});
