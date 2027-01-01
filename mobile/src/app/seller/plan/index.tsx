import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { Alert, Platform, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Section } from '@/components/FormBits';
import { SellerGate, StatusPill } from '@/components/SellerBits';
import { BackBar } from '@/components/TopBar';
import { Button, Chip, ErrorState, Icon, Loading, T } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { getSiteUrl } from '@/lib/config';
import { money, shortDate } from '@/lib/format';
import { useLostPurchases } from '@/lib/hooks';
import { cyclePrice, periodText, planAction, planMode, sellsPlans, startCycle } from '@/lib/plans';
import type { PlanOffer, SellerPlanState } from '@/lib/types';
import { colors, radius, space } from '@/theme';

export default function SellerPlan() {
  return (
    <SellerGate>
      <PlanScreen />
    </SellerGate>
  );
}

function PlanScreen() {
  const q = useQuery({ queryKey: ['seller-plan'], queryFn: api.sellerPlan });
  const planPayments = sellsPlans(q.data?.google_billing);
  useLostPurchases();
  const old = planMode === 'on' && q.error instanceof ApiError && q.error.status === 404; // the website is older than 1.34.0
  return (
    <View style={{ flex: 1 }}>
      <BackBar title={planPayments || planMode === 'on' ? 'Plan & payment' : 'My plan'} />
      {q.isPending ? <Loading /> : old ? (
        <View style={{ padding: space.page, gap: space.md }}>
          <T v="bodyMd">Paying in the app is not ready on this shop yet. You can manage your plan on the website.</T>
          <Button title="Open my plan on the website" icon="open_in_new" onPress={() => WebBrowser.openBrowserAsync(`${getSiteUrl()}/vendor/subscription`)} />
        </View>
      ) : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : (
        <ScrollView contentContainerStyle={{ padding: space.page, gap: space.md, paddingBottom: 40 }} refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => { q.refetch(); }} />}>
          <Current s={q.data} features={!planPayments} />
          {planPayments ? <Offers s={q.data} /> : null}
          {planPayments ? <Renewal s={q.data} /> : null}
          {planPayments && q.data.invoices.length ? <Invoices s={q.data} /> : null}
        </ScrollView>
      )}
    </View>
  );
}

function Current({ s, features }: { s: SellerPlanState; features: boolean }) {
  const c = s.current;
  const line = c.in_grace && c.grace_ends_at ? `Ended. It keeps working until ${shortDate(c.grace_ends_at)}.`
    : c.expired ? 'This plan has ended.'
      : c.expires_at ? `${c.on_trial ? 'Free trial' : 'Active'} until ${shortDate(c.expires_at)}` : c.free ? 'Free, with no end date' : 'No end date';
  return (
    <View style={st.hero}>
      <T v="bodyMd" color={colors.onHeaderMuted}>Your plan</T>
      <T v="displayLg" color={colors.onHeader}>{c.plan?.name ?? 'No plan'}</T>
      <T v="bodyMd" color={colors.onHeaderMuted}>{line}</T>
      {c.next ? <T v="bodyMd" color={colors.onHeaderMuted}>Then your shop moves to {c.next.name}{c.next.paid ? ', which is already paid' : ''}.</T> : null}
      {features && c.plan ? c.plan.features.map((f) => <Feature key={f} text={f} />) : null}
    </View>
  );
}

function Offers({ s }: { s: SellerPlanState }) {
  const router = useRouter();
  const refresh = usePlanRefresh();
  const [cycle, setCycle] = useState(() => startCycle(s));
  const choose = useMutation({
    mutationFn: (p: PlanOffer) => api.sellerPlanChoose(p.id, p.free ? 'monthly' : cycle),
    onSuccess: (r) => {
      refresh();
      if ((r.payment || r.google) && r.invoice) router.push({ pathname: '/seller/plan/pay', params: { invoice: String(r.invoice.id) } });
      else if (r.message) tell('Your plan', r.message);
    },
    onError: (e) => tell('Not changed', e instanceof Error ? e.message : 'Try again.'),
  });
  const trial = useMutation({
    mutationFn: (p: PlanOffer) => api.sellerPlanAct('trial', { plan_id: p.id }),
    onSuccess: (r) => { refresh(); tell('Trial started', r.message ?? ''); },
    onError: (e) => tell('Not started', e instanceof Error ? e.message : 'Try again.'),
  });
  const busy = choose.isPending || trial.isPending;
  const pick = (p: PlanOffer) => (p.free && !s.current.free
    ? confirm(`Move to ${p.name}?`, s.current.expires_at ? `You keep ${s.current.plan?.name} until ${shortDate(s.current.expires_at)}.` : 'Your products, orders and invoices stay.', 'Move', () => choose.mutate(p))
    : choose.mutate(p));
  return (
    <>
      {s.due ? (
        <View style={st.due}>
          <T v="titleMd">{s.due.description}</T>
          <T v="bodyMd">{money(s.due.total)} to pay. The plan starts once it is paid.</T>
          {s.online_payment || planMode === 'google'
            ? <Button kind="buy" icon="payments" title={`Pay ${money(s.due.total)}`} onPress={() => router.push({ pathname: '/seller/plan/pay', params: { invoice: String(s.due!.id) } })} />
            : <T v="bodySm" color={colors.onSurfaceVariant}>Online payment is not set up yet. Pay the marketplace as agreed with them, quoting {s.due.number}.</T>}
        </View>
      ) : null}
      {s.cycles.length > 1 ? (
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          {s.cycles.map((c) => <Chip key={c.key} label={c.label} active={cycle === c.key} onPress={() => setCycle(c.key)} />)}
        </View>
      ) : null}
      {s.plans.map((p) => {
        const price = cyclePrice(p, cycle);
        const action = planAction(p, s, cycle);
        return (
          <View key={p.id} style={[st.plan, p.current && st.planOn]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <T v="titleLg" style={{ flex: 1 }}>{p.name}</T>
              {p.current ? <StatusPill status="active" label="Your plan" /> : p.is_popular ? <StatusPill status="processing" label="Popular" /> : null}
            </View>
            {p.tagline ? <T v="bodySm" color={colors.onSurfaceVariant}>{p.tagline}</T> : null}
            {p.free ? <T v="headlineMd">Free</T> : price ? (
              <View style={{ gap: 2 }}>
                <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6, flexWrap: 'wrap' }}>
                  <T v="headlineMd">{money(price.sale_price)}</T>
                  <T v="bodyMd" color={colors.onSurfaceVariant}>for {periodText(price.months)}{s.tax_rate > 0 ? ` + ${s.tax_rate}% GST` : ''}</T>
                  {price.sale_price < price.price ? <T v="bodyMd" color={colors.outline} style={{ textDecorationLine: 'line-through' }}>{money(price.price)}</T> : null}
                </View>
                {price.months > 1 ? (
                  <T v="bodySm" color={colors.onSurfaceVariant}>
                    {price.saving ? <T v="labelMd" color={colors.success}>Save {price.saving}% · </T> : null}{money(price.sale_price / price.months)} a month{price.saving && price.full_price ? `, instead of ${money(price.full_price / price.months)}` : ''}
                  </T>
                ) : null}
                {p.offer ? <T v="labelMd" color={colors.success}>{p.offer.label}: {p.offer.percent}% off{p.offer.ends_at ? ` until ${shortDate(p.offer.ends_at)}` : ''}</T> : null}
              </View>
            ) : <T v="bodyMd" color={colors.onSurfaceVariant}>Not sold for this period</T>}
            {p.features.map((f) => <Feature key={f} text={f} />)}
            {p.trial_days ? <Button small kind="outline" title={`Try free for ${p.trial_days} days`} disabled={busy} onPress={() => trial.mutate(p)} /> : null}
            {action ? <Button kind={p.current || p.free ? 'outline' : 'primary'} title={action} disabled={busy} loading={choose.isPending && choose.variables?.id === p.id} onPress={() => pick(p)} /> : null}
          </View>
        );
      })}
      <T v="bodySm" color={colors.onSurfaceVariant}>A bigger plan starts as soon as it is paid, and the unused part of your current plan is taken off its price{planMode === 'google' ? ', or added as extra days when you pay through Google Play' : ''}. A smaller plan starts when your paid period ends. {planMode === 'google' ? 'Google asks how you want to pay: through Google Play or with Razorpay.' : 'Payments are processed by Razorpay.'}</T>
    </>
  );
}

function Renewal({ s }: { s: SellerPlanState }) {
  const refresh = usePlanRefresh();
  const act = useMutation({
    mutationFn: (d: { what: 'cancel' | 'resume' | 'auto-renew'; on?: boolean }) => api.sellerPlanAct(d.what, d.what === 'auto-renew' ? { on: d.on } : {}),
    onSuccess: async (r) => {
      if (r.url) await WebBrowser.openBrowserAsync(r.url);
      else if (r.message) tell('Your plan', r.message);
      refresh();
    },
    onError: (e) => tell('Not changed', e instanceof Error ? e.message : 'Try again.'),
  });
  const c = s.current;
  if (c.free || !c.expires_at || c.expired) return null;
  return (
    <Section title="Renewal" icon="autorenew">
      <T v="bodyMd" color={colors.onSurfaceVariant}>
        {c.auto_renew === 'on' ? `Your plan renews by itself on ${shortDate(c.expires_at)} through the payment you approved with Razorpay.`
          : c.auto_renew === 'waiting' ? 'Waiting for Razorpay to confirm automatic renewal.'
            : 'You renew the plan yourself; nothing is charged without you. We remind you 7, 3 and 1 days before it ends.'}
      </T>
      {c.auto_renew === 'off' && planMode === 'on' ? <Button kind="outline" title="Renew automatically" disabled={act.isPending} onPress={() => act.mutate({ what: 'auto-renew', on: true })} /> : null}
      {c.auto_renew === 'on' || c.auto_renew === 'waiting' ? <Button kind="outline" title="Switch off automatic renewal" disabled={act.isPending} onPress={() => act.mutate({ what: 'auto-renew', on: false })} /> : null}
      {c.can_resume ? <Button kind="outline" title={`Keep ${c.plan?.name}`} disabled={act.isPending} onPress={() => act.mutate({ what: 'resume' })} /> : null}
      {c.can_cancel ? <Button kind="ghost" title="Cancel subscription" disabled={act.isPending} onPress={() => confirm('Cancel the subscription?', `It keeps working until ${shortDate(c.expires_at)}.`, 'Cancel subscription', () => act.mutate({ what: 'cancel' }))} /> : null}
    </Section>
  );
}

function Invoices({ s }: { s: SellerPlanState }) {
  return (
    <Section title="Plan invoices" icon="receipt_long">
      {s.invoices.map((i) => (
        <View key={i.id} style={st.row}>
          <View style={{ flex: 1 }}>
            <T v="titleSm">{i.description}</T>
            <T v="bodySm" color={colors.onSurfaceVariant}>{i.number} · {shortDate(i.issued_at)}</T>
          </View>
          <View style={{ alignItems: 'flex-end', gap: 2 }}>
            <T v="titleSm">{money(i.total)}</T>
            <StatusPill status={i.status === 'paid' ? 'paid' : 'pending'} label={i.status === 'paid' ? 'Paid' : i.status === 'refunded' ? 'Refunded' : 'To pay'} />
          </View>
        </View>
      ))}
    </Section>
  );
}

function Feature({ text }: { text: string }) {
  return <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}><Icon name="check" size={14} color={colors.success} /><T v="bodySm" style={{ flex: 1 }}>{text}</T></View>;
}

function usePlanRefresh() {
  const qc = useQueryClient();
  return () => {
    for (const k of ['seller-plan', 'seller-dashboard', 'seller-status', 'seller-product-form']) qc.invalidateQueries({ queryKey: [k] });
  };
}

function tell(title: string, body: string) {
  if (Platform.OS === 'web') window.alert(`${title}\n${body}`);
  else Alert.alert(title, body);
}

function confirm(title: string, body: string, yes: string, go: () => void) {
  if (Platform.OS === 'web') {
    if (window.confirm(`${title}\n${body}`)) go();
  } else Alert.alert(title, body, [{ text: 'Not now', style: 'cancel' }, { text: yes, onPress: go }]);
}

const st = StyleSheet.create({
  hero: { backgroundColor: colors.header, borderRadius: radius.lg, padding: space.lg, gap: 4 },
  due: { backgroundColor: '#FFF1D6', borderRadius: radius.md, padding: space.md, gap: space.sm },
  plan: { borderWidth: 1, borderColor: colors.outlineVariant, borderRadius: radius.md, padding: space.md, gap: space.sm, backgroundColor: colors.surface },
  planOn: { borderColor: colors.primary, borderWidth: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4 },
});
