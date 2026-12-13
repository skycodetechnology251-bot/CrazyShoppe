import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@/store/auth';
import { useCartCount } from '@/store/cart';
import { colors, radius, shadow, space } from '@/theme';
import { Icon, T } from './ui';

export function HeaderIcon({ icon, onPress, badge, dot, label }: { icon: string; onPress?: () => void; badge?: number; dot?: boolean; label: string }) {
  return (
    <Pressable accessibilityLabel={label} onPress={onPress} style={st.iconBtn} hitSlop={4}>
      <Icon name={icon} size={22} color={colors.onPrimary} />
      {badge ? <View style={st.badge}><T v="labelSm" color={colors.onGold}>{badge > 99 ? '99+' : badge}</T></View> : null}
      {dot && !badge ? <View style={st.dot} /> : null}
    </Pressable>
  );
}

export function CartButton() {
  const router = useRouter();
  const n = useCartCount();
  return <HeaderIcon icon="shopping_cart" label={`My cart, ${n} items`} badge={n} onPress={() => router.push('/cart')} />;
}

/** Fake search bar that opens the live search screen. */
export function SearchBar({ placeholder = 'Search kurtas, sarees, makers…', initial }: { placeholder?: string; initial?: string }) {
  const router = useRouter();
  return (
    <Pressable accessibilityRole="search" onPress={() => router.push({ pathname: '/search', params: initial ? { q: initial } : {} })} style={st.search}>
      <Icon name="search" size={20} color={colors.onSurfaceVariant} />
      <T v="bodyMd" color={initial ? colors.onSurface : colors.onSurfaceVariant} numberOfLines={1} style={{ flex: 1 }}>{initial || placeholder}</T>
      <Icon name="photo_camera" size={20} color={colors.onSurfaceVariant} />
    </Pressable>
  );
}

/** Blue marketplace header: logo, notifications, cart, and the search bar. */
export function TopBar({ children, showSearch = true, searchValue }: { children?: ReactNode; showSearch?: boolean; searchValue?: string }) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const user = useAuth((a) => a.user);
  return (
    <View style={[st.bar, { paddingTop: insets.top + 8 }]}>
      <View style={st.row}>
        <View style={st.logoBox}>
          <Image source={require('../../assets/logo.png')} style={{ width: 104, height: 22 }} contentFit="contain" accessibilityLabel="CrazyShoppe" />
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <HeaderIcon icon="notifications" label="Notifications" dot={!!user?.unread_notifications} onPress={() => router.push(user ? '/notifications' : '/login')} />
          <CartButton />
        </View>
      </View>
      {children}
      {showSearch ? <SearchBar initial={searchValue} /> : null}
    </View>
  );
}

/** Blue header for inner screens: back, title, optional actions. */
export function BackBar({ title, right }: { title?: string; right?: ReactNode }) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  return (
    <View style={[st.bar, { paddingTop: insets.top + 6, paddingBottom: 10 }]}>
      <View style={st.row}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
          <HeaderIcon icon="arrow_back" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
          {title ? <T v="titleLg" color={colors.onPrimary} numberOfLines={1} style={{ flex: 1 }}>{title}</T> : null}
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>{right}</View>
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  bar: { backgroundColor: colors.primary, paddingHorizontal: space.page, paddingBottom: space.md, gap: 10, ...shadow, zIndex: 10 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  logoBox: { backgroundColor: colors.surface, borderRadius: radius.sm, paddingHorizontal: 8, paddingVertical: 5 },
  iconBtn: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.primaryContainer, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: -3, right: -3, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center' },
  dot: { position: 'absolute', top: 8, right: 9, width: 8, height: 8, borderRadius: 4, backgroundColor: colors.gold },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.surface, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 10 },
});
