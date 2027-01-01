import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { Link, useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, FlatList, Platform, Pressable, ScrollView, Share, StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Price } from '@/components/Price';
import { ProductRail } from '@/components/ProductCard';
import { Sheet } from '@/components/Sheet';
import { SizeChartTable } from '@/components/SizeChart';
import { BackBar, CartButton, HeaderIcon } from '@/components/TopBar';
import { Button, Card, Chip, ErrorState, Icon, Loading, RatingPill, SectionHeader, T } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { findVariant } from '@/lib/cartLogic';
import { plainText, shortDate } from '@/lib/format';
import { useMoney } from '@/lib/hooks';
import type { ProductDetail, TailorCard } from '@/lib/types';
import { perUnit } from '@/lib/units';
import { useAuth } from '@/store/auth';
import { useCart } from '@/store/cart';
import { colors, fonts, radius, space } from '@/theme';

export default function ProductScreen() {
  const { slug, v } = useLocalSearchParams<{ slug: string; v?: string }>();
  const q = useQuery({ queryKey: ['product', slug], queryFn: () => api.product(slug).then((r) => r.data) });
  return (
    <View style={{ flex: 1 }}>
      <BackBar
        title={q.data?.name}
        right={<><SearchIcon /><CartButton /></>}
      />
      {q.isPending ? <Loading /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : <ProductBody p={q.data} variantId={Number(v) || null} />}
    </View>
  );
}

function SearchIcon() {
  const router = useRouter();
  return <HeaderIcon icon="search" label="Search" onPress={() => router.push('/search')} />;
}

function ProductBody({ p, variantId }: { p: ProductDetail; variantId: number | null }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const money = useMoney();
  const add = useCart((s) => s.add);
  const user = useAuth((s) => s.user);

  // A scanned QR code can name the size and colour.
  const firstInStock = p.variants.find((v) => v.id === variantId) ?? p.variants.find((v) => v.stock > 0);
  const [size, setSize] = useState<string | null>(firstInStock?.size ?? p.sizes[0] ?? null);
  const [color, setColor] = useState<string | null>(firstInStock?.color ?? p.colors[0]?.name ?? null);
  const [options, setOptions] = useState<Record<string, string>>(() => Object.fromEntries(Object.entries(p.options).map(([k, v]) => [k, v[0]])));
  const minQty = Math.max(1, p.min_order_qty ?? 1);
  const tiers = p.bulk_prices ?? [];
  const [qty, setQty] = useState(minQty);
  const [chatting, setChatting] = useState(false);
  const [slide, setSlide] = useState(0);
  const [chartOpen, setChartOpen] = useState(false);
  const [tailor, setTailor] = useState<TailorCard | null>(null);
  const [tailorOpen, setTailorOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);

  const hasVariants = p.variants.length > 0;
  const variant = hasVariants ? findVariant(p.variants, size, color) : undefined;
  const stock = hasVariants ? variant?.stock ?? 0 : p.stock;
  const basePrice = variant?.price ?? p.price;
  const tier = [...tiers].reverse().find((t) => qty >= t.min_qty);
  // Same rule as the website: the bulk discount applies to the chosen size/colour's price too.
  const price = tier && p.price > 0 ? Math.round(Math.min(basePrice, (basePrice * tier.price) / p.price) * 100) / 100 : basePrice;
  const per = perUnit(p.unit, p.sizes.length > 0);
  const soldOut = stock < 1;
  const sizeAvailable = (s: string) => p.variants.some((v) => v.size === s && v.stock > 0 && (!color || !v.color || v.color === color));
  const colorAvailable = (c: string) => p.variants.some((v) => v.color === c && v.stock > 0 && (!size || !v.size || v.size === size));

  // Keep the size valid when the colour changes.
  const pickColor = (c: string) => {
    setColor(c);
    const fits = p.variants.some((v) => v.size === size && v.color === c && v.stock > 0);
    if (hasVariants && size && !fits) {
      const alt = p.variants.find((v) => v.stock > 0 && v.color === c);
      if (alt?.size) setSize(alt.size);
    }
  };

  const addToCart = (buyNow: boolean) => {
    if (hasVariants && !variant) return Alert.alert('Choose a size and colour', 'Please pick an option that is in stock.');
    if (soldOut) return;
    if (qty < minQty) return Alert.alert('Minimum order', `The minimum order for this product is ${minQty}.`);
    add({
      product_id: p.id,
      variant_id: variant?.id ?? null,
      qty,
      options: { ...options, ...(tailor ? { Tailor: tailor.shop_name } : {}) },
      tailor_id: tailor?.id ?? null,
      name: p.name,
      slug: p.slug,
      image: p.image,
      price,
      compare_price: p.compare_price,
      label: variant?.label || null,
      store: p.store?.name ?? null,
    });
    if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    if (buyNow) router.push('/checkout');
    else Alert.alert('Added to cart', `${p.name}${variant ? ` (${variant.label})` : ''}`, [{ text: 'Keep shopping' }, { text: 'Go to cart', onPress: () => router.push('/cart') }]);
  };

  const rating5 = [5, 4, 3, 2, 1].map((r) => ({ r, n: Number(p.rating_counts[r] ?? 0) }));
  const maxCount = Math.max(1, ...rating5.map((x) => x.n));
  const cat = p.category;
  const catRows: [string, string][] = cat?.main_category
    ? [['Category', cat.main_category.name], ...(cat.subcategory ? [['Sub-category', cat.subcategory.name] as [string, string]] : [])]
    : [];
  const crumbs = cat?.main_category ? [cat.main_category, ...(cat.subcategory ? [cat.subcategory] : [])] : cat ? [{ name: cat.name, slug: cat.slug }] : [];
  const specs = [...catRows, ...(p.unit_name ? [['Unit', p.unit_name] as [string, string]] : []), ...Object.entries(p.specs ?? {}), ...(p.attributes ?? []).map((a) => [a.label, a.value] as [string, string])];

  const chat = async () => {
    if (!p.store) return;
    if (!user) return router.push({ pathname: '/login', params: { next: `/product/${p.slug}` } });
    setChatting(true);
    try {
      const r = await api.startChat(p.store.slug, { product_id: p.id });
      router.push({ pathname: '/messages/[id]', params: { id: String(r.data.id) } });
    } catch (e) {
      Alert.alert('Could not open the chat', e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setChatting(false);
    }
  };

  return (
    <>
      <ScrollView contentContainerStyle={{ paddingBottom: 110 + insets.bottom }}>
        <View style={{ backgroundColor: colors.surface }}>
          <FlatList
            horizontal
            pagingEnabled
            data={p.gallery}
            keyExtractor={(u, i) => u + i}
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={(e) => setSlide(Math.round(e.nativeEvent.contentOffset.x / width))}
            renderItem={({ item }) => <Image source={item} style={{ width, height: width }} contentFit="cover" transition={150} />}
          />
          <View style={st.galleryTools}>
            <Pressable style={st.round} accessibilityLabel="Share" onPress={() => Share.share({ message: `${p.name} on CrazyShoppe: ${p.web_url}`, url: p.web_url })}>
              <Icon name="share" size={20} />
            </Pressable>
          </View>
          {p.store?.is_verified ? <View style={st.assured}><Icon name="verified" size={14} color={colors.onGold} /><T v="labelSm" color={colors.onGold}>Verified Maker</T></View> : null}
          {p.gallery.length > 1 ? (
            <View style={st.dots}>{p.gallery.map((_, i) => <View key={i} style={[st.dot, i === slide && st.dotOn]} />)}</View>
          ) : null}
        </View>

        <View style={st.block}>
          {p.store ? (
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 }}>
                <Link href={{ pathname: '/store/[slug]', params: { slug: p.store.slug } }}>
                  <T v="labelMd" color={colors.primary}>{p.store.name} ›</T>
                </Link>
                {p.store.is_manufacturer ? <View style={st.mfr}><T v="labelSm" color={colors.onPrimary}>Manufacturer</T></View> : null}
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <RatingPill rating={p.rating} />
                {p.reviews_count ? <T v="bodySm" color={colors.onSurfaceVariant}>{p.reviews_count} ratings</T> : null}
              </View>
            </View>
          ) : null}
          {crumbs.length ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
              {crumbs.map((c, i) => (
                <View key={c.slug} style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
                  {i > 0 ? <Icon name="chevron_right" size={14} color={colors.outline} /> : null}
                  <Pressable onPress={() => router.push({ pathname: '/explore', params: { category: c.slug } })} hitSlop={6}>
                    <T v="labelMd" color={colors.primary}>{c.name}</T>
                  </Pressable>
                </View>
              ))}
            </View>
          ) : null}
          <T v="titleLg">{p.name}</T>
          <Price price={price} compare={p.compare_price} percent={p.discount_percent} per={per} size="lg" />
          {p.compare_price && p.compare_price > price ? <T v="bodySm" color={colors.success}>You save {money(p.compare_price - price)}</T> : null}
          {p.badge ? <View style={st.badge}><T v="labelSm" color={colors.tertiary}>{p.badge}</T></View> : null}
          {minQty > 1 ? <T v="labelMd" color={colors.secondary}>Minimum order: {minQty} {(per && p.unit_name?.replace(/ \(.*/, '').toLowerCase()) || 'pieces'}</T> : null}
          <T v="bodySm" color={soldOut ? colors.error : stock <= 5 ? colors.warning : colors.success}>
            {soldOut ? 'Sold out' : stock <= 5 ? `Hurry, only ${stock} left` : 'In stock'}
          </T>
        </View>

        {p.colors.length ? (
          <View style={st.block}>
            <View style={st.rowBetween}><T v="titleSm">Colour</T><T v="bodySm" color={colors.primary}>{color}</T></View>
            <View style={st.wrap}>
              {p.colors.map((c) => {
                const ok = colorAvailable(c.name);
                return (
                  <Pressable key={c.name} onPress={() => pickColor(c.name)} style={[st.swatchBtn, color === c.name && st.selected, !ok && { opacity: 0.4 }]} accessibilityLabel={c.name}>
                    <View style={[st.swatch, { backgroundColor: c.hex || '#ddd' }]} />
                    <T v="labelMd">{c.name}</T>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}

        {p.sizes.length ? (
          <View style={st.block}>
            <View style={st.rowBetween}>
              <T v="titleSm">Size</T>
              {p.size_chart ? <Pressable onPress={() => setChartOpen(true)}><T v="labelMd" color={colors.primary}>Size chart</T></Pressable> : null}
            </View>
            <View style={st.wrap}>
              {p.sizes.map((s) => {
                const ok = sizeAvailable(s);
                return (
                  <Pressable key={s} disabled={!ok} onPress={() => setSize(s)} style={[st.sizeBtn, size === s && st.selected, !ok && st.sizeOff]}>
                    <T v="labelLg" color={!ok ? colors.outline : size === s ? colors.primary : colors.onSurface} style={!ok ? { textDecorationLine: 'line-through' } : undefined}>{s}</T>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}

        {Object.entries(p.options).map(([name, values]) => (
          <View key={name} style={st.block}>
            <T v="titleSm">{name}</T>
            <View style={st.wrap}>{values.map((v) => <Chip key={v} label={v} active={options[name] === v} onPress={() => setOptions({ ...options, [name]: v })} />)}</View>
          </View>
        ))}

        {p.is_bespoke ? (
          <View style={st.block}>
            <T v="titleSm">Your tailor</T>
            <Pressable style={st.tailorPick} onPress={() => setTailorOpen(true)}>
              <Icon name="content_cut" color={colors.primary} />
              <View style={{ flex: 1 }}>
                <T v="labelLg">{tailor ? tailor.shop_name : 'Choose a tailor (optional)'}</T>
                <T v="bodySm" color={colors.onSurfaceVariant}>{tailor ? `${tailor.city ?? ''} · ${tailor.turnaround_days} days` : 'Or let the maker stitch it for you'}</T>
              </View>
              <Icon name="chevron_right" color={colors.outline} />
            </Pressable>
            <T v="bodySm" color={colors.onSurfaceVariant}>You’ll add your measurements at checkout.</T>
          </View>
        ) : null}

        {tiers.length ? (
          <View style={st.block}>
            <T v="titleSm">Bulk prices</T>
            <View style={st.tierRow}><T v="labelMd" color={colors.onSurfaceVariant} style={{ flex: 1 }}>Quantity</T><T v="labelMd" color={colors.onSurfaceVariant}>Price per {per ?? 'piece'}</T></View>
            <View style={[st.tierRow, !tier && st.tierOn]}><T v="bodyMd" style={{ flex: 1 }}>{minQty}{tiers[0] ? `–${tiers[0].min_qty - 1}` : '+'}</T><T v="labelLg">{money(p.price)}</T></View>
            {tiers.map((t, i) => (
              <View key={t.min_qty} style={[st.tierRow, tier?.min_qty === t.min_qty && st.tierOn]}>
                <T v="bodyMd" style={{ flex: 1 }}>{t.min_qty}{tiers[i + 1] ? `–${tiers[i + 1].min_qty - 1}` : '+'}</T>
                <T v="labelLg" color={colors.success}>{money(t.price)}</T>
              </View>
            ))}
          </View>
        ) : null}

        <View style={[st.block, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }]}>
          <View>
            <T v="titleSm">Quantity</T>
            {tier ? <T v="bodySm" color={colors.success}>Bulk price {money(price)} each</T> : null}
          </View>
          <View style={st.stepper}>
            <Pressable style={st.stepBtn} onPress={() => setQty(Math.max(minQty, qty - 1))} accessibilityLabel="Decrease quantity"><Icon name="remove" size={18} /></Pressable>
            <TextInput
              value={String(qty)}
              onChangeText={(v) => setQty(Math.min(Math.max(1, stock), Number(v.replace(/\D+/g, '')) || 0))}
              onBlur={() => setQty((q) => Math.min(Math.max(1, stock), Math.max(minQty, q)))}
              keyboardType="number-pad"
              style={st.qtyInput}
              accessibilityLabel="Quantity"
            />
            <Pressable style={st.stepBtn} onPress={() => setQty(Math.min(Math.max(1, stock), qty + 1))} accessibilityLabel="Increase quantity"><Icon name="add" size={18} /></Pressable>
          </View>
        </View>

        {p.store ? (
          <View style={st.block}>
            <Button kind="outline" small icon="chat" title={p.store.is_manufacturer ? 'Ask the manufacturer' : 'Chat with the seller'} loading={chatting} onPress={chat} />
          </View>
        ) : null}

        {p.can_try_on || p.is_bespoke ? (
          <View style={[st.block, { flexDirection: 'row', gap: 8 }]}>
            {p.can_try_on ? <Button kind="outline" small icon="view_in_ar" title="Try it on" style={{ flex: 1 }} onPress={() => router.push({ pathname: '/try-on/[slug]', params: { slug: p.slug, image: p.image, name: p.name } })} /> : null}
            <Button kind="outline" small icon="content_cut" title="Custom tailoring" style={{ flex: 1 }} onPress={() => router.push('/studio')} />
          </View>
        ) : null}

        <View style={st.block}>
          <View style={st.infoRow}><Icon name="local_shipping" size={20} color={colors.primary} /><T v="bodyMd" style={{ flex: 1 }}>{p.shipping_label}</T></View>
          {p.shipping_note ? <View style={st.infoRow}><Icon name="schedule" size={20} color={colors.primary} /><T v="bodyMd" style={{ flex: 1 }}>{p.shipping_note}</T></View> : null}
          {p.local_pickup ? <View style={st.infoRow}><Icon name="storefront" size={20} color={colors.primary} /><T v="bodyMd">Local pickup available</T></View> : null}
          <View style={st.infoRow}><Icon name="lock" size={20} color={colors.primary} /><T v="bodyMd">Safe & secure payments</T></View>
        </View>

        {p.offers.length ? (
          <View style={st.block}>
            <T v="titleSm">Available offers</T>
            {p.offers.map((o) => (
              <View key={o.code} style={st.infoRow}>
                <Icon name="local_offer" size={18} color={colors.success} />
                <T v="bodyMd" style={{ flex: 1 }}><T v="labelLg">{o.code}</T> · {o.description}{o.min_total ? ` (on orders above ${money(o.min_total)})` : ''}</T>
              </View>
            ))}
          </View>
        ) : null}

        {p.description ? (
          <View style={st.block}>
            <T v="titleSm">Description</T>
            <T v="bodyMd" color={colors.onSurfaceVariant}>{plainText(p.description)}</T>
          </View>
        ) : null}

        {specs.length ? (
          <View style={st.block}>
            <T v="titleSm">Specifications</T>
            {specs.map(([k, v]) => (
              <View key={k} style={st.specRow}><T v="bodyMd" color={colors.onSurfaceVariant} style={{ width: 120 }}>{k}</T><T v="bodyMd" style={{ flex: 1 }}>{String(v)}</T></View>
            ))}
          </View>
        ) : null}

        <View style={st.block}>
          <View style={st.rowBetween}>
            <T v="titleSm">Ratings & reviews</T>
            {p.can_review ? <Pressable onPress={() => setReviewOpen(true)}><T v="labelMd" color={colors.primary}>Write a review</T></Pressable> : null}
          </View>
          {p.reviews_count ? (
            <View style={{ flexDirection: 'row', gap: 16, alignItems: 'center' }}>
              <View style={{ alignItems: 'center' }}>
                <T v="displayLg">{p.rating.toFixed(1)}★</T>
                <T v="bodySm" color={colors.onSurfaceVariant}>{p.reviews_count} ratings</T>
              </View>
              <View style={{ flex: 1, gap: 3 }}>
                {rating5.map(({ r, n }) => (
                  <View key={r} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <T v="labelSm" style={{ width: 18 }}>{r}★</T>
                    <View style={st.track}><View style={[st.fill, { width: `${(n / maxCount) * 100}%`, backgroundColor: r >= 3 ? colors.success : r === 2 ? colors.warning : colors.error }]} /></View>
                    <T v="labelSm" color={colors.onSurfaceVariant} style={{ width: 24 }}>{n}</T>
                  </View>
                ))}
              </View>
            </View>
          ) : <T v="bodyMd" color={colors.onSurfaceVariant}>No reviews yet.</T>}
          {p.reviews.map((r) => (
            <Card key={r.id} style={{ gap: 4 }}>
              <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}><RatingPill rating={r.rating} small /><T v="labelMd">{r.user}</T><T v="bodySm" color={colors.onSurfaceVariant}>{shortDate(r.date)}</T></View>
              {r.comment ? <T v="bodyMd">{r.comment}</T> : null}
            </Card>
          ))}
        </View>

        {p.related.length ? <><SectionHeader title="Similar Products" /><ProductRail products={p.related} /></> : null}
        {p.from_store.length ? <><SectionHeader title={`More from ${p.store?.name ?? 'this maker'}`} /><ProductRail products={p.from_store} /></> : null}
      </ScrollView>

      <View style={[st.dock, { paddingBottom: insets.bottom + 8 }]}>
        <Button kind="outline" icon="shopping_cart" title="Add to Cart" style={{ flex: 1 }} disabled={soldOut} onPress={() => addToCart(false)} />
        <Button kind="buy" icon="bolt" title={soldOut ? 'Sold Out' : 'Buy Now'} style={{ flex: 1 }} disabled={soldOut} onPress={() => addToCart(true)} />
      </View>

      {p.size_chart ? (
        <Sheet visible={chartOpen} onClose={() => setChartOpen(false)} title="Size chart"><SizeChartTable chart={p.size_chart} /></Sheet>
      ) : null}
      {p.is_bespoke ? <TailorPicker visible={tailorOpen} onClose={() => setTailorOpen(false)} value={tailor} onPick={(t) => { setTailor(t); setTailorOpen(false); }} /> : null}
      <ReviewSheet visible={reviewOpen} onClose={() => setReviewOpen(false)} slug={p.slug} signedIn={!!user} />
    </>
  );
}

function TailorPicker({ visible, onClose, value, onPick }: { visible: boolean; onClose: () => void; value: TailorCard | null; onPick: (t: TailorCard | null) => void }) {
  const money = useMoney();
  const q = useQuery({ queryKey: ['tailors', 'studio'], queryFn: () => api.tailors({ studio: true }), enabled: visible });
  return (
    <Sheet visible={visible} onClose={onClose} title="Pick your tailor">
      <Pressable style={[st.tailorPick, !value && st.selected]} onPress={() => onPick(null)}>
        <Icon name="storefront" color={colors.primary} />
        <View style={{ flex: 1 }}><T v="labelLg">No preference</T><T v="bodySm" color={colors.onSurfaceVariant}>The maker stitches it for you</T></View>
      </Pressable>
      {q.isPending ? <Loading /> : (q.data?.data ?? []).map((t) => (
        <Pressable key={t.id} style={[st.tailorPick, value?.id === t.id && st.selected]} onPress={() => onPick(t)}>
          <View style={st.avatar}>{t.photo ? <Image source={t.photo} style={{ width: 44, height: 44 }} /> : <T v="labelMd" color={colors.primary}>{t.initials}</T>}</View>
          <View style={{ flex: 1, gap: 2 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><T v="labelLg">{t.shop_name}</T>{t.is_verified ? <Icon name="verified" size={14} color={colors.primary} /> : null}</View>
            <T v="bodySm" color={colors.onSurfaceVariant}>{[t.city, `${t.turnaround_days} days`, t.starting_price ? `from ${money(t.starting_price)}` : null].filter(Boolean).join(' · ')}</T>
          </View>
          <RatingPill rating={t.rating} small />
        </Pressable>
      ))}
    </Sheet>
  );
}

function ReviewSheet({ visible, onClose, slug, signedIn }: { visible: boolean; onClose: () => void; slug: string; signedIn: boolean }) {
  const qc = useQueryClient();
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const m = useMutation({
    mutationFn: () => api.review(slug, rating, comment),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ['product', slug] });
      onClose();
      Alert.alert(r.message);
    },
    onError: (e) => Alert.alert('Could not post review', e instanceof ApiError ? e.message : 'Please try again.'),
  });
  const stars = useMemo(() => [1, 2, 3, 4, 5], []);
  if (!signedIn) return null;
  return (
    <Sheet visible={visible} onClose={onClose} title="Rate this product" footer={<Button title="Submit review" style={{ flex: 1 }} loading={m.isPending} onPress={() => m.mutate()} />}>
      <View style={{ flexDirection: 'row', gap: 8, justifyContent: 'center' }}>
        {stars.map((s) => <Pressable key={s} onPress={() => setRating(s)} accessibilityLabel={`${s} stars`}><Icon name={s <= rating ? 'star' : 'star_border'} size={36} color={colors.gold} /></Pressable>)}
      </View>
      <TextInput value={comment} onChangeText={setComment} placeholder="What did you like or dislike?" multiline style={st.textarea} placeholderTextColor={colors.outline} />
    </Sheet>
  );
}

const st = StyleSheet.create({
  block: { backgroundColor: colors.surface, paddingHorizontal: space.page, paddingVertical: space.md, gap: 10, marginTop: space.sm },
  galleryTools: { position: 'absolute', top: 12, right: 12, gap: 8 },
  round: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.outlineVariant, alignItems: 'center', justifyContent: 'center' },
  assured: { position: 'absolute', left: 12, bottom: 30, flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.gold, borderRadius: radius.sm, paddingHorizontal: 8, paddingVertical: 3 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, paddingVertical: 10 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.outlineVariant },
  dotOn: { width: 18, backgroundColor: colors.primary },
  badge: { alignSelf: 'flex-start', backgroundColor: '#FFE9DF', borderRadius: radius.sm, paddingHorizontal: 6, paddingVertical: 2 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  swatchBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 8, borderRadius: radius.md, borderWidth: 1, borderColor: colors.outlineVariant },
  swatch: { width: 18, height: 18, borderRadius: 9, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.outline },
  selected: { borderColor: colors.primary, borderWidth: 2, backgroundColor: colors.surfaceLow },
  sizeBtn: { minWidth: 52, paddingHorizontal: 12, paddingVertical: 10, borderRadius: radius.md, borderWidth: 1, borderColor: colors.outlineVariant, alignItems: 'center' },
  sizeOff: { backgroundColor: colors.background, borderStyle: 'dashed' },
  stepper: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: colors.outlineVariant, borderRadius: radius.md, overflow: 'hidden' },
  stepBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceLow },
  qtyInput: { minWidth: 48, height: 36, textAlign: 'center', fontFamily: fonts.semibold, fontSize: 15, color: colors.onSurface, paddingHorizontal: 4 },
  tierRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, paddingHorizontal: 10, borderRadius: radius.sm },
  tierOn: { backgroundColor: colors.successContainer },
  mfr: { backgroundColor: colors.secondary, borderRadius: radius.sm, paddingHorizontal: 6, paddingVertical: 2 },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  specRow: { flexDirection: 'row', gap: 8, paddingVertical: 4, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.outlineVariant },
  track: { flex: 1, height: 6, borderRadius: 3, backgroundColor: colors.surfaceContainer, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
  dock: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', gap: space.sm, paddingHorizontal: space.page, paddingTop: 8, backgroundColor: colors.surface, borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.outlineVariant },
  tailorPick: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: radius.md, borderWidth: 1, borderColor: colors.outlineVariant },
  avatar: { width: 44, height: 44, borderRadius: 22, overflow: 'hidden', backgroundColor: colors.surfaceContainer, alignItems: 'center', justifyContent: 'center' },
  textarea: { minHeight: 100, borderWidth: 1, borderColor: colors.outlineVariant, borderRadius: radius.md, padding: 12, fontFamily: fonts.body, fontSize: 15, textAlignVertical: 'top', color: colors.onSurface },
});
