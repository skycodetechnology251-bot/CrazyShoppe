import { Image } from 'expo-image';
import { Link } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { useMoney } from '@/lib/hooks';
import type { TailorCard } from '@/lib/types';
import { colors, radius, space } from '@/theme';
import { Icon, RatingPill, T } from './ui';

export function TailorAvatar({ t, size = 56 }: { t: Pick<TailorCard, 'photo' | 'initials'>; size?: number }) {
  return (
    <View style={[st.avatar, { width: size, height: size, borderRadius: size / 2 }]}>
      {t.photo ? <Image source={t.photo} style={{ width: size, height: size }} contentFit="cover" /> : <T v="titleMd" color={colors.primary}>{t.initials}</T>}
    </View>
  );
}

export function TailorRow({ t }: { t: TailorCard }) {
  const money = useMoney();
  return (
    <Link href={{ pathname: '/tailor/[slug]', params: { slug: t.slug } }} asChild>
      <Pressable style={st.row}>
        <TailorAvatar t={t} />
        <View style={{ flex: 1, gap: 3 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <T v="titleSm" numberOfLines={1} style={{ flexShrink: 1 }}>{t.shop_name}</T>
            {t.is_verified ? <Icon name="verified" size={14} color={colors.primary} /> : null}
          </View>
          {t.tagline ? <T v="bodySm" color={colors.onSurfaceVariant} numberOfLines={1}>{t.tagline}</T> : null}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <RatingPill rating={t.rating} small />
            <T v="bodySm" color={colors.onSurfaceVariant}>{[t.city, `${t.turnaround_days} days`].filter(Boolean).join(' · ')}</T>
            {t.home_visit ? <T v="labelSm" color={colors.success}>Home visits</T> : null}
          </View>
          {t.specialities.length ? <T v="bodySm" numberOfLines={1}>{t.specialities.slice(0, 3).join(' · ')}</T> : null}
        </View>
        {t.starting_price ? (
          <View style={{ alignItems: 'flex-end' }}>
            <T v="labelSm" color={colors.onSurfaceVariant}>from</T>
            <T v="titleSm">{money(t.starting_price)}</T>
          </View>
        ) : null}
      </Pressable>
    </Link>
  );
}

const st = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.surface, borderRadius: radius.md, padding: space.md, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.outlineVariant },
  avatar: { overflow: 'hidden', backgroundColor: colors.surfaceContainer, alignItems: 'center', justifyContent: 'center' },
});
