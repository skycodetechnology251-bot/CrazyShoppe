import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Share, StyleSheet, View } from 'react-native';
import { SellerGate, StatusPill } from '@/components/SellerBits';
import { StatusBanner } from '@/components/SellerForms';
import { BackBar } from '@/components/TopBar';
import { Button, Chip, ErrorState, Icon, Loading, T } from '@/components/ui';
import { api } from '@/lib/api';
import { money, shortDate } from '@/lib/format';
import { useLostPurchases } from '@/lib/hooks';
import { sellsPlans } from '@/lib/plans';
import { colors, radius, space } from '@/theme';

export default function SellerHome() {
  return (
    <SellerGate>
      <Dashboard />
    </SellerGate>
  );
}

function Dashboard() {
  const router = useRouter();
  const [range, setRange] = useState(30);
  const q = useQuery({ queryKey: ['seller-dashboard', range], queryFn: () => api.sellerDashboard(range) });
  const d = q.data;
  const planPayments = sellsPlans(d?.seller.google_billing);
  useLostPurchases();
  const actions: { icon: string; label: string; href?: Href; onPress?: () => void; badge?: number }[] = [
    { icon: 'add_box', label: 'Add product', href: { pathname: '/seller/products/[id]', params: { id: 'new' } } },
    { icon: 'inventory_2', label: 'Products & stock', href: '/seller/products' },
    { icon: 'qr_code_scanner', label: 'Scan a product', href: { pathname: '/scan', params: { seller: '1' } } },
    { icon: 'local_shipping', label: 'Orders', href: '/seller/orders', badge: d?.stats.to_ship },
    { icon: 'forum', label: 'Chats', href: '/seller/inbox', badge: d?.stats.unread_messages },
    { icon: 'account_balance_wallet', label: 'Earnings', href: '/seller/earnings' },
    { icon: 'price_check', label: 'Price alerts', href: '/seller/price-alerts', badge: d?.stats.price_alerts },
    { icon: 'workspace_premium', label: planPayments ? 'Plan & payment' : 'My plan', href: '/seller/plan' },
    { icon: 'verified_user', label: 'Verification', href: '/seller/verification' },
  ];
  if (d?.seller.approved) actions.push({ icon: 'storefront', label: 'View my shop', onPress: () => router.push({ pathname: '/store/[slug]', params: { slug: d.seller.slug } }) });
  else actions.push({ icon: 'account_balance', label: 'Bank account', href: '/seller/bank' });

  return (
    <View style={{ flex: 1 }}>
      <BackBar title="Seller panel" />
      {q.isPending ? <Loading /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : d ? (
        <ScrollView contentContainerStyle={{ padding: space.page, gap: space.md, paddingBottom: 40 }} refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => { q.refetch(); }} />}>
          <View style={st.head}>
            <View style={st.logo}>{d.seller.logo ? <Image source={d.seller.logo} style={{ width: 52, height: 52 }} /> : <Icon name="storefront" color={colors.primary} size={28} />}</View>
            <View style={{ flex: 1, gap: 4 }}>
              <T v="headlineMd" color={colors.onHeader} numberOfLines={1}>{d.seller.name}</T>
              <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                <StatusPill status={d.seller.status} label={d.seller.approved ? 'Live' : d.seller.status === 'pending' ? 'In review' : undefined} />
                {d.seller.seller_type === 'manufacturer' || d.seller.seller_type === 'wholesaler' ? <StatusPill status="processing" label={d.seller.seller_type === 'manufacturer' ? 'Manufacturer' : 'Wholesaler'} /> : null}
                {d.seller.plan ? <StatusPill status="draft" label={`${d.seller.plan.name} plan`} /> : null}
              </View>
            </View>
          </View>
          <StatusBanner seller={d.seller} />
          {!d.seller.bank.complete ? (
            <Pressable style={st.notice} onPress={() => router.push('/seller/bank')}>
              <Icon name="account_balance" color={colors.warning} />
              <T v="bodyMd" style={{ flex: 1 }}>Add your bank account and ID cards so you can be paid.</T>
              <Icon name="chevron_right" color={colors.outline} />
            </Pressable>
          ) : null}
          {planPayments && d.seller.plan_due ? (
            <Pressable style={st.notice} onPress={() => router.push('/seller/plan')}>
              <Icon name="workspace_premium" color={colors.warning} />
              <T v="bodyMd" style={{ flex: 1 }}>{d.seller.plan_due.description}: {money(d.seller.plan_due.total)} to pay. It starts once it is paid.</T>
              <Icon name="chevron_right" color={colors.outline} />
            </Pressable>
          ) : null}
          {d.stats.price_alerts ? (
            <Pressable style={st.notice} onPress={() => router.push('/seller/price-alerts')}>
              <Icon name="price_check" color={colors.warning} />
              <T v="bodyMd" style={{ flex: 1 }}>{d.stats.price_alerts === 1 ? 'Another shop changed a price. See if yours should change too.' : `${d.stats.price_alerts} price changes by other shops. See if yours should change too.`}</T>
              <Icon name="chevron_right" color={colors.outline} />
            </Pressable>
          ) : null}

          <View style={{ flexDirection: 'row', gap: 8 }}>
            {[7, 30, 90].map((r) => <Chip key={r} label={`${r} days`} active={range === r} onPress={() => setRange(r)} />)}
          </View>
          <View style={st.grid}>
            <Stat label="Sales" value={money(d.stats.gross)} sub={d.stats.growth != null ? `${d.stats.growth >= 0 ? '+' : ''}${d.stats.growth}% vs before` : undefined} />
            <Stat label="Your earnings" value={money(d.stats.net)} sub={d.stats.commission_rate > 0 ? `After ${d.stats.commission_rate}% commission` : d.stats.net < d.stats.gross ? 'No commission on new orders' : 'No commission'} />
            <Stat label="Orders" value={String(d.stats.orders)} sub={`${d.stats.units_sold} units sold in all`} />
            <Stat label="To ship" value={String(d.stats.to_ship)} sub={d.stats.urgent ? `${d.stats.urgent} waiting 2+ days` : 'All on time'} warn={d.stats.urgent > 0} onPress={() => router.push({ pathname: '/seller/orders', params: { status: 'pending' } })} />
          </View>
          <Chart points={d.chart} />

          <View style={st.actions}>
            {actions.map((a) => (
              <Pressable key={a.label} style={st.action} onPress={() => (a.onPress ? a.onPress() : router.push(a.href!))}>
                <View style={st.actionIcon}><Icon name={a.icon} color={colors.primary} /></View>
                <T v="labelMd" style={{ textAlign: 'center' }}>{a.label}</T>
                {a.badge ? <View style={st.badge}><T v="labelSm" color={colors.onGold}>{a.badge}</T></View> : null}
              </Pressable>
            ))}
          </View>

          {d.seller.web_url ? (
            <View style={st.card}>
              <View style={st.cardHead}><T v="titleMd">Your shop link</T><Icon name="link" color={colors.primary} /></View>
              <T v="bodySm" color={colors.onSurfaceVariant} selectable numberOfLines={2}>{d.seller.web_url}</T>
              <Button small kind="outline" icon="share" title="Share my shop" onPress={() => Share.share({ message: `Shop ${d.seller.name} on CrazyShoppe: ${d.seller.web_url}`, url: d.seller.web_url! })} />
            </View>
          ) : null}

          {d.seller.plan ? (
            <View style={st.card}>
              <View style={st.cardHead}><T v="titleMd">{d.seller.plan.name} plan</T><T v="labelLg" color={colors.success}>No commission</T></View>
              <T v="bodySm" color={colors.onSurfaceVariant}>
                {[d.seller.plan.product_limit ? `${d.stats.listings} of ${d.seller.plan.product_limit} products` : `${d.stats.listings} products, no limit`, d.seller.plan_expires_at ? `${planPayments ? 'renews by' : 'until'} ${shortDate(d.seller.plan_expires_at)}` : null].filter(Boolean).join(' · ')}
              </T>
              <Button small kind="ghost" icon="workspace_premium" title={planPayments ? 'Change or pay for my plan' : 'See my plan'} onPress={() => router.push('/seller/plan')} />
            </View>
          ) : null}

          <View style={st.card}>
            <View style={st.cardHead}><T v="titleMd">Balance ready to pay out</T><T v="titleLg" color={colors.success}>{money(d.stats.balance)}</T></View>
            <T v="bodySm" color={colors.onSurfaceVariant}>{d.stats.listings} products · {d.stats.sold_out} sold out · {d.stats.low_stock} low on stock</T>
          </View>

          {d.low_stock.length ? (
            <View style={st.card}>
              <T v="titleMd">Low on stock</T>
              {d.low_stock.map((p) => (
                <Pressable key={p.id} style={st.row} onPress={() => router.push({ pathname: '/seller/products/[id]', params: { id: String(p.id) } })}>
                  <Image source={p.image} style={st.thumb} />
                  <T v="bodyMd" numberOfLines={1} style={{ flex: 1 }}>{p.name}</T>
                  <T v="labelLg" color={p.stock <= 0 ? colors.error : colors.warning}>{p.stock <= 0 ? 'Sold out' : `${p.stock} left`}</T>
                </Pressable>
              ))}
            </View>
          ) : null}

          <View style={st.card}>
            <View style={st.cardHead}>
              <T v="titleMd">Recent orders</T>
              <Pressable onPress={() => router.push('/seller/orders')}><T v="labelLg" color={colors.primary}>See all</T></Pressable>
            </View>
            {d.recent_orders.length ? d.recent_orders.map((o) => (
              <Pressable key={o.number} style={st.row} onPress={() => router.push({ pathname: '/seller/orders/[number]', params: { number: o.number } })}>
                <Image source={o.first_image} style={st.thumb} />
                <View style={{ flex: 1 }}>
                  <T v="titleSm" numberOfLines={1}>#{o.number} · {o.customer_name}</T>
                  <T v="bodySm" color={colors.onSurfaceVariant}>{shortDate(o.placed_at)} · {money(o.total)}</T>
                </View>
                <StatusPill status={o.status} />
              </Pressable>
            )) : <T v="bodyMd" color={colors.onSurfaceVariant}>No orders yet. Share your shop to get your first sale.</T>}
          </View>
        </ScrollView>
      ) : null}
    </View>
  );
}

function Stat({ label, value, sub, warn, onPress }: { label: string; value: string; sub?: string; warn?: boolean; onPress?: () => void }) {
  return (
    <Pressable style={st.stat} onPress={onPress} disabled={!onPress}>
      <T v="bodySm" color={colors.onSurfaceVariant}>{label}</T>
      <T v="headlineMd">{value}</T>
      {sub ? <T v="bodySm" color={warn ? colors.warning : colors.onSurfaceVariant} numberOfLines={1}>{sub}</T> : null}
    </Pressable>
  );
}

function Chart({ points }: { points: { label: string; gross: number; net: number }[] }) {
  const max = Math.max(1, ...points.map((p) => p.gross));
  return (
    <View style={st.card}>
      <T v="titleMd">Sales</T>
      <View style={st.chart}>
        {points.map((p) => (
          <View key={p.label} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
            <View style={st.barTrack}>
              <View style={[st.bar, { height: `${Math.max(3, (p.gross / max) * 100)}%` }]}>
                <View style={[st.barNet, { height: `${p.gross ? (p.net / p.gross) * 100 : 0}%` }]} />
              </View>
            </View>
            <T v="labelSm" color={colors.onSurfaceVariant}>{p.label}</T>
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={st.legend}><View style={[st.swatch, { backgroundColor: colors.gold }]} /><T v="bodySm">Sales</T></View>
        <View style={st.legend}><View style={[st.swatch, { backgroundColor: colors.primary }]} /><T v="bodySm">Your earnings</T></View>
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.header, borderRadius: radius.lg, padding: space.lg },
  logo: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.surface, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  notice: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#FFF1D6', borderRadius: radius.md, padding: space.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  stat: { flexBasis: '48%', flexGrow: 1, backgroundColor: colors.surface, borderRadius: radius.md, padding: space.md, gap: 2, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.outlineVariant },
  card: { backgroundColor: colors.surface, borderRadius: radius.md, padding: space.md, gap: space.sm, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.outlineVariant },
  cardHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  action: { flexBasis: '31%', flexGrow: 1, alignItems: 'center', gap: 6, backgroundColor: colors.surface, borderRadius: radius.md, paddingVertical: space.md, paddingHorizontal: 4, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.outlineVariant },
  actionIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surfaceLow, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: 6, right: 10, minWidth: 20, height: 20, borderRadius: 10, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4 },
  thumb: { width: 40, height: 40, borderRadius: radius.sm, backgroundColor: colors.surfaceContainer },
  chart: { flexDirection: 'row', height: 130, gap: 6, alignItems: 'stretch' },
  barTrack: { flex: 1, width: '70%', justifyContent: 'flex-end', alignItems: 'stretch' },
  bar: { width: '100%', backgroundColor: colors.gold, borderRadius: 4, justifyContent: 'flex-end', overflow: 'hidden' },
  barNet: { width: '100%', backgroundColor: colors.primary },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  swatch: { width: 10, height: 10, borderRadius: 2 },
});
