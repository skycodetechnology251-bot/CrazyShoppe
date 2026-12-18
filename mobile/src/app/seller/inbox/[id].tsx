import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SellerGate } from '@/components/SellerBits';
import { BackBar, HeaderIcon } from '@/components/TopBar';
import { Button, ErrorState, Field, Icon, Loading, T } from '@/components/ui';
import { api } from '@/lib/api';
import { money, shortDate } from '@/lib/format';
import type { ChatMessage } from '@/lib/types';
import { colors, fonts, radius, space } from '@/theme';

function time(at: string | null) {
  if (!at) return '';
  const d = new Date(at);
  return `${shortDate(at)} ${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
}

export default function SellerChatScreen() {
  return (
    <SellerGate>
      <SellerChat />
    </SellerGate>
  );
}

function SellerChat() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const [text, setText] = useState('');
  const [linkOpen, setLinkOpen] = useState(false);
  const [pick, setPick] = useState<number | null>(null);
  const [qty, setQty] = useState('1');
  const [note, setNote] = useState('');
  const list = useRef<FlatList<ChatMessage>>(null);
  const q = useQuery({ queryKey: ['seller-conversation', id], queryFn: () => api.sellerConversation(id!).then((r) => r.data), refetchInterval: 10_000 });
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['seller-conversation', id] });
    qc.invalidateQueries({ queryKey: ['seller-inbox'] });
  };
  const send = useMutation({ mutationFn: (body: string) => api.sellerReply(id!, body), onSuccess: () => { setText(''); refresh(); } });
  const link = useMutation({
    mutationFn: () => api.sellerPaymentLink(id!, { product_id: pick!, qty: Number(qty) || 1, note: note.trim() || undefined }),
    onSuccess: () => { setLinkOpen(false); setPick(null); setQty('1'); setNote(''); refresh(); },
  });
  const c = q.data;
  const product = c?.products.find((p) => p.id === pick);

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.background }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <BackBar title={c?.customer?.name ?? 'Chat'} right={<HeaderIcon icon="request_quote" label="Send a payment link" onPress={() => setLinkOpen(!linkOpen)} />} />
      {q.isPending ? <Loading /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : c ? (
        <>
          {c.product ? (
            <View style={st.product}>
              <Image source={c.product.image} style={{ width: 40, height: 40, borderRadius: radius.sm }} />
              <View style={{ flex: 1 }}>
                <T v="labelMd" numberOfLines={1}>About: {c.product.name}</T>
                <T v="bodySm" color={colors.onSurfaceVariant}>{money(c.product.price)}</T>
              </View>
            </View>
          ) : null}
          {linkOpen ? (
            <View style={st.linkBox}>
              <T v="titleSm">Send a payment link</T>
              <T v="bodySm" color={colors.onSurfaceVariant}>The shopper taps Buy now and pays at checkout. Bulk prices apply automatically.</T>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {c.products.map((p) => (
                  <Pressable key={p.id} onPress={() => { setPick(p.id); setQty(String(Math.max(1, p.min_order_qty))); }} style={[st.pick, pick === p.id && st.pickOn]}>
                    <Image source={p.image} style={{ width: 56, height: 56, borderRadius: radius.sm }} />
                    <T v="labelSm" numberOfLines={2} style={{ width: 90 }}>{p.name}</T>
                    <T v="labelSm" color={colors.primary}>{money(p.price)}</T>
                  </Pressable>
                ))}
              </ScrollView>
              {product ? (
                <>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <View style={{ width: 110 }}><Field label={product.min_order_qty > 1 ? `Qty (min ${product.min_order_qty})` : 'Quantity'} value={qty} onChangeText={(v) => setQty(v.replace(/\D+/g, ''))} keyboardType="number-pad" /></View>
                    <View style={{ flex: 1 }}><Field label="Message (optional)" value={note} onChangeText={setNote} /></View>
                  </View>
                  <Button title="Send payment link" icon="send" loading={link.isPending} onPress={() => link.mutate()} />
                  {link.isError ? <T v="bodySm" color={colors.error}>{(link.error as Error).message}</T> : null}
                </>
              ) : null}
            </View>
          ) : null}
          <FlatList
            ref={list}
            data={c.messages}
            keyExtractor={(m) => String(m.id)}
            contentContainerStyle={{ padding: space.page, gap: 8, flexGrow: 1, justifyContent: 'flex-end' }}
            onContentSizeChange={() => list.current?.scrollToEnd({ animated: false })}
            renderItem={({ item: m }) => (
              <View style={[st.bubble, m.mine ? st.mine : st.theirs]}>
                {m.payment_link ? (
                  <View style={{ gap: 4 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Icon name="request_quote" size={18} color={m.mine ? colors.onPrimary : colors.primary} />
                      <T v="labelLg" color={m.mine ? colors.onPrimary : colors.onSurface}>Payment link</T>
                    </View>
                    <T v="bodyMd" color={m.mine ? colors.onPrimary : colors.onSurface}>{m.payment_link.title}</T>
                    <T v="titleMd" color={m.mine ? colors.onPrimary : colors.onSurface}>{money(m.payment_link.amount)}</T>
                  </View>
                ) : (
                  <T v="bodyMd" color={m.mine ? colors.onPrimary : colors.onSurface}>{m.body}</T>
                )}
                <T v="labelSm" color={m.mine ? colors.onPrimaryMuted : colors.outline} style={{ alignSelf: 'flex-end' }}>{time(m.at)}{m.mine && m.read ? ' · Seen' : ''}</T>
              </View>
            )}
          />
          <View style={[st.composer, { paddingBottom: insets.bottom + 8 }]}>
            <TextInput value={text} onChangeText={setText} placeholder="Reply to the shopper" placeholderTextColor={colors.outline} style={st.input} multiline maxLength={4000} />
            <Pressable onPress={() => text.trim() && send.mutate(text.trim())} disabled={!text.trim() || send.isPending} style={[st.sendBtn, (!text.trim() || send.isPending) && { opacity: 0.5 }]} accessibilityLabel="Send">
              <Icon name="send" size={20} color={colors.onHeader} />
            </Pressable>
          </View>
          {send.isError ? <T v="bodySm" color={colors.error} style={{ paddingHorizontal: space.page, paddingBottom: 6 }}>{(send.error as Error).message}</T> : null}
        </>
      ) : null}
    </KeyboardAvoidingView>
  );
}

const st = StyleSheet.create({
  product: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: space.sm, paddingHorizontal: space.page, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.outlineVariant },
  linkBox: { backgroundColor: colors.surface, padding: space.page, gap: space.sm, borderBottomWidth: 1, borderBottomColor: colors.outlineVariant },
  pick: { padding: 6, borderRadius: radius.md, borderWidth: 1, borderColor: colors.outlineVariant, gap: 2 },
  pickOn: { borderColor: colors.primary, borderWidth: 2 },
  bubble: { maxWidth: '82%', padding: 10, borderRadius: radius.lg, gap: 4 },
  mine: { alignSelf: 'flex-end', backgroundColor: colors.primary, borderBottomRightRadius: 4 },
  theirs: { alignSelf: 'flex-start', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.outlineVariant, borderBottomLeftRadius: 4 },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingHorizontal: space.page, paddingTop: 8, backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.outlineVariant },
  input: { flex: 1, minHeight: 42, maxHeight: 120, borderRadius: 21, paddingHorizontal: 16, paddingTop: 11, paddingBottom: 11, backgroundColor: colors.surfaceLow, fontFamily: fonts.body, fontSize: 15, color: colors.onSurface },
  sendBtn: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.header, alignItems: 'center', justifyContent: 'center' },
});
