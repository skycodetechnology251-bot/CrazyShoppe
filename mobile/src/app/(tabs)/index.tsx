import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { Link, useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { Modal, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { BannerView, HeroCarousel, PromoTiles } from '@/components/Banners';
import { CategoryRail } from '@/components/CategoryRail';
import { ProductGrid, ProductRail } from '@/components/ProductCard';
import { TopBar } from '@/components/TopBar';
import { ErrorState, Icon, Loading, SectionHeader, T } from '@/components/ui';
import { api } from '@/lib/api';
import { useMoney, useOpenTarget, useShopConfig } from '@/lib/hooks';
import type { StoreCard } from '@/lib/types';
import { useAuth } from '@/store/auth';
import { colors, radius, space } from '@/theme';

export default function Home() {
  const router = useRouter();
  const home = useQuery({ queryKey: ['home'], queryFn: api.home });
  const { data: config } = useShopConfig();
  const user = useAuth((s) => s.user);
  const money = useMoney();
  const open = useOpenTarget();
  const d = home.data;
  const popup = d?.banners.popup;
  // The offer popup shows once per banner, like on the website.
  const [seenPopup, setSeenPopup] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    AsyncStorage.getItem('cs_popup_seen').then((v) => setSeenPopup(v)).catch(() => setSeenPopup(null));
  }, []);
  const popupSeen = !popup || seenPopup === undefined || seenPopup === String(popup.id);
  const closePopup = () => {
    if (!popup) return;
    setSeenPopup(String(popup.id));
    AsyncStorage.setItem('cs_popup_seen', String(popup.id)).catch(() => {});
  };

  return (
    <View style={{ flex: 1 }}>
      <TopBar>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <Icon name="location_on" size={16} color={colors.onHeader} />
          <T v="bodySm" color={colors.onHeaderMuted} numberOfLines={1}>
            {user?.city ? `Deliver to ${user.name.split(' ')[0]} · ${user.city}${user.postcode ? ' ' + user.postcode : ''}` : 'Handmade by independent makers'}
          </T>
        </View>
      </TopBar>
      {home.isPending ? <Loading /> : home.isError ? <ErrorState error={home.error} onRetry={() => home.refetch()} /> : (
        <ScrollView
          contentContainerStyle={{ paddingBottom: 32 }}
          refreshControl={<RefreshControl refreshing={home.isRefetching} onRefresh={() => { home.refetch(); }} tintColor={colors.primary} />}
        >
          {d!.banners.strip[0] ? (
            <Pressable onPress={() => open(d!.banners.strip[0].target, d!.banners.strip[0].link)} style={[st.strip, { backgroundColor: d!.banners.strip[0].bg_color || colors.inverseSurface }]}>
              <Icon name="local_offer" size={14} color={d!.banners.strip[0].text_color === 'dark' ? colors.onSurface : '#fff'} />
              <T v="labelMd" color={d!.banners.strip[0].text_color === 'dark' ? colors.onSurface : '#fff'} numberOfLines={1}>{d!.banners.strip[0].title}</T>
            </Pressable>
          ) : null}
          <CategoryRail categories={d!.categories} />
          <View style={{ height: space.md }} />
          <HeroCarousel banners={d!.banners.hero} />
          {d!.banners.promo.length ? <View style={{ marginTop: space.md }}><PromoTiles banners={d!.banners.promo} /></View> : null}

          {config && config.free_shipping_min > 0 ? (
            <View style={st.freeShip}>
              <Icon name="local_shipping" size={18} color={colors.success} />
              <T v="labelMd" color={colors.onSuccessContainer}>Free delivery on orders above {money(config.free_shipping_min)}</T>
            </View>
          ) : null}

          {d!.flash.length ? (
            <View style={st.flash}>
              <SectionHeader title="Flash Deals" icon="bolt" action="View all" onAction={() => router.push({ pathname: '/explore', params: { deals: '1', sort: 'discount' } })} />
              <ProductRail products={d!.flash} />
            </View>
          ) : null}

          {d!.trending.length ? (
            <>
              <SectionHeader title="Trending Now" icon="trending_up" action="See all" onAction={() => router.push({ pathname: '/explore', params: { sort: 'popular' } })} />
              <ProductRail products={d!.trending} />
            </>
          ) : null}

          <Link href="/studio" asChild>
            <Pressable style={st.studio}>
              <View style={{ flex: 1, gap: 4 }}>
                <View style={st.studioBadge}><T v="labelSm" color={colors.onGold}>BESPOKE STUDIO</T></View>
                <T v="headlineMd" color="#fff">Made to measure, by local tailors</T>
                <T v="bodySm" color={colors.onPrimaryMuted}>Pick a design, add your measurements and choose your tailor.</T>
              </View>
              <View style={st.studioIcon}><Icon name="content_cut" size={32} color={colors.onGold} /></View>
            </Pressable>
          </Link>

          {d!.makers.length ? (
            <>
              <SectionHeader title="Top Makers" icon="storefront" action="Manufacturers" onAction={() => router.push('/manufacturers')} />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: space.page, gap: space.sm }}>
                {d!.makers.map((m) => <MakerCard key={m.id} m={m} />)}
              </ScrollView>
            </>
          ) : null}

          {d!.newest.length ? (
            <>
              <SectionHeader title="Just Arrived" icon="new_releases" action="More" onAction={() => router.push({ pathname: '/explore', params: { sort: 'newest' } })} />
              <ProductGrid products={d!.newest} />
            </>
          ) : null}
        </ScrollView>
      )}

      {popup && !popupSeen ? (
        <Modal transparent animationType="fade" visible onRequestClose={closePopup}>
          <View style={st.scrim}>
            <View>
              <BannerView b={popup} width={320} height={popup.image ? 380 : 260} onOpen={closePopup} />
              <Pressable accessibilityLabel="Close offer" onPress={closePopup} style={st.close}>
                <Icon name="close" size={20} color={colors.onSurface} />
              </Pressable>
            </View>
          </View>
        </Modal>
      ) : null}
    </View>
  );
}

function MakerCard({ m }: { m: StoreCard }) {
  return (
    <Link href={{ pathname: '/store/[slug]', params: { slug: m.slug } }} asChild>
      <Pressable style={st.maker}>
        <View style={st.makerLogo}>
          {m.logo ? <Image source={m.logo} style={{ width: '100%', height: '100%' }} contentFit="cover" /> : <T v="titleMd" color={colors.primary}>{m.initials}</T>}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
          <T v="titleSm" numberOfLines={1} style={{ flexShrink: 1 }}>{m.name}</T>
          {m.is_verified ? <Icon name="verified" size={14} color={colors.primary} /> : null}
        </View>
        {m.location ? <T v="bodySm" color={colors.onSurfaceVariant} numberOfLines={1}>{m.location}</T> : null}
        <T v="labelSm" color={colors.onSurfaceVariant}>{m.followers} followers</T>
      </Pressable>
    </Link>
  );
}

const st = StyleSheet.create({
  strip: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 6, paddingHorizontal: space.page },
  freeShip: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.successContainer, marginHorizontal: space.page, marginTop: space.md, padding: 10, borderRadius: radius.md },
  flash: { backgroundColor: '#FFF4D6', marginTop: space.md, paddingBottom: space.md },
  studio: { flexDirection: 'row', alignItems: 'center', gap: 12, margin: space.page, marginTop: space.lg, padding: space.lg, borderRadius: radius.lg, backgroundColor: colors.primary },
  studioBadge: { alignSelf: 'flex-start', backgroundColor: colors.gold, borderRadius: radius.sm, paddingHorizontal: 6, paddingVertical: 2 },
  studioIcon: { width: 60, height: 60, borderRadius: 30, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center' },
  maker: { width: 140, backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.outlineVariant, padding: space.md, gap: 4 },
  makerLogo: { width: 48, height: 48, borderRadius: 24, overflow: 'hidden', backgroundColor: colors.surfaceContainer, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  scrim: { flex: 1, backgroundColor: colors.scrim, alignItems: 'center', justifyContent: 'center' },
  close: { position: 'absolute', top: -14, right: -14, width: 36, height: 36, borderRadius: 18, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
});
