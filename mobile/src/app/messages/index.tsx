import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { ManufacturerTag } from '@/components/Manufacturer';
import { BackBar } from '@/components/TopBar';
import { Button, Empty, ErrorState, Icon, Loading, T } from '@/components/ui';
import { api } from '@/lib/api';
import { shortDate } from '@/lib/format';
import { useAuth } from '@/store/auth';
import { colors, radius, space } from '@/theme';

/** The shopper's chats with stores and manufacturers (the same chats as Messages on the website). */
export default function Messages() {
  const router = useRouter();
  const user = useAuth((s) => s.user);
  const q = useQuery({ queryKey: ['conversations'], queryFn: api.conversations, enabled: !!user, refetchInterval: 30_000 });

  if (!user) {
    return (
      <View style={{ flex: 1 }}>
        <BackBar title="Messages" />
        <Empty icon="chat" title="Sign in to chat with sellers" body="Ask makers and manufacturers about products and bulk orders." action="Sign in" onAction={() => router.push({ pathname: '/login', params: { next: '/messages' } })} />
      </View>
    );
  }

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
          ListEmptyComponent={
            <View style={{ gap: space.md }}>
              <Empty icon="chat" title="No messages yet" body="Open a product or a store and tap Chat to ask the seller anything." />
              <Button kind="outline" icon="factory" title="Find manufacturers" onPress={() => router.push('/manufacturers')} />
            </View>
          }
          renderItem={({ item: c }) => (
            <Pressable style={[st.row, c.unread > 0 && st.unread]} onPress={() => router.push({ pathname: '/messages/[id]', params: { id: String(c.id) } })}>
              <View style={st.logo}>{c.store.logo ? <Image source={c.store.logo} style={{ width: 44, height: 44 }} /> : <T v="labelMd" color={colors.primary}>{c.store.initials}</T>}</View>
              <View style={{ flex: 1, gap: 2 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <T v="titleSm" numberOfLines={1} style={{ flexShrink: 1 }}>{c.store.name}</T>
                  {c.store.is_manufacturer ? <ManufacturerTag small /> : null}
                </View>
                {c.product ? <T v="labelSm" color={colors.primary} numberOfLines={1}>{c.product.name}</T> : null}
                <T v="bodySm" color={colors.onSurfaceVariant} numberOfLines={1}>
                  {c.last_message ? `${c.last_message.mine ? 'You: ' : ''}${c.last_message.type === 'payment_link' ? 'Payment link' : c.last_message.body ?? ''}` : 'No messages yet'}
                </T>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 4 }}>
                <T v="labelSm" color={colors.outline}>{shortDate(c.last_message_at)}</T>
                {c.unread ? <View style={st.badge}><T v="labelSm" color={colors.onPrimary}>{c.unread}</T></View> : <Icon name="chevron_right" size={18} color={colors.outline} />}
              </View>
            </Pressable>
          )}
        />
      )}
    </View>
  );
}

const st = StyleSheet.create({
  row: { flexDirection: 'row', gap: 12, alignItems: 'center', backgroundColor: colors.surface, padding: space.md, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.outlineVariant },
  unread: { backgroundColor: colors.surfaceLow, borderColor: colors.surfaceHigh },
  logo: { width: 44, height: 44, borderRadius: 22, overflow: 'hidden', backgroundColor: colors.surfaceContainer, alignItems: 'center', justifyContent: 'center' },
  badge: { minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 6, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
});
