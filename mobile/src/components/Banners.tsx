import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useOpenTarget } from '@/lib/hooks';
import type { Banner } from '@/lib/types';
import { colors, radius, space } from '@/theme';
import { Icon, T } from './ui';

/** One offer banner, laid out like the website: text over the image, image beside text, image only, or text only. */
export function BannerView({ b, width, height, onOpen }: { b: Banner; width: number; height: number; onOpen?: () => void }) {
  const open = useOpenTarget();
  const fg = b.text_color === 'dark' ? colors.onSurface : '#FFFFFF';
  const img = b.mobile_image || b.image;
  const text = (
    <View style={{ gap: 4, maxWidth: b.layout === 'split' ? '100%' : '75%' }}>
      {b.badge ? <View style={st.badge}><T v="labelSm" color={colors.onGold}>{b.badge}</T></View> : null}
      <T v="headlineLg" color={fg} numberOfLines={2}>{b.title}</T>
      {b.subtitle ? <T v="bodyMd" color={fg} numberOfLines={2}>{b.subtitle}</T> : null}
      {b.coupon_code ? <View style={st.code}><T v="labelMd" color={fg}>Code: {b.coupon_code}</T></View> : null}
      {b.button_text ? (
        <View style={[st.cta, { backgroundColor: b.text_color === 'dark' ? colors.primary : '#FFFFFF' }]}>
          <T v="labelMd" color={b.text_color === 'dark' ? '#FFFFFF' : colors.primary}>{b.button_text}</T>
          <Icon name="arrow_forward" size={14} color={b.text_color === 'dark' ? '#FFFFFF' : colors.primary} />
        </View>
      ) : null}
    </View>
  );
  return (
    <Pressable onPress={() => { onOpen?.(); open(b.target, b.link); }} style={[st.banner, { width, height, backgroundColor: b.bg_color || colors.primary }]} accessibilityLabel={b.title}>
      {b.layout === 'split' && img ? (
        <View style={{ flex: 1, flexDirection: 'row' }}>
          <View style={{ flex: 1, padding: space.lg, justifyContent: 'center' }}>{text}</View>
          <Image source={img} style={{ width: '45%', height: '100%' }} contentFit="cover" />
        </View>
      ) : (
        <>
          {img ? <Image source={img} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} /> : null}
          {img && b.layout === 'overlay' ? (
            <LinearGradient colors={[b.text_color === 'dark' ? 'rgba(255,255,255,0.85)' : 'rgba(0,0,0,0.55)', 'transparent']} start={{ x: 0, y: 0 }} end={{ x: 0.9, y: 0 }} style={StyleSheet.absoluteFill} />
          ) : null}
          {b.layout !== 'image' ? <View style={{ flex: 1, padding: space.lg, justifyContent: 'center' }}>{text}</View> : null}
        </>
      )}
      {b.sponsored ? <View style={st.sponsored}><T v="labelSm" color="#FFFFFF">Sponsored</T></View> : null}
    </Pressable>
  );
}

/** Auto-advancing homepage slider. */
export function HeroCarousel({ banners }: { banners: Banner[] }) {
  const { width: screen } = useWindowDimensions();
  const width = screen - space.page * 2;
  const height = Math.round(width * 0.5);
  const ref = useRef<FlatList<Banner>>(null);
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (banners.length < 2) return;
    const t = setInterval(() => {
      const next = (index + 1) % banners.length;
      ref.current?.scrollToOffset({ offset: next * (width + space.sm), animated: true });
      setIndex(next);
    }, 4500);
    return () => clearInterval(t);
  }, [index, banners.length, width]);
  if (!banners.length) return null;
  return (
    <View style={{ gap: 8 }}>
      <FlatList
        ref={ref}
        horizontal
        data={banners}
        keyExtractor={(b, i) => `${b.id ?? 'ad'}-${i}`}
        showsHorizontalScrollIndicator={false}
        snapToInterval={width + space.sm}
        decelerationRate="fast"
        contentContainerStyle={{ paddingHorizontal: space.page, gap: space.sm }}
        onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / (width + space.sm)))}
        renderItem={({ item }) => <BannerView b={item} width={width} height={height} />}
      />
      {banners.length > 1 ? (
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
          {banners.map((b, i) => <View key={`${b.id ?? 'ad'}-${i}`} style={[st.dot, i === index && st.dotActive]} />)}
        </View>
      ) : null}
    </View>
  );
}

/** Offer tiles under the slider. */
export function PromoTiles({ banners }: { banners: Banner[] }) {
  const { width: screen } = useWindowDimensions();
  if (!banners.length) return null;
  const w = Math.round((screen - space.page * 2 - space.sm) / 1.6);
  return (
    <FlatList
      horizontal
      data={banners}
      keyExtractor={(b, i) => `${b.id ?? 'ad'}-${i}`}
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ paddingHorizontal: space.page, gap: space.sm }}
      renderItem={({ item }) => <BannerView b={item} width={w} height={Math.round(w * 0.55)} />}
    />
  );
}

const st = StyleSheet.create({
  banner: { borderRadius: radius.lg, overflow: 'hidden' },
  sponsored: { position: 'absolute', top: 8, right: 8, backgroundColor: 'rgba(0,0,0,0.45)', borderRadius: radius.sm, paddingHorizontal: 6, paddingVertical: 2 },
  badge: { alignSelf: 'flex-start', backgroundColor: colors.gold, borderRadius: radius.sm, paddingHorizontal: 6, paddingVertical: 2 },
  code: { alignSelf: 'flex-start', borderWidth: 1, borderStyle: 'dashed', borderColor: 'rgba(255,255,255,0.8)', borderRadius: radius.sm, paddingHorizontal: 6, paddingVertical: 2 },
  cta: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: radius.full, paddingHorizontal: 12, paddingVertical: 6, marginTop: 4 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.outlineVariant },
  dotActive: { width: 18, backgroundColor: colors.primary },
});
