import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { colors, radius, space } from '@/theme';
import { Button, Icon, T } from './ui';

/** The highlighted "Sell on CrazyShoppe" card on the sign-in, sign-up and account screens. */
export function SellerInvite({ replace, signIn, compact }: { replace?: boolean; signIn?: boolean; compact?: boolean }) {
  const router = useRouter();
  const go = (path: '/sell' | '/tailor-join') => (replace ? router.replace(path) : router.push(path));
  return (
    <LinearGradient colors={[colors.header, colors.headerContainer]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={st.card}>
      <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
        <View style={st.icon}><Icon name="storefront" size={26} color={colors.onPrimary} /></View>
        <View style={{ flex: 1 }}>
          <T v="titleLg" color={colors.onHeader}>Sell on CrazyShoppe</T>
          <T v="bodyMd" color={colors.onHeaderMuted}>
            {signIn ? 'Sellers sign in above with their shop email. New here? Open your shop in the app.' : 'Open your shop in minutes, right here in the app. Reach shoppers across India.'}
          </T>
        </View>
      </View>
      {compact ? null : (
        <View style={st.points}>
          {['Free to start', 'Payouts to your bank', 'Manage orders on your phone'].map((p) => (
            <View key={p} style={st.point}><Icon name="check_circle" size={16} color={colors.secondary} /><T v="labelMd" color={colors.onHeader}>{p}</T></View>
          ))}
        </View>
      )}
      <Button title="Register as a seller" icon="add_business" onPress={() => go('/sell')} />
      <Pressable onPress={() => go('/tailor-join')} hitSlop={6} style={{ alignSelf: 'center' }}>
        <T v="labelLg" color={colors.secondary}>Are you a tailor? Join as a tailor</T>
      </Pressable>
    </LinearGradient>
  );
}

const st = StyleSheet.create({
  card: { borderRadius: radius.lg, padding: space.lg, gap: space.md, borderWidth: 1, borderColor: colors.gold },
  icon: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  points: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  point: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
