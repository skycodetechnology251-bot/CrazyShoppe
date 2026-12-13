import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Sheet } from '@/components/Sheet';
import { TailorAvatar, TailorRow } from '@/components/Tailor';
import { BackBar } from '@/components/TopBar';
import { Button, Card, Chip, ErrorState, Icon, Loading, RatingPill, SectionHeader, T } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { shortDate } from '@/lib/format';
import { useMoney } from '@/lib/hooks';
import { colors, fonts, radius, space } from '@/theme';

export default function TailorScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const router = useRouter();
  const money = useMoney();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['tailor', slug], queryFn: () => api.tailor(slug).then((r) => r.data) });
  const [reviewOpen, setReviewOpen] = useState(false);
  const [rating, setRating] = useState(5);
  const [body, setBody] = useState('');
  const review = useMutation({
    mutationFn: () => api.reviewTailor(slug, rating, body),
    onSuccess: (r) => { qc.invalidateQueries({ queryKey: ['tailor', slug] }); setReviewOpen(false); Alert.alert(r.message); },
    onError: (e) => Alert.alert('Could not post review', e instanceof ApiError ? e.message : 'Please try again.'),
  });
  const t = q.data;
  return (
    <View style={{ flex: 1 }}>
      <BackBar title={t?.shop_name} />
      {q.isPending ? <Loading /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : t ? (
        <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
          <View style={{ height: 140, backgroundColor: colors.primaryContainer }}>
            {t.cover ? <Image source={t.cover} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
          </View>
          <View style={st.head}>
            <View style={st.avatarRing}><TailorAvatar t={t} size={84} /></View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <T v="headlineLg">{t.shop_name}</T>
              {t.is_verified ? <Icon name="verified" color={colors.primary} /> : null}
            </View>
            {t.tagline ? <T v="bodyMd" color={colors.onSurfaceVariant}>{t.tagline}</T> : null}
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <RatingPill rating={t.rating} />
              <T v="bodySm" color={colors.onSurfaceVariant}>{t.reviews_count} reviews</T>
              {t.city ? <T v="bodySm" color={colors.onSurfaceVariant}>· {t.city}{t.state ? `, ${t.state}` : ''}</T> : null}
            </View>
            <View style={st.stats}>
              <Stat value={`${t.experience_years}+`} label="Years" />
              <Stat value={`${t.turnaround_days}`} label="Days to stitch" />
              <Stat value={t.starting_price ? money(t.starting_price) : '—'} label="Starting at" />
            </View>
            <View style={{ flexDirection: 'row', gap: 8, alignSelf: 'stretch' }}>
              <Button title="Order bespoke" icon="content_cut" style={{ flex: 1 }} onPress={() => router.push({ pathname: '/explore', params: { category: 'bespoke-tailoring' } })} />
              {t.whatsapp_link ? <Button kind="outline" title="WhatsApp" icon="chat" style={{ flex: 1 }} onPress={() => Linking.openURL(t.whatsapp_link!)} /> : null}
            </View>
          </View>

          {t.bio ? <Card style={st.card}><T v="titleMd">About</T><T v="bodyMd" color={colors.onSurfaceVariant}>{t.bio}</T></Card> : null}

          <Card style={st.card}>
            <T v="titleMd">Specialities</T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{t.specialities.map((s) => <Chip key={s} label={s} />)}</View>
            {t.languages.length ? <T v="bodySm" color={colors.onSurfaceVariant}>Speaks {t.languages.join(', ')}</T> : null}
            {t.home_visit ? <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}><Icon name="home" size={18} color={colors.success} /><T v="bodyMd" color={colors.success}>Home visits for measurements</T></View> : null}
          </Card>

          {t.price_list.length ? (
            <Card style={st.card}>
              <T v="titleMd">Price list</T>
              {t.price_list.map((p, i) => (
                <View key={i} style={st.priceRow}>
                  <View style={{ flex: 1 }}><T v="bodyMd">{p.item}</T>{p.note ? <T v="bodySm" color={colors.onSurfaceVariant}>{p.note}</T> : null}</View>
                  <T v="labelLg">{p.price ? money(p.price) : 'On request'}</T>
                </View>
              ))}
            </Card>
          ) : null}

          {t.portfolio.length ? (
            <>
              <SectionHeader title="Portfolio" />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: space.page, gap: space.sm }}>
                {t.portfolio.map((p, i) => (
                  <View key={i} style={{ width: 180, gap: 4 }}>
                    <Image source={p.image} style={{ width: 180, height: 220, borderRadius: radius.md }} contentFit="cover" />
                    {p.caption ? <T v="bodySm" numberOfLines={2}>{p.caption}</T> : null}
                  </View>
                ))}
              </ScrollView>
            </>
          ) : null}

          <Card style={st.card}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <T v="titleMd">Reviews</T>
              {t.can_review ? <Pressable onPress={() => setReviewOpen(true)}><T v="labelMd" color={colors.primary}>Write a review</T></Pressable> : null}
            </View>
            {t.reviews.length ? t.reviews.map((r) => (
              <View key={r.id} style={{ gap: 2, paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.outlineVariant }}>
                <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}><RatingPill rating={r.rating} small /><T v="labelMd">{r.user}</T><T v="bodySm" color={colors.onSurfaceVariant}>{shortDate(r.date)}</T></View>
                {r.body ? <T v="bodyMd">{r.body}</T> : null}
              </View>
            )) : <T v="bodyMd" color={colors.onSurfaceVariant}>No reviews yet.</T>}
          </Card>

          {t.more.length ? (
            <>
              <SectionHeader title={t.city ? `More tailors in ${t.city}` : 'More tailors'} />
              <View style={{ paddingHorizontal: space.page, gap: space.sm }}>{t.more.map((m) => <TailorRow key={m.id} t={m} />)}</View>
            </>
          ) : null}
        </ScrollView>
      ) : null}
      <Sheet visible={reviewOpen} onClose={() => setReviewOpen(false)} title="Rate this tailor" footer={<Button title="Submit review" style={{ flex: 1 }} loading={review.isPending} onPress={() => review.mutate()} />}>
        <View style={{ flexDirection: 'row', gap: 8, justifyContent: 'center' }}>
          {[1, 2, 3, 4, 5].map((s) => <Pressable key={s} onPress={() => setRating(s)}><Icon name={s <= rating ? 'star' : 'star_border'} size={36} color={colors.gold} /></Pressable>)}
        </View>
        <TextInput value={body} onChangeText={setBody} placeholder="How was the fit and finish?" multiline style={st.textarea} placeholderTextColor={colors.outline} />
      </Sheet>
    </View>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center' }}>
      <T v="titleLg">{value}</T>
      <T v="bodySm" color={colors.onSurfaceVariant}>{label}</T>
    </View>
  );
}

const st = StyleSheet.create({
  head: { backgroundColor: colors.surface, alignItems: 'center', paddingHorizontal: space.lg, paddingBottom: space.lg, gap: 8 },
  avatarRing: { marginTop: -42, borderWidth: 4, borderColor: colors.surface, borderRadius: 50 },
  stats: { flexDirection: 'row', alignSelf: 'stretch', paddingVertical: space.md, borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.outlineVariant },
  card: { marginHorizontal: space.page, marginTop: space.md, gap: 10 },
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.outlineVariant },
  textarea: { minHeight: 100, borderWidth: 1, borderColor: colors.outlineVariant, borderRadius: radius.md, padding: 12, fontFamily: fonts.body, fontSize: 15, textAlignVertical: 'top', color: colors.onSurface },
});
