import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { ProductCodes, ScanField } from '@/components/Codes';
import { Check, FilePick, FormError, Options, Section } from '@/components/FormBits';
import { PriceHelp } from '@/components/PriceHelp';
import { SellerGate, StatusPill } from '@/components/SellerBits';
import { BackBar } from '@/components/TopBar';
import { Button, Chip, ErrorState, Field, Icon, Loading, T } from '@/components/ui';
import { api, ApiError, type PickedFile } from '@/lib/api';
import type { ProductFormMeta, SellerProductDetail } from '@/lib/types';
import { planMode } from '@/lib/plans';
import { perUnit, suggestedSizes, wrongSizes, type FormCategory } from '@/lib/units';
import { useScanned } from '@/store/scanned';
import { colors, fonts, radius, space } from '@/theme';

export default function SellerProductScreen() {
  return (
    <SellerGate>
      <ProductScreen />
    </SellerGate>
  );
}

function ProductScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const isNew = !id || id === 'new';
  const meta = useQuery({ queryKey: ['seller-product-form'], queryFn: api.sellerProductForm, staleTime: 5 * 60_000 });
  const product = useQuery({ queryKey: ['seller-product', id], queryFn: () => api.sellerProduct(id!), enabled: !isNew });
  const loading = meta.isPending || (!isNew && product.isPending);
  const error = meta.error || product.error;
  return (
    <View style={{ flex: 1 }}>
      <BackBar title={isNew ? 'Add product' : 'Edit product'} />
      {loading ? <Loading /> : error ? <ErrorState error={error} onRetry={() => { meta.refetch(); product.refetch(); }} /> : (
        <ProductForm key={product.data?.data.id ?? 'new'} meta={meta.data!} initial={isNew ? null : product.data!.data} />
      )}
    </View>
  );
}

type Row = { key: string; [k: string]: string | number | null | undefined };
let seq = 0;
const nextKey = () => `r${++seq}`;
const variantRows = (p: SellerProductDetail | null): Row[] => (p?.variants ?? []).map((v) => ({ key: nextKey(), id: v.id ?? null, size: v.size ?? '', color: v.color ?? '', color_hex: v.color_hex ?? '', sku: v.sku ?? '', barcode: v.barcode ?? '', price: v.price != null ? String(v.price) : '', stock: String(v.stock) }));
const numOrUndef = (v: string) => (v.trim() === '' ? undefined : v.trim());

function ProductForm({ meta, initial }: { meta: ProductFormMeta; initial: SellerProductDetail | null }) {
  const router = useRouter();
  const qc = useQueryClient();
  const [f, setF] = useState({
    name: initial?.name ?? '',
    category_id: initial?.category_id ?? null as number | null,
    unit: initial?.unit ?? meta.categories.find((c) => c.id === initial?.category_id)?.default_unit ?? null as string | null,
    description: (initial?.description ?? '').replace(/<[^>]+>/g, ''),
    price: initial ? String(initial.price) : '',
    compare_price: initial?.compare_price != null ? String(initial.compare_price) : '',
    stock: initial ? String(initial.stock) : '10',
    low_stock_threshold: initial ? String(initial.low_stock_threshold) : '5',
    sku: initial?.sku ?? '',
    barcode: initial?.barcode ?? '',
    shipping_type: initial?.shipping_type ?? 'default',
    shipping_charge: initial?.shipping_charge ? String(initial.shipping_charge) : '',
    shipping_charge_extra: initial?.shipping_charge_extra != null ? String(initial.shipping_charge_extra) : '',
    shipping_note: initial?.shipping_note ?? '',
    local_pickup: initial?.local_pickup ?? false,
    size_chart_id: initial?.size_chart_id ?? null as number | null,
    min_order_qty: initial?.min_order_qty ? String(initial.min_order_qty) : '',
  });
  const [image, setImage] = useState<PickedFile | null>(null);
  const [gallery, setGallery] = useState<PickedFile[]>([]);
  const [removeGallery, setRemoveGallery] = useState<string[]>([]);
  const [variants, setVariants] = useState<Row[]>(() => variantRows(initial));
  const [specs, setSpecs] = useState<Row[]>(() => (initial?.specs ?? []).map((s) => ({ key: nextKey(), title: s.title, value: s.value })));
  const [tiers, setTiers] = useState<Row[]>(() => (initial?.bulk_prices ?? []).map((t) => ({ key: nextKey(), min_qty: String(t.min_qty), price: String(t.price) })));
  const [attrs, setAttrs] = useState<Record<string, string>>(() => Object.fromEntries(Object.entries(initial?.attributes ?? {}).map(([k, v]) => [k, typeof v === 'boolean' ? (v ? '1' : '0') : String(v)])));
  const [variantCodes, setVariantCodes] = useState(false);
  const [catOpen, setCatOpen] = useState(!initial);
  const set = (k: keyof typeof f) => (v: string) => setF({ ...f, [k]: v });
  const category = meta.categories.find((c) => c.id === f.category_id) ?? null;
  const variantMode = category?.variants ?? 'size_color';
  const sameCategory = !!initial && f.category_id === initial.category_id;
  const categoryUnits = category?.units ?? [];
  // A saved unit that the category no longer lists can stay on its product.
  const units = sameCategory && initial.unit && categoryUnits.length && !categoryUnits.some((u) => u.key === initial.unit) ? [{ key: initial.unit, name: initial.unit }, ...categoryUnits] : categoryUnits;
  const savedSizes = sameCategory ? initial.variants.map((v) => v.size ?? '').filter(Boolean) : [];
  const sizes = variantMode === 'color' || variantMode === 'none' ? [] : variants.map((v) => String(v.size ?? '')).filter((s) => s.trim());
  const badSizes = wrongSizes(category, sizes, savedSizes);
  const moreSizes = variantMode === 'color' || variantMode === 'none' ? [] : suggestedSizes(category, sizes).slice(0, 14);
  const per = perUnit(f.unit, sizes.length > 0);
  const usesVariants = variants.some((v) => v.size || v.color);
  const keptGallery = (initial?.gallery ?? []).filter((g) => !removeGallery.includes(g.path));

  const knowsCodes = initial?.barcode !== undefined;
  const values = (action: 'publish' | 'draft') => ({
    action,
    name: f.name.trim(),
    category_id: f.category_id,
    unit: f.unit ?? undefined,
    description: f.description.trim() || undefined,
    price: f.price.trim(),
    compare_price: numOrUndef(f.compare_price),
    stock: usesVariants ? undefined : f.stock || '0',
    low_stock_threshold: numOrUndef(f.low_stock_threshold),
    sku: f.sku.trim() || undefined,
    // Left out when this website doesn't show barcodes in the app yet, so that saving doesn't empty them.
    barcode: knowsCodes || f.barcode.trim() ? f.barcode.trim() : undefined,
    shipping_type: f.shipping_type,
    shipping_charge: f.shipping_type === 'fixed' ? f.shipping_charge : undefined,
    shipping_charge_extra: f.shipping_type === 'fixed' ? numOrUndef(f.shipping_charge_extra) : undefined,
    shipping_note: f.shipping_note.trim() || undefined,
    local_pickup: f.local_pickup,
    size_chart_id: f.size_chart_id ?? undefined,
    min_order_qty: numOrUndef(f.min_order_qty),
    image: image ?? undefined,
    gallery: gallery.length ? gallery : undefined,
    remove_gallery: removeGallery.length ? removeGallery : undefined,
    variants: variants.filter((v) => v.size || v.color).map((v) => ({ id: v.id ?? undefined, size: v.size || undefined, color: v.color || undefined, color_hex: v.color_hex || undefined, sku: v.sku || undefined, barcode: knowsCodes ? String(v.barcode ?? '').trim() : undefined, price: v.price || undefined, stock: v.stock || '0' })),
    spec_titles: specs.map((s) => s.title ?? ''),
    spec_values: specs.map((s) => s.value ?? ''),
    bulk_min_qty: tiers.map((t) => t.min_qty ?? ''),
    bulk_price: tiers.map((t) => t.price ?? ''),
    attributes: Object.keys(attrs).length ? attrs : undefined,
  });

  const save = useMutation({
    mutationFn: (action: 'publish' | 'draft') => api.sellerSaveProduct(initial?.id ?? null, values(action)),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ['seller-products'] });
      qc.invalidateQueries({ queryKey: ['seller-dashboard'] });
      qc.setQueryData(['seller-product', String(r.data.id)], { data: r.data });
      Alert.alert(r.message, r.data.status === 'pending' ? 'The marketplace team will check it before it goes live.' : r.data.status === 'active' ? 'Shoppers can see it now.' : undefined);
      if (!initial) router.replace({ pathname: '/seller/products/[id]', params: { id: String(r.data.id) } });
      else {
        setImage(null);
        setGallery([]);
        setRemoveGallery([]);
        // New sizes have their number and barcode now; saving again must not add them a second time.
        setVariants(variantRows(r.data));
        setF((x) => ({ ...x, barcode: r.data.barcode ?? '' }));
      }
    },
  });
  const remove = useMutation({
    mutationFn: () => api.sellerDeleteProduct(initial!.id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['seller-products'] });
      router.back();
    },
  });
  const err = save.error instanceof ApiError ? save.error : null;
  const atLimit = !initial && !!meta.product_limit && meta.products_count >= meta.product_limit;
  const ready = !!f.name.trim() && !!f.category_id && !!f.price.trim() && (!!initial?.image || !!image) && !atLimit && !badSizes.length;

  const pickCategory = (c: FormCategory) => {
    // Another category brings its own usual unit. The product's own category brings back the saved one.
    if (c.id !== f.category_id) setF({ ...f, category_id: c.id, unit: (c.id === initial?.category_id && initial.unit) || c.default_unit || null });
    setCatOpen(false);
    if (c.variants === 'none') setVariants([]);
  };
  // Fills the first row that has no size yet, otherwise adds a row.
  const addSize = (size: string) => {
    const empty = variants.findIndex((v) => !String(v.size ?? '').trim());
    setVariants(empty >= 0 ? variants.map((v, i) => (i === empty ? { ...v, size } : v)) : [...variants, { key: nextKey(), id: null, size, color: '', color_hex: '', sku: '', price: '', stock: '' }]);
  };

  // A barcode that the scan screen read for this form.
  useEffect(() => useScanned.subscribe(({ field, code, clear }) => {
    if (!field || !code) return;
    clear();
    if (field === 'barcode') setF((x) => ({ ...x, barcode: code }));
    else setVariants((rows) => rows.map((v) => (`barcode:${v.key}` === field ? { ...v, barcode: code } : v)));
  }), []);

  const sorted = useMemo(() => [...meta.categories].sort((a, b) => a.name.localeCompare(b.name)), [meta.categories]);

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: space.page, gap: space.md, paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
        {initial ? (
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
            <StatusPill status={initial.status} label={initial.status === 'active' ? 'Live' : initial.status === 'pending' ? 'In review' : undefined} />
            <T v="bodySm" color={colors.onSurfaceVariant}>{initial.units_sold} sold</T>
            {initial.status === 'active' ? (
              <Pressable onPress={() => router.push({ pathname: '/product/[slug]', params: { slug: initial.slug } })} style={{ marginLeft: 'auto' }}><T v="labelLg" color={colors.primary}>View in shop</T></Pressable>
            ) : null}
          </View>
        ) : null}
        {atLimit ? <Section title="Product limit reached" icon="block"><T v="bodyMd" color={colors.error}>Your plan allows {meta.product_limit} products.{planMode !== 'off' ? ' Choose a bigger plan to add more.' : ''}</T>{planMode !== 'off' ? <Button small title="See plans" icon="workspace_premium" onPress={() => router.push('/seller/plan')} /> : null}</Section> : null}

        <Section title="Photos" icon="photo_library" sub="A clear main photo on a plain background sells best. Add up to 8 more.">
          <FilePick label="Main photo" value={image} onChange={setImage} pdf={false} existing={initial?.image ?? null} error={err?.field('image')} hint="Square photos look best" />
          <View style={st.gallery}>
            {keptGallery.map((g) => (
              <View key={g.path} style={st.galleryItem}>
                <Image source={g.url} style={st.galleryImg} />
                <Pressable style={st.galleryX} onPress={() => setRemoveGallery([...removeGallery, g.path])} accessibilityLabel="Remove photo"><Icon name="close" size={14} color="#fff" /></Pressable>
              </View>
            ))}
            {gallery.map((g, i) => (
              <View key={g.uri} style={st.galleryItem}>
                <Image source={g.uri} style={st.galleryImg} />
                <Pressable style={st.galleryX} onPress={() => setGallery(gallery.filter((_, j) => j !== i))} accessibilityLabel="Remove photo"><Icon name="close" size={14} color="#fff" /></Pressable>
              </View>
            ))}
          </View>
          {keptGallery.length + gallery.length < 8 ? (
            <FilePick label="Add more photos" value={null} onChange={(p) => p && setGallery([...gallery, p])} pdf={false} error={err?.field('gallery')} />
          ) : null}
        </Section>

        <Section title="Details" icon="edit_note">
          <Field label="Product name" value={f.name} onChangeText={set('name')} error={err?.field('name')} />
          <View style={{ gap: 6 }}>
            <T v="labelMd" color={colors.onSurfaceVariant}>Category</T>
            <Pressable style={[st.select, err?.field('category_id') ? { borderColor: colors.error } : null]} onPress={() => setCatOpen(!catOpen)}>
              <T v="bodyLg" color={category ? colors.onSurface : colors.outline} style={{ flex: 1 }}>{category?.name ?? 'Choose a category'}</T>
              <Icon name={catOpen ? 'expand_less' : 'expand_more'} color={colors.outline} />
            </Pressable>
            {catOpen ? (
              <ScrollView style={st.catList} nestedScrollEnabled>
                {sorted.map((c) => (
                  <Pressable key={c.id} onPress={() => pickCategory(c)} style={[st.catItem, c.id === f.category_id && { backgroundColor: colors.surfaceContainer }]}>
                    <T v="bodyMd">{c.name}</T>
                  </Pressable>
                ))}
              </ScrollView>
            ) : null}
            {err?.field('category_id') ? <T v="bodySm" color={colors.error}>{err.field('category_id')}</T> : null}
          </View>
          <Field label="Description" value={f.description} onChangeText={set('description')} multiline style={{ minHeight: 110, textAlignVertical: 'top' }} error={err?.field('description')} />
          <Field label="SKU (optional)" value={f.sku} onChangeText={set('sku')} autoCapitalize="characters" error={err?.field('sku')} />
          <ScanField field="barcode" label="Barcode (optional)" value={f.barcode} onChange={set('barcode')} error={err?.field('barcode')} />
          <T v="bodySm" color={colors.onSurfaceVariant}>Scan or type the code on the pack. Leave it empty if there is none: the product gets its own.</T>
        </Section>

        {category?.fields.length ? (
          <Section title={`${category.name} details`} icon="tune">
            {category.fields.map((fl) => (fl.type === 'select' || fl.type === 'yesno' ? (
              <Options
                key={fl.key}
                label={`${fl.label}${fl.required ? '' : ' (optional)'}`}
                value={attrs[fl.key] ?? null}
                onChange={(v) => setAttrs({ ...attrs, [fl.key]: v })}
                options={fl.type === 'yesno' ? [{ value: '1', label: 'Yes' }, { value: '0', label: 'No' }] : fl.options.map((o) => ({ value: o, label: o }))}
                error={err?.field(`attributes.${fl.key}`)}
              />
            ) : (
              <Field
                key={fl.key}
                label={`${fl.label}${fl.unit ? ` (${fl.unit})` : ''}${fl.required ? '' : ' (optional)'}`}
                value={attrs[fl.key] ?? ''}
                onChangeText={(v) => setAttrs({ ...attrs, [fl.key]: v })}
                keyboardType={fl.type === 'number' ? 'decimal-pad' : 'default'}
                error={err?.field(`attributes.${fl.key}`)}
              />
            )))}
          </Section>
        ) : null}

        <Section title="Price" icon="sell">
          {units.length ? (
            <Options label="Sold by" value={f.unit} onChange={(v) => setF({ ...f, unit: v })} options={units.map((u) => ({ value: u.key, label: u.name }))} error={err?.field('unit')} />
          ) : null}
          <View style={st.two}>
            <View style={{ flex: 1 }}><Field label={per ? `Price per ${per} (₹)` : 'Selling price (₹)'} value={f.price} onChangeText={set('price')} keyboardType="decimal-pad" error={err?.field('price')} /></View>
            <View style={{ flex: 1 }}><Field label="MRP (optional)" value={f.compare_price} onChangeText={set('compare_price')} keyboardType="decimal-pad" error={err?.field('compare_price')} /></View>
          </View>
          <PriceHelp name={f.name} categoryId={f.category_id} price={f.price} productId={initial?.id ?? null} onUse={(v) => setF({ ...f, price: String(v) })} />
          <Field label="Minimum order quantity (optional)" value={f.min_order_qty} onChangeText={set('min_order_qty')} keyboardType="number-pad" placeholder="1" error={err?.field('min_order_qty')} />
          <T v="labelMd" color={colors.onSurfaceVariant}>Bulk prices (optional)</T>
          {tiers.map((t, i) => (
            <View key={t.key} style={st.two}>
              <TextInput style={[st.cell, { flex: 1 }]} value={String(t.min_qty ?? '')} onChangeText={(v) => setTiers(tiers.map((x, j) => (j === i ? { ...x, min_qty: v.replace(/\D+/g, '') } : x)))} placeholder="From qty" keyboardType="number-pad" placeholderTextColor={colors.outline} />
              <TextInput style={[st.cell, { flex: 1 }]} value={String(t.price ?? '')} onChangeText={(v) => setTiers(tiers.map((x, j) => (j === i ? { ...x, price: v } : x)))} placeholder="₹ each" keyboardType="decimal-pad" placeholderTextColor={colors.outline} />
              <Pressable onPress={() => setTiers(tiers.filter((_, j) => j !== i))} hitSlop={8} style={st.rowX}><Icon name="delete" color={colors.outline} /></Pressable>
            </View>
          ))}
          {err?.field('bulk_price') ? <T v="bodySm" color={colors.error}>{err.field('bulk_price')}</T> : null}
          {tiers.length < 6 ? <Button small kind="ghost" icon="add" title="Add a bulk price" onPress={() => setTiers([...tiers, { key: nextKey(), min_qty: '', price: '' }])} style={{ alignSelf: 'flex-start' }} /> : null}
        </Section>

        <Section title="Stock" icon="inventory">
          {variantMode !== 'none' ? (
            <>
              <T v="bodySm" color={colors.onSurfaceVariant}>
                {variantMode === 'size' ? 'Sell this in sizes? Add each size with its stock.' : variantMode === 'color' ? 'Sell this in colours? Add each colour with its stock.' : 'Sell this in sizes or colours? Add each one with its stock.'}
              </T>
              {variants.map((v, i) => (
                <View key={v.key} style={st.variant}>
                  {variantMode !== 'color' ? <TextInput style={[st.cell, { flex: 1 }, badSizes.includes(String(v.size ?? '').trim()) && { borderColor: colors.error }]} value={String(v.size ?? '')} onChangeText={(x) => setVariants(variants.map((r, j) => (j === i ? { ...r, size: x } : r)))} placeholder="Size" placeholderTextColor={colors.outline} /> : null}
                  {variantMode !== 'size' ? <TextInput style={[st.cell, { flex: 1 }]} value={String(v.color ?? '')} onChangeText={(x) => setVariants(variants.map((r, j) => (j === i ? { ...r, color: x } : r)))} placeholder="Colour" placeholderTextColor={colors.outline} /> : null}
                  <TextInput style={[st.cell, { width: 64 }]} value={String(v.stock ?? '')} onChangeText={(x) => setVariants(variants.map((r, j) => (j === i ? { ...r, stock: x.replace(/\D+/g, '') } : r)))} placeholder="Stock" keyboardType="number-pad" placeholderTextColor={colors.outline} />
                  <TextInput style={[st.cell, { width: 74 }]} value={String(v.price ?? '')} onChangeText={(x) => setVariants(variants.map((r, j) => (j === i ? { ...r, price: x } : r)))} placeholder="₹ (opt.)" keyboardType="decimal-pad" placeholderTextColor={colors.outline} />
                  <Pressable onPress={() => setVariants(variants.filter((_, j) => j !== i))} hitSlop={8} style={st.rowX}><Icon name="delete" color={colors.outline} /></Pressable>
                </View>
              ))}
              {knowsCodes && variants.some((v) => v.id) ? (
                <>
                  <Pressable onPress={() => setVariantCodes(!variantCodes)}><T v="labelLg" color={colors.primary}>{variantCodes ? 'Hide barcodes' : 'Change barcodes'}</T></Pressable>
                  {variantCodes ? variants.filter((v) => v.id).map((v) => (
                    <ScanField key={v.key} field={`barcode:${v.key}`} label={`Barcode, ${[v.size, v.color].filter(Boolean).join(' / ')}`} value={String(v.barcode ?? '')} onChange={(x) => setVariants(variants.map((r) => (r.key === v.key ? { ...r, barcode: x } : r)))} />
                  )) : null}
                </>
              ) : null}
              {badSizes.length ? (
                <T v="bodySm" color={colors.error}>{`${badSizes.join(', ')} ${badSizes.length > 1 ? 'are not sizes' : 'is not a size'} for ${category!.name}.${category!.sizes?.types.length ? ` Use: ${category!.sizes.types.map((t) => t.name).join(', ')}.` : ''}`}</T>
              ) : null}
              {moreSizes.length ? (
                <View style={{ gap: 6 }}>
                  <T v="labelMd" color={colors.onSurfaceVariant}>Tap to add a size</T>
                  <View style={st.gallery}>{moreSizes.map((s) => <Chip key={s} label={s} onPress={() => addSize(s)} />)}</View>
                </View>
              ) : null}
              {err?.field('variants') ? <T v="bodySm" color={colors.error}>{err.field('variants')}</T> : null}
              <Button small kind="ghost" icon="add" title={variantMode === 'color' ? 'Add a colour' : variantMode === 'size' ? 'Add a size' : 'Add a size / colour'} onPress={() => setVariants([...variants, { key: nextKey(), id: null, size: '', color: '', color_hex: '', sku: '', price: '', stock: '' }])} style={{ alignSelf: 'flex-start' }} />
            </>
          ) : null}
          <View style={st.two}>
            {!usesVariants ? <View style={{ flex: 1 }}><Field label="Stock" value={f.stock} onChangeText={(v) => set('stock')(v.replace(/\D+/g, ''))} keyboardType="number-pad" error={err?.field('stock')} /></View> : null}
            <View style={{ flex: 1 }}><Field label="Warn me when stock is at" value={f.low_stock_threshold} onChangeText={(v) => set('low_stock_threshold')(v.replace(/\D+/g, ''))} keyboardType="number-pad" /></View>
          </View>
          {usesVariants ? <T v="bodySm" color={colors.onSurfaceVariant}>Total stock is the sum of the rows above.</T> : null}
          {category?.apparel && meta.size_charts.length ? (
            <Options label="Size chart (optional)" value={f.size_chart_id ?? 0} onChange={(v) => setF({ ...f, size_chart_id: v || null })} options={[{ value: 0, label: 'None' }, ...meta.size_charts.map((c) => ({ value: c.id, label: c.name }))]} />
          ) : null}
        </Section>

        {initial ? <ProductCodes product={initial} /> : null}

        <Section title="Specifications (optional)" icon="list">
          {specs.map((sp, i) => (
            <View key={sp.key} style={st.two}>
              <TextInput style={[st.cell, { flex: 1 }]} value={String(sp.title ?? '')} onChangeText={(v) => setSpecs(specs.map((x, j) => (j === i ? { ...x, title: v } : x)))} placeholder="e.g. Material" placeholderTextColor={colors.outline} />
              <TextInput style={[st.cell, { flex: 1.4 }]} value={String(sp.value ?? '')} onChangeText={(v) => setSpecs(specs.map((x, j) => (j === i ? { ...x, value: v } : x)))} placeholder="e.g. Pure cotton" placeholderTextColor={colors.outline} />
              <Pressable onPress={() => setSpecs(specs.filter((_, j) => j !== i))} hitSlop={8} style={st.rowX}><Icon name="delete" color={colors.outline} /></Pressable>
            </View>
          ))}
          <Button small kind="ghost" icon="add" title="Add a specification" onPress={() => setSpecs([...specs, { key: nextKey(), title: '', value: '' }])} style={{ alignSelf: 'flex-start' }} />
        </Section>

        <Section title="Delivery" icon="local_shipping">
          <Options value={f.shipping_type} onChange={(v) => setF({ ...f, shipping_type: v })} options={[{ value: 'default', label: 'Marketplace rates' }, { value: 'free', label: 'Free delivery' }, { value: 'fixed', label: 'My own charge' }]} />
          {f.shipping_type === 'fixed' ? (
            <View style={st.two}>
              <View style={{ flex: 1 }}><Field label="Charge (₹)" value={f.shipping_charge} onChangeText={set('shipping_charge')} keyboardType="decimal-pad" error={err?.field('shipping_charge')} /></View>
              <View style={{ flex: 1 }}><Field label="Each extra item (₹)" value={f.shipping_charge_extra} onChangeText={set('shipping_charge_extra')} keyboardType="decimal-pad" /></View>
            </View>
          ) : null}
          <Field label="Delivery note (optional)" value={f.shipping_note} onChangeText={set('shipping_note')} placeholder="Ships in 2 days" />
          <Check value={f.local_pickup} onChange={(v) => setF({ ...f, local_pickup: v })}>Shoppers can pick this up from my shop</Check>
        </Section>

        <FormError error={save.error} shown={['name', 'category_id', ...(units.length ? ['unit'] : []), 'price', 'compare_price', 'stock', 'image', 'gallery', 'variants', 'bulk_price', 'min_order_qty', 'shipping_charge', 'attributes', 'description', 'sku', 'barcode']} />
        <Button title={initial?.status === 'active' ? 'Save changes' : meta.auto_approve ? 'Publish' : 'Send for approval'} icon="publish" loading={save.isPending && save.variables === 'publish'} disabled={!ready || save.isPending} onPress={() => save.mutate('publish')} />
        <Button title="Save as draft" kind="outline" loading={save.isPending && save.variables === 'draft'} disabled={!ready || save.isPending} onPress={() => save.mutate('draft')} />
        {initial ? (
          <Button title="Delete product" kind="ghost" icon="delete" loading={remove.isPending} onPress={() => Alert.alert('Delete this product?', 'It is removed from your shop. Past orders are kept.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => remove.mutate() }])} />
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}


const st = StyleSheet.create({
  two: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  variant: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  cell: { minWidth: 0, borderWidth: 1, borderColor: colors.outlineVariant, borderRadius: radius.md, paddingHorizontal: 10, paddingVertical: 9, fontFamily: fonts.body, fontSize: 14, color: colors.onSurface, backgroundColor: colors.surface },
  rowX: { paddingVertical: 8 },
  select: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: colors.outlineVariant, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 11, backgroundColor: colors.surface },
  catList: { borderWidth: 1, borderColor: colors.outlineVariant, borderRadius: radius.md, maxHeight: 260, overflow: 'hidden' },
  catItem: { paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.outlineVariant },
  gallery: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  galleryItem: { width: 72, height: 72 },
  galleryImg: { width: 72, height: 72, borderRadius: radius.sm, backgroundColor: colors.surfaceContainer },
  galleryX: { position: 'absolute', top: 2, right: 2, width: 22, height: 22, borderRadius: 11, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' },
});
