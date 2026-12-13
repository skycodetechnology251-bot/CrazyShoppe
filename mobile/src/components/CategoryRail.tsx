import { Image } from 'expo-image';
import { Link } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import type { Category } from '@/lib/types';
import { colors, space } from '@/theme';
import { Icon, T } from './ui';

export function CategoryBubble({ c, size = 56, active, onPress }: { c: Category; size?: number; active?: boolean; onPress?: () => void }) {
  const inner = (
    <Pressable onPress={onPress} style={{ alignItems: 'center', gap: 6, width: size + 16 }} accessibilityLabel={c.name}>
      <View style={[st.circle, { width: size, height: size, borderRadius: size / 2 }, active && { borderColor: colors.primary, borderWidth: 2 }]}>
        {c.image ? <Image source={c.image} style={{ width: '100%', height: '100%' }} contentFit="cover" /> : <Icon name={c.icon} size={size * 0.48} color={colors.primary} />}
      </View>
      <T v="labelSm" numberOfLines={2} style={{ textAlign: 'center' }} color={active ? colors.primary : colors.onSurface}>{c.name}</T>
    </Pressable>
  );
  if (onPress) return inner;
  return <Link href={{ pathname: '/explore', params: { category: c.slug } }} asChild>{inner}</Link>;
}

export function CategoryRail({ categories }: { categories: Category[] }) {
  if (!categories.length) return null;
  return (
    <View style={st.rail}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: space.page, gap: 4 }}>
        {categories.map((c) => <CategoryBubble key={c.id} c={c} />)}
      </ScrollView>
    </View>
  );
}

const st = StyleSheet.create({
  rail: { backgroundColor: colors.surface, paddingVertical: space.md, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.outlineVariant },
  circle: { backgroundColor: colors.surfaceContainer, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
});
