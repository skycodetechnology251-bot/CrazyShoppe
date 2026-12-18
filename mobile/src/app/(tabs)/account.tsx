import { useQuery } from '@tanstack/react-query';
import { useRouter, type Href } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SellerInvite } from '@/components/SellerInvite';
import { Button, Icon, T } from '@/components/ui';
import { api } from '@/lib/api';
import { getSiteUrl } from '@/lib/config';
import { useShopConfig } from '@/lib/hooks';
import { useAuth } from '@/store/auth';
import { colors, radius, space } from '@/theme';
import Constants from 'expo-constants';

export default function Account() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, signOut } = useAuth();
  const { data: config } = useShopConfig();
  const chats = useQuery({ queryKey: ['conversations'], queryFn: api.conversations, enabled: !!user, staleTime: 30_000 });

  const items: { icon: string; label: string; href?: Href; onPress?: () => void; badge?: number }[] = [
    { icon: 'receipt_long', label: 'My Orders', href: '/orders' },
    { icon: 'notifications', label: 'Notifications', href: '/notifications', badge: user?.unread_notifications },
    ...(user ? [{ icon: 'chat', label: 'Messages', href: '/messages' as Href, badge: chats.data?.unread }] : []),
    { icon: 'location_on', label: 'Addresses & profile', href: '/profile' },
    { icon: 'factory', label: 'Manufacturers (bulk buying)', href: '/manufacturers' },
    { icon: 'content_cut', label: 'Bespoke Studio & tailors', href: '/studio' },
    ...(user?.tailor ? [{ icon: 'content_cut', label: 'My tailor profile', onPress: () => WebBrowser.openBrowserAsync(`${getSiteUrl()}/tailor-panel`) }] : []),
    { icon: 'language', label: 'Website address', href: '/site' },
    { icon: 'help', label: 'Help & support', onPress: () => (config?.support_email ? Linking.openURL(`mailto:${config.support_email}`) : WebBrowser.openBrowserAsync(getSiteUrl())) },
  ];

  return (
    <View style={{ flex: 1 }}>
      <View style={[st.head, { paddingTop: insets.top + space.lg }]}>
        {user ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={st.avatar}><T v="headlineMd" color={colors.inverseOnSurface}>{user.initials}</T></View>
            <View style={{ flex: 1 }}>
              <T v="headlineMd" color={colors.onHeader}>Hello, {user.name.split(' ')[0]}</T>
              <T v="bodySm" color={colors.onHeaderMuted}>{user.email}</T>
            </View>
          </View>
        ) : (
          <View style={{ gap: 10 }}>
            <T v="headlineMd" color={colors.onHeader}>Welcome to CrazyShoppe</T>
            <T v="bodyMd" color={colors.onHeaderMuted}>Sign in for faster checkout, order tracking and offers.</T>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Button kind="primary" title="Sign In" style={{ flex: 1 }} onPress={() => router.push('/login')} />
              <Button kind="outline" title="Create Account" style={{ flex: 1 }} onPress={() => router.push('/register')} />
            </View>
          </View>
        )}
      </View>
      <ScrollView contentContainerStyle={{ padding: space.page, gap: space.sm }}>
        {user?.seller ? (
          <Pressable style={st.seller} onPress={() => router.push(user.seller!.ready ? '/seller' : '/sell')}>
            <View style={st.sellerIcon}><Icon name="storefront" size={26} color={colors.onPrimary} /></View>
            <View style={{ flex: 1 }}>
              <T v="titleLg" color={colors.onHeader}>{user.seller.ready ? 'Seller panel' : 'Finish opening your shop'}</T>
              <T v="bodyMd" color={colors.onHeaderMuted} numberOfLines={2}>
                {user.seller.ready ? `${user.seller.name}: orders, products, stock and payouts` : `Step ${user.seller.onboarding_step} of 3 for ${user.seller.name}`}
              </T>
            </View>
            <Icon name="chevron_right" color={colors.onHeader} />
          </Pressable>
        ) : user?.tailor || user?.role === 'admin' ? null : (
          <SellerInvite compact />
        )}
        {user ? (
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <Quick icon="inventory_2" label="Orders" onPress={() => router.push('/orders')} />
            <Quick icon="favorite" label="Following" onPress={() => router.push('/explore')} />
            <Quick icon="local_offer" label="Coupons" onPress={() => router.push('/cart')} />
          </View>
        ) : null}
        <View style={st.list}>
          {items.map((it, i) => (
            <Pressable
              key={it.label}
              style={[st.item, i === items.length - 1 && { borderBottomWidth: 0 }]}
              onPress={() => {
                if (it.onPress) return it.onPress();
                if (!user && it.href !== '/studio') return router.push({ pathname: '/login', params: { next: String(it.href) } });
                router.push(it.href!);
              }}
            >
              <Icon name={it.icon} color={colors.primary} />
              <T v="bodyLg" style={{ flex: 1 }}>{it.label}</T>
              {it.badge ? <View style={st.badge}><T v="labelSm" color={colors.onGold}>{it.badge}</T></View> : null}
              <Icon name="chevron_right" color={colors.outline} />
            </Pressable>
          ))}
        </View>
        {user ? (
          <Button
            kind="outline"
            icon="logout"
            title="Sign Out"
            onPress={() => Alert.alert('Sign out?', undefined, [{ text: 'Cancel', style: 'cancel' }, { text: 'Sign out', style: 'destructive', onPress: () => signOut() }])}
          />
        ) : null}
        <T v="bodySm" color={colors.outline} style={{ textAlign: 'center', marginTop: space.md }}>
          CrazyShoppe app {Constants.expoConfig?.version}{config?.version ? ` · shop ${config.version}` : ''}
        </T>
      </ScrollView>
    </View>
  );
}

function Quick({ icon, label, onPress }: { icon: string; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={st.quick}>
      <Icon name={icon} color={colors.primary} />
      <T v="labelMd">{label}</T>
    </Pressable>
  );
}

const st = StyleSheet.create({
  head: { backgroundColor: colors.header, padding: space.lg },
  avatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.inverseSurface, alignItems: 'center', justifyContent: 'center' },
  list: { backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.outlineVariant },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: space.lg, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.outlineVariant },
  badge: { minWidth: 20, height: 20, borderRadius: 10, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 },
  seller: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.header, borderRadius: radius.lg, padding: space.lg, borderWidth: 1, borderColor: colors.gold },
  sellerIcon: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  quick: { flex: 1, alignItems: 'center', gap: 4, backgroundColor: colors.surface, borderRadius: radius.md, paddingVertical: space.md, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.outlineVariant },
});
