import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { SellerGate } from '@/components/SellerBits';
import { BackBar } from '@/components/TopBar';
import { Empty, ErrorState, Loading, T } from '@/components/ui';
import { api } from '@/lib/api';
import { shortDate } from '@/lib/format';
import { colors, radius, space } from '@/theme';

/** Shoppers' questions to the shop (the same chats as Vendor → Inbox on the website). */
export default function SellerInbox() {
  const router = useRouter();
  const q = useQuery({ queryKey: ['seller-inbox'], queryFn: api.sellerInbox, refetchInterval: 30_000 });
  return (
    <SellerGate>
      <View style={{ flex: 1 }}>
        <BackBar title="Chats with shoppers" />
        {q.isPending ? <Loading /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : (
          <FlatList
            data={q.data.data}
            keyExtractor={(c) => String(c.id)}
            contentContainerStyle={{ padding: space.page, gap: space.sm }}
            refreshing={q.isRefetching}
            onRefresh={() => q.refetch()}
            ListEmptyComponent={<Empty icon="forum" title="No chats yet" body="When shoppers tap Message on your shop or products, their questions appear here." />}
            renderItem={({ item: c }) => (
              <Pressable style={[st.row, c.unread > 0 && st.unread]} onPress={() => router.push({ pathname: '/seller/inbox/[id]', params: { id: String(c.id) } })}>
                <View style={st.avatar}>{c.customer?.avatar ? <Image source={c.customer.avatar} style={{ width: 46, height: 46 }} /> : <T v="titleMd" color={colors.primary}>{c.customer?.initials ?? '?'}</T>}</View>
                <View style={{ flex: 1, gap: 2 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                    <T v="titleSm" numberOfLines={1} style={{ flex: 1 }}>{c.customer?.name ?? 'Shopper'}</T>
                    <T v="bodySm" color={colors.outline}>{shortDate(c.last_message_at)}</T>
                  </View>
                  {c.product ? <T v="bodySm" color={colors.secondary} numberOfLines={1}>{c.product.name}</T> : null}
                  <T v="bodySm" color={c.unread ? colors.onSurface : colors.onSurfaceVariant} numberOfLines={1}>
                    {c.last_message ? `${c.last_message.mine ? 'You: ' : ''}${c.last_message.type === 'payment_link' ? 'Payment link' : c.last_message.body}` : 'New chat'}
                  </T>
                </View>
                {c.unread ? <View style={st.badge}><T v="labelSm" color={colors.onGold}>{c.unread}</T></View> : null}
              </Pressable>
            )}
          />
        )}
      </View>
    </SellerGate>
  );
}

const st = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.surface, borderRadius: radius.md, padding: space.md, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.outlineVariant },
  unread: { borderColor: colors.gold, backgroundColor: colors.surfaceLow },
  avatar: { width: 46, height: 46, borderRadius: 23, backgroundColor: colors.surfaceContainer, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  badge: { minWidth: 22, height: 22, borderRadius: 11, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
});
