import { Tabs } from 'expo-router';
import { Icon } from '@/components/ui';
import { useCartCount } from '@/store/cart';
import { colors, fonts } from '@/theme';

export default function TabsLayout() {
  const count = useCartCount();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.background },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.onSurfaceVariant,
        tabBarLabelStyle: { fontFamily: fonts.semibold, fontSize: 11 },
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.outlineVariant },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: ({ color }) => <Icon name="home" color={color} /> }} />
      <Tabs.Screen name="explore" options={{ title: 'Explore', tabBarIcon: ({ color }) => <Icon name="grid_view" color={color} /> }} />
      <Tabs.Screen name="studio" options={{ title: 'Studio', tabBarIcon: ({ color }) => <Icon name="content_cut" color={color} /> }} />
      <Tabs.Screen
        name="cart"
        options={{
          title: 'Cart',
          tabBarIcon: ({ color }) => <Icon name="shopping_cart" color={color} />,
          tabBarBadge: count ? count : undefined,
          tabBarBadgeStyle: { backgroundColor: colors.gold, color: colors.onGold, fontFamily: fonts.semibold, fontSize: 10 },
        }}
      />
      <Tabs.Screen name="account" options={{ title: 'Account', tabBarIcon: ({ color }) => <Icon name="person" color={color} /> }} />
    </Tabs>
  );
}
