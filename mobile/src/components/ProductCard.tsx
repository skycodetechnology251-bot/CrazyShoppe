import { Image } from 'expo-image';
import { Link } from 'expo-router';
import { FlatList, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useMoney } from '@/lib/hooks';
import type { ProductCard as P } from '@/lib/types';
import { colors, radius, space } from '@/theme';
import { bulkSummary, ManufacturerTag } from './Manufacturer';
import { Price } from './Price';
import { Icon, RatingPill, T } from './ui';

export function ProductCard({ p, width }: { p: P; width: number }) {
  const money = useMoney();
  const bulk = bulkSummary(p.min_order_qty, p.bulk_prices, money);
  return (
    <View style={{ width }}>
    <Link href={{ pathname: '/product/[slug]', params: { slug: p.slug } }} asChild>
      <Pressable style={st.card} accessibilityLabel={p.name}>
        <View style={st.imageWrap}>
          <Image source={p.image} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} recyclingKey={String(p.id)} />
          {p.discount_percent ? (
            <View style={st.offBadge}><T v="labelSm" color="#fff">{p.discount_percent}% OFF</T></View>
          ) : null}
          {p.store?.is_manufacturer ? <View style={st.maker}><ManufacturerTag small /></View> : null}
          {!p.in_stock ? <View style={st.soldOut}><T v="labelMd" color="#fff">Sold out</T></View> : null}
        </View>
        <View style={{ padding: space.sm, gap: 3 }}>
          {p.store ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
              <T v="labelSm" color={colors.primary} numberOfLines={1} style={{ flexShrink: 1 }}>{p.store.name}</T>
              {p.store.is_verified ? <Icon name="verified" size={12} color={colors.primary} /> : null}
            </View>
          ) : null}
          <T v="titleSm" numberOfLines={2} style={{ minHeight: 36 }}>{p.name}</T>
          <Price price={p.price} compare={p.compare_price} percent={p.discount_percent} size="sm" />
          {bulk ? <T v="labelSm" color={colors.success} numberOfLines={1}>{bulk}</T> : null}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 18 }}>
            <RatingPill rating={p.rating} small />
            {p.reviews_count ? <T v="bodySm" color={colors.onSurfaceVariant}>({p.reviews_count})</T> : null}
            {p.badge ? <T v="labelSm" color={colors.tertiary} numberOfLines={1} style={{ flexShrink: 1 }}>{p.badge}</T> : null}
          </View>
        </View>
      </Pressable>
    </Link>
    </View>
  );
}

/** Horizontal product carousel. */
export function ProductRail({ products }: { products: P[] }) {
  return (
    <FlatList
      horizontal
      data={products}
      keyExtractor={(p) => String(p.id)}
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ paddingHorizontal: space.page, gap: space.sm }}
      renderItem={({ item }) => <ProductCard p={item} width={150} />}
    />
  );
}

/** Two-column grid inside a ScrollView (for short lists). Use FlatList numColumns for long ones. */
export function ProductGrid({ products }: { products: P[] }) {
  const w = useGridWidth();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, paddingHorizontal: space.page }}>
      {products.map((p) => <ProductCard key={p.id} p={p} width={w} />)}
    </View>
  );
}

export function useGridWidth() {
  const { width } = useWindowDimensions();
  const max = Math.min(width, 520);
  return Math.floor((max - space.page * 2 - space.sm) / 2);
}

const st = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.outlineVariant, overflow: 'hidden' },
  imageWrap: { aspectRatio: 1, backgroundColor: colors.surfaceLow },
  offBadge: { position: 'absolute', top: 6, left: 6, backgroundColor: colors.success, borderRadius: radius.sm, paddingHorizontal: 5, paddingVertical: 2 },
  maker: { position: 'absolute', left: 6, bottom: 6 },
  soldOut: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(11,28,48,0.45)', alignItems: 'center', justifyContent: 'center' },
});
