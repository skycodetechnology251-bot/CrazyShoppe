import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { api } from '@/lib/api';
import { money } from '@/lib/format';
import { colors, radius, space } from '@/theme';
import { Button, Icon, T } from './ui';

/** Waits until typing stops before the value changes. */
function useSettled<V>(value: V, ms = 600): V {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

/**
 * Under the price in the product form: what the shopper pays and what the seller receives (no commission), and the
 * price advice from other shops that sell the same product, with a one-tap suggested price.
 */
export function PriceHelp({ name, categoryId, price, productId, onUse }: {
  name: string; categoryId: number | null; price: string; productId: number | null; onUse: (price: number) => void;
}) {
  const p = useSettled({ name: name.trim(), category_id: categoryId, price: Number(price) > 0 ? Number(price) : null, product_id: productId });
  const enabled = p.name.length >= 3 || !!p.product_id;
  const q = useQuery({
    queryKey: ['seller-price-advice', p],
    queryFn: () => api.sellerPriceAdvice(p),
    enabled,
    placeholderData: keepPreviousData,
    staleTime: 60_000,
    retry: 0,
  });
  const a = q.data;
  if (!enabled || !a) return null;
  const b = a.breakdown;
  const s = a.suggestion;
  const showUse = !!s && s.price != null && s.action !== 'keep' && Math.abs(s.price - (p.price ?? 0)) >= 0.01;
  return (
    <View style={st.box}>
      {b ? (
        <View style={{ gap: 2 }}>
          <View style={st.row}><T v="bodySm" color={colors.onSurfaceVariant}>Shoppers pay</T><T v="titleSm">{money(b.shopper_pays)}{b.tax > 0 ? ` (incl. ${b.tax_rate}% tax)` : ''}</T></View>
          <View style={st.row}><T v="bodySm" color={colors.onSurfaceVariant}>You receive per sale</T><T v="titleSm" color={colors.success}>{money(b.you_get)}</T></View>
          {b.commission <= 0 ? <T v="labelSm" color={colors.success}>No commission: you keep the full price.</T> : null}
        </View>
      ) : null}
      <View style={st.advice}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Icon name={a.ai ? 'auto_awesome' : 'insights'} size={18} color={colors.primary} />
          <T v="titleSm">Price advice</T>
        </View>
        {a.market.count > 0 ? (
          <T v="bodySm" color={colors.onSurfaceVariant}>
            {a.market.count} other {a.market.count === 1 ? 'shop sells' : 'shops sell'} this: lowest {money(a.market.lowest)}, average {money(a.market.average)}, highest {money(a.market.highest)}.
          </T>
        ) : null}
        {a.tip ? <T v="bodySm">{a.tip}</T> : s?.reason ? <T v="bodySm">{s.reason}</T> : null}
        {a.competitors.slice(0, 3).map((c) => (
          <View key={c.id} style={st.row}>
            <T v="bodySm" numberOfLines={1} style={{ flex: 1 }}>{c.store.name ?? 'Shop'}{c.in_stock ? '' : ' (sold out)'}</T>
            <T v="labelMd">{money(c.price)}</T>
          </View>
        ))}
        {showUse ? <Button small kind="outline" icon={s!.action === 'lower' ? 'trending_down' : 'trending_up'} title={`Use ${money(s!.price)}`} onPress={() => onUse(s!.price!)} style={{ alignSelf: 'flex-start' }} /> : null}
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  box: { gap: space.sm },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  advice: { backgroundColor: colors.surfaceLow, borderRadius: radius.sm, padding: space.sm, gap: 6 },
});
