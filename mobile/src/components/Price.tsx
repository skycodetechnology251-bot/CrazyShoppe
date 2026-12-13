import { View } from 'react-native';
import { useMoney } from '@/lib/hooks';
import { colors } from '@/theme';
import { T } from './ui';

/** "₹1,199  ₹1,499  20% off" — price, struck-through MRP and the green discount. */
export function Price({ price, compare, percent, size = 'md' }: { price: number; compare?: number | null; percent?: number | null; size?: 'sm' | 'md' | 'lg' }) {
  const money = useMoney();
  const main = size === 'lg' ? 'headlineLg' : size === 'md' ? 'titleMd' : 'titleSm';
  const off = percent ?? (compare && compare > price ? Math.round(100 - (price / compare) * 100) : null);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: 6 }}>
      <T v={main}>{money(price)}</T>
      {compare && compare > price ? (
        <T v={size === 'lg' ? 'bodyMd' : 'bodySm'} color={colors.onSurfaceVariant} style={{ textDecorationLine: 'line-through' }}>
          {money(compare)}
        </T>
      ) : null}
      {off ? <T v={size === 'lg' ? 'labelLg' : 'labelSm'} color={colors.success}>{off}% off</T> : null}
    </View>
  );
}
