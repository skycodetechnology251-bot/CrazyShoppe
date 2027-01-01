import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Keyboard, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Price } from '@/components/Price';
import { Chip, Icon, T } from '@/components/ui';
import { api } from '@/lib/api';
import { colors, fonts, radius, space } from '@/theme';

const RECENT = 'cs_recent_searches';

function useDebounced<T>(value: T, ms: number) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

/** Live search: products, categories and makers appear while typing (same rules as the website). */
export default function Search() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{ q?: string }>();
  const [text, setText] = useState(params.q ?? '');
  const [recent, setRecent] = useState<string[]>([]);
  const term = useDebounced(text.trim(), 250);

  useEffect(() => {
    AsyncStorage.getItem(RECENT).then((v) => setRecent(v ? JSON.parse(v) : [])).catch(() => {});
  }, []);

  const q = useQuery({
    queryKey: ['suggest', term],
    queryFn: ({ signal }) => api.suggest(term, signal),
    enabled: term.length >= 2,
    staleTime: 60 * 1000,
  });

  const submit = (value = text) => {
    const v = value.trim();
    if (!v) return;
    const next = [v, ...recent.filter((r) => r.toLowerCase() !== v.toLowerCase())].slice(0, 8);
    setRecent(next);
    AsyncStorage.setItem(RECENT, JSON.stringify(next)).catch(() => {});
    Keyboard.dismiss();
    router.dismissTo({ pathname: '/explore', params: { q: v } });
  };

  const d = q.data;
  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <View style={[st.bar, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={() => router.back()} hitSlop={8} accessibilityLabel="Back"><Icon name="arrow_back" color={colors.onHeader} /></Pressable>
        <View style={st.box}>
          <Icon name="search" size={20} color={colors.onSurfaceVariant} />
          <TextInput
            autoFocus
            value={text}
            onChangeText={setText}
            onSubmitEditing={() => submit()}
            returnKeyType="search"
            placeholder="Search kurtas, sarees, makers…"
            placeholderTextColor={colors.outline}
            style={st.input}
            autoCorrect={false}
          />
          {q.isFetching ? <ActivityIndicator size="small" color={colors.primary} /> : text ? (
            <Pressable onPress={() => setText('')} hitSlop={8} accessibilityLabel="Clear"><Icon name="close" size={18} color={colors.onSurfaceVariant} /></Pressable>
          ) : <Pressable onPress={() => router.push('/scan')} hitSlop={8} accessibilityLabel="Scan a product's QR code"><Icon name="qr_code_scanner" size={20} color={colors.primary} /></Pressable>}
        </View>
      </View>

      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 40 }}>
        {term.length < 2 ? (
          recent.length ? (
            <View style={{ padding: space.lg, gap: 10 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <T v="titleSm">Recent searches</T>
                <Pressable onPress={() => { setRecent([]); AsyncStorage.removeItem(RECENT); }}><T v="labelMd" color={colors.primary}>Clear</T></Pressable>
              </View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {recent.map((r) => <Chip key={r} label={r} icon="history" onPress={() => submit(r)} />)}
              </View>
            </View>
          ) : <T v="bodyMd" color={colors.onSurfaceVariant} style={{ padding: space.lg }}>Type at least two letters to see matching products, categories and makers.</T>
        ) : d ? (
          <>
            {d.categories.map((c) => (
              <Pressable key={`c${c.id}`} style={st.row} onPress={() => router.dismissTo({ pathname: '/explore', params: { category: c.slug } })}>
                <View style={st.iconCircle}><Icon name={c.icon} size={18} color={colors.primary} /></View>
                <T v="bodyLg" style={{ flex: 1 }}>{c.name}</T>
                <T v="labelSm" color={colors.onSurfaceVariant}>Category</T>
              </Pressable>
            ))}
            {d.stores.map((s) => (
              <Pressable key={`s${s.id}`} style={st.row} onPress={() => router.push({ pathname: '/store/[slug]', params: { slug: s.slug } })}>
                <View style={st.iconCircle}>{s.logo ? <Image source={s.logo} style={{ width: 32, height: 32 }} /> : <T v="labelSm" color={colors.primary}>{s.initials}</T>}</View>
                <View style={{ flex: 1 }}>
                  <T v="bodyLg">{s.name}{s.is_verified ? ' ✓' : ''}</T>
                  {s.location ? <T v="bodySm" color={colors.onSurfaceVariant}>{s.location}</T> : null}
                </View>
                <T v="labelSm" color={colors.onSurfaceVariant}>Maker</T>
              </Pressable>
            ))}
            {d.products.map((p) => (
              <Pressable key={`p${p.id}`} style={st.row} onPress={() => router.push({ pathname: '/product/[slug]', params: { slug: p.slug } })}>
                <Image source={p.image} style={st.thumb} contentFit="cover" />
                <View style={{ flex: 1, gap: 2 }}>
                  <T v="bodyMd" numberOfLines={2}>{p.name}</T>
                  <Price price={p.price} compare={p.compare_price} percent={p.discount_percent} size="sm" />
                </View>
              </Pressable>
            ))}
            {d.total ? (
              <Pressable style={[st.row, { justifyContent: 'center' }]} onPress={() => submit()}>
                <T v="labelLg" color={colors.primary}>See all {d.total} results for “{term}”</T>
              </Pressable>
            ) : (
              <T v="bodyMd" color={colors.onSurfaceVariant} style={{ padding: space.lg }}>No matches for “{term}”. Try a different word.</T>
            )}
          </>
        ) : null}
      </ScrollView>
    </View>
  );
}

const st = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.header, paddingHorizontal: space.page, paddingBottom: space.md },
  box: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.surface, borderRadius: radius.md, paddingHorizontal: 12 },
  input: { flex: 1, paddingVertical: 10, fontFamily: fonts.body, fontSize: 15, color: colors.onSurface },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: space.lg, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.outlineVariant },
  iconCircle: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.surfaceContainer, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  thumb: { width: 48, height: 48, borderRadius: radius.sm, backgroundColor: colors.surfaceLow },
});
