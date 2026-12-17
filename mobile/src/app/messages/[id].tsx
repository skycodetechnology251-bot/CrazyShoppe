import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { Link, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ManufacturerTag } from '@/components/Manufacturer';
import { BackBar } from '@/components/TopBar';
import { Button, ErrorState, Icon, Loading, T } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { chatTime } from '@/lib/format';
import { useMoney } from '@/lib/hooks';
import type { ChatMessage, ConversationDetail } from '@/lib/types';
import { useAuth } from '@/store/auth';
import { useCart } from '@/store/cart';
import { colors, fonts, radius, space } from '@/theme';

/** One chat with a store. New replies are fetched every 10 seconds while the screen is open. */
export default function Conversation() {
  const { id, draft } = useLocalSearchParams<{ id: string; draft?: string }>();
  const refresh = useAuth((s) => s.refresh);
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ['conversation', id],
    queryFn: () => api.conversation(id).then((r) => r.data),
    refetchInterval: 10_000,
  });
  // Opening the chat marks the seller's messages read on the server.
  useEffect(() => {
    if (q.dataUpdatedAt) {
      qc.invalidateQueries({ queryKey: ['conversations'] });
      refresh();
    }
  }, [q.dataUpdatedAt, qc, refresh]);

  return (
    <View style={{ flex: 1 }}>
      <BackBar title={q.data?.store.name ?? 'Chat'} />
      {q.isPending ? <Loading /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : <Thread c={q.data} draft={draft} />}
    </View>
  );
}

function Thread({ c, draft }: { c: ConversationDetail; draft?: string }) {
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const [text, setText] = useState(draft ?? '');
  const list = useRef<FlatList<ChatMessage>>(null);
  const send = useMutation({
    mutationFn: (body: string) => api.sendMessage(c.id, body),
    onSuccess: ({ data }) => {
      setText('');
      qc.setQueryData<ConversationDetail>(['conversation', String(c.id)], (old) => (old ? { ...old, messages: [...old.messages, data] } : old));
      qc.invalidateQueries({ queryKey: ['conversations'] });
    },
    onError: (e) => Alert.alert('Message not sent', e instanceof ApiError ? e.message : 'Please try again.'),
  });
  const messages = c.messages;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={st.head}>
        <Link href={{ pathname: '/store/[slug]', params: { slug: c.store.slug } }} asChild>
          <Pressable style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
            <View style={st.logo}>{c.store.logo ? <Image source={c.store.logo} style={{ width: 36, height: 36 }} /> : <T v="labelSm" color={colors.primary}>{c.store.initials}</T>}</View>
            <View style={{ flex: 1, gap: 2 }}>
              <T v="labelLg" numberOfLines={1}>{c.store.name}</T>
              {c.store.is_manufacturer ? <ManufacturerTag small /> : <T v="bodySm" color={colors.onSurfaceVariant}>Seller</T>}
            </View>
          </Pressable>
        </Link>
        {c.product ? (
          <Link href={{ pathname: '/product/[slug]', params: { slug: c.product.slug } }} asChild>
            <Pressable style={st.product}>
              <Image source={c.product.image} style={{ width: 32, height: 32, borderRadius: 4 }} />
              <T v="labelSm" numberOfLines={2} style={{ maxWidth: 110 }}>{c.product.name}</T>
            </Pressable>
          </Link>
        ) : null}
      </View>
      <FlatList
        ref={list}
        data={messages}
        keyExtractor={(m) => String(m.id)}
        contentContainerStyle={{ padding: space.page, gap: space.sm, flexGrow: 1, justifyContent: 'flex-end' }}
        onContentSizeChange={() => list.current?.scrollToEnd({ animated: false })}
        ListEmptyComponent={<T v="bodyMd" color={colors.onSurfaceVariant} style={{ textAlign: 'center' }}>Say hello. {c.store.is_manufacturer ? 'Tell the manufacturer the product, quantity and delivery city for a bulk quote.' : 'Ask the seller anything about their products.'}</T>}
        renderItem={({ item }) => <Bubble m={item} />}
      />
      <View style={[st.composer, { paddingBottom: insets.bottom + 8 }]}>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder="Write a message…"
          placeholderTextColor={colors.outline}
          multiline
          maxLength={4000}
          style={st.input}
        />
        <Pressable
          style={[st.send, (!text.trim() || send.isPending) && { opacity: 0.4 }]}
          disabled={!text.trim() || send.isPending}
          onPress={() => send.mutate(text.trim())}
          accessibilityLabel="Send"
        >
          <Icon name="send" size={20} color={colors.onPrimary} />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

function Bubble({ m }: { m: ChatMessage }) {
  const money = useMoney();
  const router = useRouter();
  const add = useCart((s) => s.add);
  const link = m.payment_link;
  const pay = () => {
    if (!link?.product) return;
    add({
      product_id: link.product.id,
      variant_id: null,
      qty: link.qty,
      options: {},
      tailor_id: null,
      name: link.product.name,
      slug: link.product.slug,
      image: link.product.image,
      price: link.qty ? link.amount / link.qty : link.amount,
      compare_price: null,
      label: null,
      store: null,
    });
    router.push('/checkout');
  };
  return (
    <View style={[st.bubble, m.mine ? st.mine : st.theirs]}>
      {link ? (
        <View style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Icon name="link" size={18} color={colors.primary} /><T v="labelLg">Payment link</T></View>
          <View style={st.payBox}>
            <T v="labelMd" style={{ flex: 1 }}>{link.title}</T>
            <T v="titleSm">{money(link.amount)}</T>
          </View>
          {m.body ? <T v="bodyMd">{m.body}</T> : null}
          {!m.mine ? (
            link.available ? <Button small kind="buy" title={`Pay ${money(link.amount)}`} onPress={pay} /> : <T v="bodySm" color={colors.error}>This item is no longer available.</T>
          ) : null}
        </View>
      ) : (
        <T v="bodyMd" color={m.mine ? colors.onPrimary : colors.onSurface}>{m.body}</T>
      )}
      <T v="labelSm" color={m.mine && !link ? colors.onPrimaryMuted : colors.outline} style={{ alignSelf: 'flex-end' }}>{chatTime(m.at)}</T>
    </View>
  );
}

const st = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: space.page, backgroundColor: colors.surface, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.outlineVariant },
  logo: { width: 36, height: 36, borderRadius: 18, overflow: 'hidden', backgroundColor: colors.surfaceContainer, alignItems: 'center', justifyContent: 'center' },
  product: { flexDirection: 'row', alignItems: 'center', gap: 6, padding: 6, borderRadius: radius.md, backgroundColor: colors.surfaceLow },
  bubble: { maxWidth: '82%', padding: 10, borderRadius: radius.lg, gap: 4 },
  mine: { alignSelf: 'flex-end', backgroundColor: colors.primary, borderBottomRightRadius: radius.sm },
  theirs: { alignSelf: 'flex-start', backgroundColor: colors.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.outlineVariant, borderBottomLeftRadius: radius.sm },
  payBox: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: radius.md, backgroundColor: colors.surfaceLow },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingHorizontal: space.page, paddingTop: 8, backgroundColor: colors.surface, borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.outlineVariant },
  input: { flex: 1, maxHeight: 120, minHeight: 42, borderWidth: 1, borderColor: colors.outlineVariant, borderRadius: radius.xl, paddingHorizontal: 14, paddingVertical: 10, fontFamily: fonts.body, fontSize: 15, color: colors.onSurface },
  send: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
});
