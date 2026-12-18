import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { BackBar } from '@/components/TopBar';
import { Empty, ErrorState, Loading, T } from '@/components/ui';
import { api } from '@/lib/api';
import { shortDate } from '@/lib/format';
import { colors, radius, space } from '@/theme';

/** Chats with sellers (the same conversations as Messages on the website). */
export default function Messages() {
  const router = useRouter();
  const q = useQuery({ queryKey: ['conversations'], queryFn: api.conversations, refetchInterval: 30_000 });
  return (
    <View style={{ flex: 1 }}>
      <BackBar title="Messages" />
      {q.isPending ? <Loading /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : (
        <FlatList
          data={q.data.data}
          keyExtractor={(c) => String(c.id)}
          contentContainerStyle={{ padding: space.page, gap: space.sm }}
          refreshing={q.isRefetching}
          onRefresh={() => q.refetch()}
          ListEmptyComponent={<Empty icon="chat" title="No messages yet" body="Tap Message on a store or a product to ask the seller a question." />}
          renderItem={({ item: c }) => (
            <Pressable style={[st.row, c.unread > 0 && st.unread]} onPress={() => router.push({ pathname: '/messages/[id]', params: { id: String(c.id) } })}>
              <View style={st.logo}>{c.store.logo ? <Image source={c.store.logo} style={{ width: 48, height: 48 }} /> : <T v="titleMd" color={colors.primary}>{c.store.initials}</T>}</View>
              <View style={{ flex: 1, gap: 2 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                  <T v="titleSm" numberOfLines={1} style={{ flex: 1 }}>{c.store.name}</T>
                  <T v="bodySm" color={colors.outline}>{shortDate(c.last_message_at)}</T>
                </View>
                {c.product ? <T v="bodySm" color={colors.secondary} numberOfLines={1}>{c.product.name}</T> : null}
                <T v="bodySm" color={c.unread ? colors.onSurface : colors.onSurfaceVariant} numberOfLines={1}>
                  {c.last_message ? `${c.last_message.mine ? 'You: ' : ''}${c.last_message.type === 'payment_link' ? 'Payment link' : c.last_message.body}` : 'Say hello'}
                </T>
              </View>
              {c.unread ? <View style={st.badge}><T v="labelSm" color={colors.inverseOnSurface}>{c.unread}</T></View> : null}
            </Pressable>
          )}
        />
      )}
    </View>
  );
}

const st = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: space.md, backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.outlineVariant },
  unread: { borderColor: colors.header, backgroundColor: colors.surfaceLow },
  logo: { width: 48, height: 48, borderRadius: 24, overflow: 'hidden', backgroundColor: colors.surfaceContainer, alignItems: 'center', justifyContent: 'center' },
  badge: { minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6, backgroundColor: colors.inverseSurface, alignItems: 'center', justifyContent: 'center' },
});
