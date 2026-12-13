import { useInfiniteQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { Link, useRouter } from 'expo-router';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { BackBar } from '@/components/TopBar';
import { Empty, ErrorState, Icon, Loading, T } from '@/components/ui';
import { api } from '@/lib/api';
import { shortDate, titleCase } from '@/lib/format';
import { useMoney } from '@/lib/hooks';
import { STATUS_COLOR } from '@/lib/status';
import { useAuth } from '@/store/auth';
import { colors, radius, space } from '@/theme';

export default function Orders() {
  const router = useRouter();
  const money = useMoney();
  const user = useAuth((s) => s.user);
  const q = useInfiniteQuery({
    queryKey: ['orders'],
    queryFn: ({ pageParam }) => api.orders(pageParam),
    initialPageParam: 1,
    getNextPageParam: (l) => (l.meta.current_page < l.meta.last_page ? l.meta.current_page + 1 : undefined),
    enabled: !!user,
  });
  const orders = q.data?.pages.flatMap((p) => p.data) ?? [];
  if (!user) return <View style={{ flex: 1 }}><BackBar title="My Orders" /><Empty icon="lock" title="Sign in to see your orders" action="Sign in" onAction={() => router.push({ pathname: '/login', params: { next: '/orders' } })} /></View>;
  return (
    <View style={{ flex: 1 }}>
      <BackBar title="My Orders" />
      {q.isPending ? <Loading /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : (
        <FlatList
          data={orders}
          keyExtractor={(o) => o.number}
          contentContainerStyle={{ padding: space.page, gap: space.sm }}
          onEndReached={() => q.hasNextPage && q.fetchNextPage()}
          refreshing={q.isRefetching}
          onRefresh={() => q.refetch()}
          ListEmptyComponent={<Empty icon="receipt_long" title="No orders yet" body="When you buy something, it shows up here." action="Start shopping" onAction={() => router.navigate('/')} />}
          renderItem={({ item: o }) => (
            <Link href={{ pathname: '/orders/[number]', params: { number: o.number } }} asChild>
              <Pressable style={st.row}>
                {o.first_image ? <Image source={o.first_image} style={st.thumb} contentFit="cover" /> : <View style={st.thumb} />}
                <View style={{ flex: 1, gap: 3 }}>
                  <T v="titleSm" numberOfLines={1}>{o.first_name}{o.items_count > 1 ? ` + ${o.items_count - 1} more` : ''}</T>
                  <T v="bodySm" color={colors.onSurfaceVariant}>#{o.number} · {shortDate(o.placed_at)} · {money(o.total)}</T>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <View style={[st.dot, { backgroundColor: STATUS_COLOR[o.status] ?? colors.outline }]} />
                    <T v="labelMd" color={STATUS_COLOR[o.status] ?? colors.onSurface}>{titleCase(o.status)}</T>
                    {o.awaiting_payment ? <T v="labelMd" color={colors.tertiary}>· Payment pending</T> : null}
                  </View>
                </View>
                <Icon name="chevron_right" color={colors.outline} />
              </Pressable>
            </Link>
          )}
        />
      )}
    </View>
  );
}

const st = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.surface, borderRadius: radius.md, padding: space.md, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.outlineVariant },
  thumb: { width: 60, height: 60, borderRadius: radius.sm, backgroundColor: colors.surfaceLow },
  dot: { width: 8, height: 8, borderRadius: 4 },
});
