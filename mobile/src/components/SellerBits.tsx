import { Redirect } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { titleCase } from '@/lib/format';
import { useAuth } from '@/store/auth';
import { colors, radius } from '@/theme';
import { T } from './ui';

/** Seller panel screens: sends people without a finished shop to sign in or to the seller sign-up. */
export function SellerGate({ children }: { children: ReactNode }) {
  const user = useAuth((s) => s.user);
  if (!user) return <Redirect href={{ pathname: '/login', params: { next: '/seller' } }} />;
  if (!user.seller || !user.seller.ready) return <Redirect href="/sell" />;
  return <>{children}</>;
}

const TONE: Record<string, [string, string]> = {
  active: [colors.successContainer, colors.onSuccessContainer],
  approved: [colors.successContainer, colors.onSuccessContainer],
  delivered: [colors.successContainer, colors.onSuccessContainer],
  paid: [colors.successContainer, colors.onSuccessContainer],
  pending: ['#FFF1D6', colors.warning],
  processing: ['#F3E5CF', colors.primary],
  shipped: ['#F3E5CF', colors.primary],
  draft: [colors.surfaceContainer, colors.onSurfaceVariant],
  cancelled: [colors.errorContainer, colors.error],
  rejected: [colors.errorContainer, colors.error],
  suspended: [colors.errorContainer, colors.error],
  failed: [colors.errorContainer, colors.error],
};

export function StatusPill({ status, label }: { status: string | null | undefined; label?: string }) {
  const [bg, fg] = TONE[status ?? ''] ?? [colors.surfaceContainer, colors.onSurfaceVariant];
  return (
    <View style={[st.pill, { backgroundColor: bg }]}>
      <T v="labelSm" color={fg}>{label ?? titleCase(status || 'new')}</T>
    </View>
  );
}

const st = StyleSheet.create({
  pill: { borderRadius: radius.full, paddingHorizontal: 8, paddingVertical: 3, alignSelf: 'flex-start' },
});
