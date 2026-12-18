import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BackBar } from '@/components/TopBar';
import { Button, ErrorState, Icon, Loading, T } from '@/components/ui';
import { api } from '@/lib/api';
import { shortDate } from '@/lib/format';
import { useMoney } from '@/lib/hooks';
import type { ChatMessage } from '@/lib/types';
import { useCart } from '@/store/cart';
import { colors, fonts, radius, space } from '@/theme';

function time(at: string | null) {
  if (!at) return '';
  const d = new Date(at);
  return `${shortDate(at)} ${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
}

export default function Chat() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const money = useMoney();
  const add = useCart((s) => s.add);
  const [text, setText] = useState('');
  const list = useRef<FlatList<ChatMessage>>(null);
  const q = useQuery({ queryKey: ['conversation', id], queryFn: () => api.conversation(id).then((r) => r.data), refetchInterval: 10_000 });
  const send = useMutation({
    mutationFn: (body: string) => api.sendMessage(id, body),
    onSuccess: () => {
      setText('');
      qc.invalidateQueries({ queryKey: ['conversation', id] });
      qc.invalidateQueries({ queryKey: ['conversations'] });
    },
  });
  const c = q.data;
  const messages = c?.messages ?? [];

  const buy = (m: ChatMessage) => {
    const l = m.payment_link;
    if (!l?.product) return;
    add({
      product_id: l.product.id, variant_id: null, qty: Math.max(1, l.qty), options: {}, tailor_id: null,
      name: l.product.name, slug: l.product.slug, image: l.product.image, price: l.qty ? l.amount / l.qty : l.amount,
      compare_price: null, label: null, store: c?.store.name ?? null,
    });
    router.push('/checkout');
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.background }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <BackBar title={c?.store.name ?? 'Chat'} />
      {q.isPending ? <Loading /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : (
        <>
          {c?.product ? (
            <Pressable style={st.product} onPress={() => router.push({ pathname: '/product/[slug]', params: { slug: c.product!.slug } })}>
              <Image source={c.product.image} style={{ width: 40, height: 40, borderRadius: radius.sm }} />
              <View style={{ flex: 1 }}>
                <T v="labelMd" numberOfLines={1}>{c.product.name}</T>
                <T v="bodySm" color={colors.onSurfaceVariant}>{money(c.product.price)}</T>
              </View>
              <Icon name="chevron_right" color={colors.outline} />
            </Pressable>
          ) : null}
          <FlatList
            ref={list}
            data={messages}
            keyExtractor={(m) => String(m.id)}
            contentContainerStyle={{ padding: space.page, gap: 8, flexGrow: 1, justifyContent: 'flex-end' }}
            onContentSizeChange={() => list.current?.scrollToEnd({ animated: false })}
            ListEmptyComponent={<T v="bodyMd" color={colors.onSurfaceVariant} style={{ textAlign: 'center' }}>Ask {c?.store.name} anything about their products, sizes, bulk prices or delivery.</T>}
            renderItem={({ item: m }) => (
              <View style={[st.bubble, m.mine ? st.mine : st.theirs]}>
                {m.payment_link ? (
                  <View style={{ gap: 6 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Icon name="request_quote" size={18} color={colors.primary} />
                      <T v="labelLg">Payment link</T>
                    </View>
                    <T v="bodyMd">{m.payment_link.title}{m.payment_link.qty > 1 ? ` × ${m.payment_link.qty}` : ''}</T>
                    <T v="titleMd">{money(m.payment_link.amount)}</T>
                    {m.body ? <T v="bodySm" color={colors.onSurfaceVariant}>{m.body}</T> : null}
                    <Button small kind="buy" title={m.payment_link.available ? 'Buy now' : 'No longer available'} disabled={!m.payment_link.available} onPress={() => buy(m)} />
                  </View>
                ) : (
                  <T v="bodyMd" color={m.mine ? colors.onPrimary : colors.onSurface}>{m.body}</T>
                )}
                <T v="labelSm" color={m.mine ? colors.onPrimaryMuted : colors.outline} style={{ alignSelf: 'flex-end' }}>
                  {time(m.at)}{m.mine && m.read ? ' · Seen' : ''}
                </T>
              </View>
            )}
          />
          <View style={[st.composer, { paddingBottom: insets.bottom + 8 }]}>
            <TextInput
              value={text}
              onChangeText={setText}
              placeholder="Type a message"
              placeholderTextColor={colors.outline}
              style={st.input}
              multiline
              maxLength={4000}
            />
            <Pressable
              onPress={() => text.trim() && send.mutate(text.trim())}
              disabled={!text.trim() || send.isPending}
              style={[st.sendBtn, (!text.trim() || send.isPending) && { opacity: 0.5 }]}
              accessibilityLabel="Send"
            >
              <Icon name="send" size={20} color={colors.onHeader} />
            </Pressable>
          </View>
          {send.isError ? <T v="bodySm" color={colors.error} style={{ paddingHorizontal: space.page, paddingBottom: 6 }}>{(send.error as Error).message}</T> : null}
        </>
      )}
    </KeyboardAvoidingView>
  );
}

const st = StyleSheet.create({
  product: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: space.sm, paddingHorizontal: space.page, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.outlineVariant },
  bubble: { maxWidth: '82%', padding: 10, borderRadius: radius.lg, gap: 4 },
  mine: { alignSelf: 'flex-end', backgroundColor: colors.primary, borderBottomRightRadius: 4 },
  theirs: { alignSelf: 'flex-start', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.outlineVariant, borderBottomLeftRadius: 4 },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingHorizontal: space.page, paddingTop: 8, backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.outlineVariant },
  input: { flex: 1, minHeight: 42, maxHeight: 120, borderRadius: 21, paddingHorizontal: 16, paddingTop: 11, paddingBottom: 11, backgroundColor: colors.surfaceLow, fontFamily: fonts.body, fontSize: 15, color: colors.onSurface },
  sendBtn: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.header, alignItems: 'center', justifyContent: 'center' },
});
