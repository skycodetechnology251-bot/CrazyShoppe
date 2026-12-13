import { Image } from 'expo-image';
import { ScrollView, StyleSheet, View } from 'react-native';
import type { SizeChart as Chart } from '@/lib/types';
import { colors, radius } from '@/theme';
import { T } from './ui';

export function SizeChartTable({ chart }: { chart: Chart }) {
  const head = ['Size', ...chart.columns];
  return (
    <View style={{ gap: 10 }}>
      <T v="bodySm" color={colors.onSurfaceVariant}>{chart.name} · measurements in {chart.unit}</T>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={st.table}>
          <View style={[st.row, { backgroundColor: colors.surfaceContainer }]}>
            {head.map((h, i) => <T key={i} v="labelMd" style={st.cell}>{h}</T>)}
          </View>
          {chart.rows.map((r, i) => (
            <View key={i} style={[st.row, i % 2 ? { backgroundColor: colors.surfaceLow } : null]}>
              {head.map((_, j) => <T key={j} v={j === 0 ? 'labelMd' : 'bodyMd'} style={st.cell}>{r[j] ?? ''}</T>)}
            </View>
          ))}
        </View>
      </ScrollView>
      {chart.notes ? <T v="bodySm" color={colors.onSurfaceVariant}>{chart.notes}</T> : null}
      {chart.image ? <Image source={chart.image} style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: radius.md }} contentFit="contain" /> : null}
    </View>
  );
}

const st = StyleSheet.create({
  table: { borderWidth: StyleSheet.hairlineWidth, borderColor: colors.outlineVariant, borderRadius: radius.md, overflow: 'hidden' },
  row: { flexDirection: 'row' },
  cell: { width: 76, paddingVertical: 8, paddingHorizontal: 8, textAlign: 'center' },
});
