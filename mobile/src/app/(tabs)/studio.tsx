import { useQuery } from '@tanstack/react-query';
import { Link, useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { ProductRail } from '@/components/ProductCard';
import { TailorRow } from '@/components/Tailor';
import { TopBar } from '@/components/TopBar';
import { Chip, ErrorState, Icon, Loading, SectionHeader, T } from '@/components/ui';
import { api } from '@/lib/api';
import { colors, radius, space } from '@/theme';

const HOW = [
  ['checkroom', 'Pick a design', 'Choose a bespoke piece from our makers.'],
  ['straighten', 'Add measurements', 'Enter them at checkout, or book a home visit.'],
  ['content_cut', 'Choose your tailor', 'Verified local tailors with reviews and prices.'],
  ['local_shipping', 'Track stitching', 'See each stage from cutting to ready to ship.'],
] as const;

/** Bespoke Studio: made-to-measure designs and local tailors. */
export default function Studio() {
  const router = useRouter();
  const q = useQuery({ queryKey: ['studio'], queryFn: api.studio });
  return (
    <View style={{ flex: 1 }}>
      <TopBar showSearch={false} />
      {q.isPending ? <Loading /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : (
        <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
          <View style={st.hero}>
            <View style={st.badge}><T v="labelSm" color={colors.onGold}>BESPOKE STUDIO</T></View>
            <T v="displayLg" color="#fff">Made for you, stitched by hand</T>
            <T v="bodyMd" color={colors.onPrimaryMuted}>Custom kurtas, blouses, lehengas and suits from verified local tailors.</T>
          </View>

          <View style={st.steps}>
            {HOW.map(([icon, title, body], i) => (
              <View key={title} style={st.step}>
                <View style={st.stepIcon}><Icon name={icon} color={colors.primary} /></View>
                <View style={{ flex: 1 }}>
                  <T v="titleSm">{i + 1}. {title}</T>
                  <T v="bodySm" color={colors.onSurfaceVariant}>{body}</T>
                </View>
              </View>
            ))}
          </View>

          {q.data.products.length ? (
            <>
              <SectionHeader title="Bespoke Designs" icon="auto_awesome" action="See all" onAction={() => router.push({ pathname: '/explore', params: { category: 'bespoke-tailoring' } })} />
              <ProductRail products={q.data.products} />
            </>
          ) : null}

          <SectionHeader title="Tailors Near You" icon="content_cut" action="All tailors" onAction={() => router.push('/tailors')} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: space.page, gap: space.sm, paddingBottom: space.sm }}>
            {q.data.specialities.map((s) => (
              <Chip key={s} label={s} onPress={() => router.push({ pathname: '/tailors', params: { speciality: s } })} />
            ))}
          </ScrollView>
          <View style={{ paddingHorizontal: space.page, gap: space.sm }}>
            {q.data.tailors.length ? q.data.tailors.map((t) => <TailorRow key={t.id} t={t} />) : (
              <T v="bodyMd" color={colors.onSurfaceVariant}>Tailors are joining soon.</T>
            )}
          </View>

          <Link href="/tailors" asChild>
            <Pressable style={st.join}>
              <Icon name="storefront" color={colors.primary} />
              <View style={{ flex: 1 }}>
                <T v="titleSm">Are you a tailor?</T>
                <T v="bodySm" color={colors.onSurfaceVariant}>Join on the website to get orders from shoppers near you.</T>
              </View>
              <Icon name="chevron_right" color={colors.outline} />
            </Pressable>
          </Link>
        </ScrollView>
      )}
    </View>
  );
}

const st = StyleSheet.create({
  hero: { backgroundColor: colors.primary, padding: space.lg, gap: 8, borderBottomLeftRadius: radius.xl, borderBottomRightRadius: radius.xl },
  badge: { alignSelf: 'flex-start', backgroundColor: colors.gold, borderRadius: radius.sm, paddingHorizontal: 6, paddingVertical: 2 },
  steps: { margin: space.page, backgroundColor: colors.surface, borderRadius: radius.lg, padding: space.md, gap: 12, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.outlineVariant },
  step: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  stepIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surfaceContainer, alignItems: 'center', justifyContent: 'center' },
  join: { flexDirection: 'row', alignItems: 'center', gap: 12, margin: space.page, marginTop: space.lg, padding: space.md, borderRadius: radius.md, backgroundColor: colors.surfaceLow, borderWidth: 1, borderColor: colors.surfaceHigh },
});
