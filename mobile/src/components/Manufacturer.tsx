import { StyleSheet, View } from 'react-native';
import { useMoney } from '@/lib/hooks';
import type { BulkPrice } from '@/lib/types';
import { colors, radius } from '@/theme';
import { Icon, T } from './ui';

/** Green "Manufacturer" tag for stores that sell direct from the factory. */
export function ManufacturerTag({ small }: { small?: boolean }) {
  return (
    <View style={[st.tag, small && st.tagSmall]} accessibilityLabel="Manufacturer">
      <Icon name="factory" size={small ? 11 : 14} color={colors.onSuccessContainer} />
      <T v="labelSm" color={colors.onSuccessContainer}>Manufacturer</T>
    </View>
  );
}

/** "Min. order 50 · Bulk from ₹150", or null when the product has neither. */
export function bulkSummary(minQty: number | undefined, tiers: BulkPrice[] | undefined, money: (n: number) => string): string | null {
  const parts: string[] = [];
  if ((minQty ?? 1) > 1) parts.push(`Min. order ${minQty}`);
  const last = [...(tiers ?? [])].sort((a, b) => a.min_qty - b.min_qty).pop();
  if (last) parts.push(`Bulk from ${money(last.price)}`);
  return parts.length ? parts.join(' · ') : null;
}

/** Quantity → price per unit table for the product page. */
export function BulkPriceTable({ base, minQty, tiers }: { base: number; minQty: number; tiers: BulkPrice[] }) {
  const money = useMoney();
  const sorted = [...tiers].sort((a, b) => a.min_qty - b.min_qty);
  const rows = [{ from: minQty, price: base }, ...sorted.map((t) => ({ from: t.min_qty, price: t.price }))].filter((r, i, all) => i === 0 || r.from > all[0].from);
  return (
    <View style={st.table}>
      <View style={st.row}><T v="labelSm" color={colors.onSurfaceVariant}>Quantity</T><T v="labelSm" color={colors.onSurfaceVariant}>Price per unit</T></View>
      {rows.map((r, i) => {
        const next = rows[i + 1];
        return (
          <View key={r.from} style={[st.row, st.line]}>
            <T v="bodyMd">{next ? `${r.from}–${next.from - 1}` : `${r.from}+`}</T>
            <T v="labelLg" color={i ? colors.success : colors.onSurface}>{money(r.price)}</T>
          </View>
        );
      })}
    </View>
  );
}

const st = StyleSheet.create({
  tag: { flexDirection: 'row', alignItems: 'center', gap: 3, alignSelf: 'flex-start', backgroundColor: colors.successContainer, borderRadius: radius.full, paddingHorizontal: 8, paddingVertical: 3 },
  tagSmall: { paddingHorizontal: 6, paddingVertical: 2 },
  table: { borderWidth: StyleSheet.hairlineWidth, borderColor: colors.outlineVariant, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 6 },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 },
  line: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.outlineVariant },
});
