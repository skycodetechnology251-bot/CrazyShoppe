import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { Check, CodeRow, FilePick, FormError, Options, Section, useOtp } from '@/components/FormBits';
import { BankFields, KycForm, PlanPicker, useBankForm } from '@/components/SellerForms';
import { BackBar } from '@/components/TopBar';
import { Button, ErrorState, Field, Icon, Loading, T } from '@/components/ui';
import { api, ApiError, type PickedFile } from '@/lib/api';
import type { SellerSetup, SellerStatus, SellerType } from '@/lib/types';
import { isFreePlan, planMode, sellsPlans } from '@/lib/plans';
import { useAuth } from '@/store/auth';
import { colors, radius, space } from '@/theme';

const STEPS = ['Your shop', 'Verification', 'Plan & bank'];

const TYPE_NOTE: Record<string, string> = {
  vendor: 'Retailers sell to shoppers. Plan prices depend on the kind of business, and no plan takes a commission.',
  wholesaler: 'Wholesalers sell in bulk to shops and businesses, with minimum orders and bulk prices.',
  manufacturer: 'Manufacturers appear on the Manufacturers page for bulk buyers, with minimum orders and bulk prices.',
};

/** "Sell on CrazyShoppe": the whole seller sign-up inside the app (account, shop, GST or PAN + Aadhaar, plan and bank). */
export default function Sell() {
  const user = useAuth((s) => s.user);
  const setup = useQuery({ queryKey: ['seller-setup'], queryFn: api.sellerSetup, staleTime: 5 * 60_000 });
  const status = useQuery({ queryKey: ['seller-status'], queryFn: api.sellerStatus, enabled: !!user?.seller, retry: 0 });
  const seller = status.data?.seller ?? null;
  const step = !user?.seller ? 1 : seller ? (seller.next_step ?? 4) : 0;

  let body;
  if (setup.isPending || (user?.seller && status.isPending)) body = <Loading />;
  else if (setup.isError) body = <ErrorState error={setup.error} onRetry={() => setup.refetch()} />;
  else if (user && !user.seller && (user.role === 'admin' || user.tailor)) {
    body = (
      <Section title="Use a separate account" icon="info">
        <T v="bodyMd" color={colors.onSurfaceVariant}>{user.role === 'admin' ? 'Admin accounts cannot open a shop.' : 'Tailor accounts cannot also open a shop.'} Sign out and register as a seller with another email.</T>
      </Section>
    );
  } else if (step === 1) body = <StepShop setup={setup.data} />;
  else if (step === 2 && seller) body = <StepVerify seller={seller} setup={setup.data} />;
  else if (step === 3 && seller) body = <StepPlan seller={seller} setup={setup.data} />;
  else if (seller) body = <Done seller={seller} />;
  else body = <ErrorState error={status.error} onRetry={() => status.refetch()} />;

  return (
    <View style={{ flex: 1 }}>
      <BackBar title="Sell on CrazyShoppe" />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={{ padding: space.page, gap: space.md, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
          {step >= 1 && step <= 3 ? <Stepper step={step} /> : null}
          {body}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

function Stepper({ step }: { step: number }) {
  return (
    <View style={st.stepper}>
      {STEPS.map((label, i) => {
        const n = i + 1;
        const done = n < step;
        const on = n === step;
        return (
          <View key={label} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
            <View style={[st.dot, done && st.dotDone, on && st.dotOn]}>
              {done ? <Icon name="check" size={16} color={colors.onPrimary} /> : <T v="labelMd" color={on ? colors.onGold : colors.onSurfaceVariant}>{n}</T>}
            </View>
            <T v="labelSm" color={on ? colors.onSurface : colors.onSurfaceVariant}>{label}</T>
          </View>
        );
      })}
    </View>
  );
}

/** Step 1: the account (for new people, with the sign-up codes) and the shop details. */
function StepShop({ setup }: { setup: SellerSetup | undefined }) {
  const qc = useQueryClient();
  const user = useAuth((s) => s.user);
  const signIn = useAuth((s) => s.signIn);
  const needEmail = !user && !!setup?.signup_otp.email;
  const needSms = !user && !!setup?.signup_otp.sms;
  const [f, setF] = useState({
    name: '', email: '', phone: '', password: '', password_confirmation: '', email_otp: '', phone_otp: '',
    store_name: '', location: '', seller_type: 'vendor' as SellerType, category_focus: '', tagline: '', description: '', local_pickup: false,
  });
  const [logo, setLogo] = useState<PickedFile | null>(null);
  const set = (k: keyof typeof f) => (v: string) => setF({ ...f, [k]: v });
  const emailOtp = useOtp('email');
  const smsOtp = useOtp('sms');
  const m = useMutation({
    mutationFn: () => {
      const shop = { store_name: f.store_name.trim(), location: f.location.trim(), seller_type: f.seller_type, category_focus: f.category_focus || undefined, tagline: f.tagline.trim() || undefined, description: f.description.trim() || undefined, local_pickup: f.local_pickup, logo };
      const account = user ? {} : {
        name: f.name.trim(), email: f.email.trim(), phone: f.phone.trim() || undefined, password: f.password, password_confirmation: f.password_confirmation || f.password,
        email_otp: needEmail ? f.email_otp : undefined, phone_otp: needSms ? f.phone_otp : undefined,
      };
      return api.sellerRegister({ ...account, ...shop });
    },
    onSuccess: async (r) => {
      if (r.token) await signIn(r.token, r.user);
      else useAuth.getState().setUser({ ...(useAuth.getState().user ?? r.user), seller: r.user.seller });
      qc.setQueryData(['seller-status'], { seller: r.seller });
      qc.invalidateQueries({ queryKey: ['seller-setup'] }); // plans depend on the kind of seller
    },
  });
  const err = m.error instanceof ApiError ? m.error : null;
  const accountReady = !!user || (!!f.name && f.email.includes('@') && f.password.length >= 8 && (!needSms || !!f.phone) && (!needEmail || f.email_otp.length === 6) && (!needSms || f.phone_otp.length === 6));
  const ready = accountReady && !!f.store_name.trim() && !!f.location.trim();

  return (
    <>
      <View style={st.hero}>
        <T v="headlineLg" color={colors.onHeader}>Open your shop</T>
        <T v="bodyMd" color={colors.onHeaderMuted}>Three quick steps. Keep your GST certificate (or PAN and Aadhaar cards) and bank passbook handy.</T>
      </View>
      {!user ? (
        <Section title="Your account" icon="person" sub="You'll use this email and password to sign in to your seller panel.">
          <Field label="Full name" value={f.name} onChangeText={set('name')} autoComplete="name" error={err?.field('name')} />
          <Field label="Email" value={f.email} onChangeText={set('email')} keyboardType="email-address" autoCapitalize="none" autoComplete="email" error={err?.field('email')} />
          {needEmail ? (
            <CodeRow label="Email code" value={f.email_otp} onChange={set('email_otp')} error={err?.field('email_otp')}
              onSend={() => emailOtp.send(f.email.trim())} sending={emailOtp.sending} wait={emailOtp.wait} note={emailOtp.note} disabled={!f.email.includes('@')} />
          ) : null}
          <Field label={needSms ? 'Mobile number' : 'Mobile number (optional)'} value={f.phone} onChangeText={set('phone')} keyboardType="phone-pad" autoComplete="tel" error={err?.field('phone')} />
          {needSms ? (
            <CodeRow label="SMS code" value={f.phone_otp} onChange={set('phone_otp')} error={err?.field('phone_otp')}
              onSend={() => smsOtp.send(f.phone.trim())} sending={smsOtp.sending} wait={smsOtp.wait} note={smsOtp.note} disabled={f.phone.replace(/\D+/g, '').length < 10} />
          ) : null}
          <Field label="Password (8+ characters)" value={f.password} onChangeText={set('password')} secureTextEntry autoComplete="new-password" error={err?.field('password')} />
          <Field label="Confirm password" value={f.password_confirmation} onChangeText={set('password_confirmation')} secureTextEntry autoComplete="new-password" />
        </Section>
      ) : (
        <Section title={`Signed in as ${user.name}`} icon="person"><T v="bodyMd" color={colors.onSurfaceVariant}>Your shop will be opened on {user.email}.</T></Section>
      )}
      <Section title="Your shop" icon="storefront">
        <Options label="You are a" value={f.seller_type} onChange={(v) => setF({ ...f, seller_type: v })} options={(setup?.seller_types ?? [{ key: 'vendor', label: 'Retailer' }]).map((t) => ({ value: t.key, label: t.label }))} />
        <T v="bodySm" color={colors.onSurfaceVariant}>{TYPE_NOTE[f.seller_type] ?? TYPE_NOTE.vendor}</T>
        <Field label="Shop name" value={f.store_name} onChangeText={set('store_name')} error={err?.field('store_name')} />
        <Field label="City / location" value={f.location} onChangeText={set('location')} placeholder="Jaipur, Rajasthan" error={err?.field('location')} />
        {setup?.category_focus.length ? (
          <Options label="What do you mainly sell? (optional)" value={f.category_focus} onChange={set('category_focus')} options={setup.category_focus.map((c) => ({ value: c, label: c }))} />
        ) : null}
        <Field label="Tagline (optional)" value={f.tagline} onChangeText={set('tagline')} maxLength={160} placeholder="Handwoven sarees from Jaipur" />
        <Field label="About your shop (optional)" value={f.description} onChangeText={set('description')} multiline style={{ minHeight: 80, textAlignVertical: 'top' }} />
        <FilePick label="Shop logo (optional)" value={logo} onChange={setLogo} pdf={false} square error={err?.field('logo')} />
        <Check value={f.local_pickup} onChange={(v) => setF({ ...f, local_pickup: v })}>Shoppers can pick up orders from my location</Check>
      </Section>
      <FormError error={m.error} shown={['name', 'email', 'phone', 'password', 'email_otp', 'phone_otp', 'store_name', 'location', 'logo']} />
      <Button title={user ? 'Continue' : 'Create account & continue'} icon="arrow_forward" loading={m.isPending} disabled={!ready} onPress={() => m.mutate()} />
    </>
  );
}

function StepVerify({ seller, setup }: { seller: SellerStatus; setup: SellerSetup | undefined }) {
  const qc = useQueryClient();
  const m = useMutation({
    mutationFn: (v: Record<string, unknown>) => api.sellerOnboarding(2, v),
    onSuccess: (r) => qc.setQueryData(['seller-status'], r),
  });
  return (
    <>
      <Section title="Verify your business" icon="verified_user" sub="The marketplace team checks these details before your shop goes live. Documents are kept private.">
        <KycForm status={seller} setup={setup} error={m.error} loading={m.isPending} submitTitle="Save & continue" onSubmit={(v) => m.mutate(v)} />
      </Section>
      <FormError error={m.error} shown={['kyc_type', 'gstin', 'business_type', 'legal_name', 'business_address', 'gst_certificate', 'pan_number', 'pan_name', 'aadhaar_number', 'pan_card', 'aadhaar_front', 'aadhaar_back', 'confirm']} />
    </>
  );
}

function StepPlan({ seller, setup }: { seller: SellerStatus; setup: SellerSetup | undefined }) {
  const qc = useQueryClient();
  // Where the app may not sell plans, new shops start on the free one.
  const all = setup?.plans ?? [];
  const plans = sellsPlans(setup?.google_billing) || !all.some(isFreePlan) ? all : all.filter(isFreePlan);
  const [plan, setPlan] = useState<number | null>(seller.plan?.id ?? plans[0]?.id ?? null);
  const picked = plans.find((p) => p.id === plan);
  const paid = !!picked && !isFreePlan(picked);
  const [skip, setSkip] = useState(false);
  const [agree, setAgree] = useState(false);
  const bank = useBankForm(seller);
  const m = useMutation({
    mutationFn: () => api.sellerOnboarding(3, { plan_id: plan, agree, skip_bank: skip, ...(skip ? {} : bank.values()) }),
    onSuccess: async (r) => {
      qc.setQueryData(['seller-status'], r);
      await useAuth.getState().refresh();
    },
  });
  const err = m.error instanceof ApiError ? m.error : null;
  return (
    <>
      <Section title="Choose your plan" icon="workspace_premium" sub="CrazyShoppe takes no commission on any plan. Plans differ in how many products, staff and extras you get.">
        <PlanPicker plans={plans} value={plan} onChange={setPlan} error={err?.field('plan_id')} />
        {paid ? <T v="bodySm" color={colors.onSurfaceVariant}>You pay for this plan{planMode === 'on' ? ' with Razorpay' : ''} after sending your shop, under Seller panel → Plan & payment. Until then your shop runs on the Free plan.</T> : null}
      </Section>
      <Section title="Where should we pay you?" icon="account_balance" sub={`Earnings are paid to your bank account ${setup?.payout_hold_days ?? 15} days after each order is delivered.`}>
        <Check value={skip} onChange={setSkip}>Add my bank details later</Check>
        {skip ? <T v="bodySm" color={colors.onSurfaceVariant}>You can add them any time from Seller panel → Earnings. Payouts start once they are added.</T> : <BankFields form={bank} status={seller} error={m.error} />}
      </Section>
      <Check value={agree} onChange={setAgree} error={err?.field('agree')}>I agree to the CrazyShoppe seller terms.</Check>
      <FormError error={m.error} shown={['plan_id', 'agree', 'bank_name', 'account_holder', 'account_number', 'routing_number', 'passbook_front', 'passbook_back', 'aadhaar_front', 'aadhaar_back', 'pan_card', 'pan_card_back']} />
      <Button title="Submit my shop" icon="rocket_launch" loading={m.isPending} disabled={!plan || !agree} onPress={() => m.mutate()} />
    </>
  );
}

function Done({ seller }: { seller: SellerStatus }) {
  const router = useRouter();
  return (
    <View style={{ gap: space.md }}>
      <View style={[st.hero, { alignItems: 'center' }]}>
        <View style={st.doneIcon}><Icon name={seller.approved ? 'celebration' : 'hourglass_top'} size={36} color={colors.onPrimary} /></View>
        <T v="headlineLg" color={colors.onHeader} style={{ textAlign: 'center' }}>{seller.approved ? `${seller.name} is live!` : 'Your shop is in review'}</T>
        <T v="bodyMd" color={colors.onHeaderMuted} style={{ textAlign: 'center' }}>
          {seller.approved ? 'Add your products and start selling.' : 'We will notify you once the CrazyShoppe team approves your shop. You can add products in the meantime.'}
        </T>
      </View>
      <Button title="Open seller panel" icon="space_dashboard" onPress={() => router.replace('/seller')} />
      <Button title="Add your first product" kind="outline" icon="add" onPress={() => router.replace({ pathname: '/seller/products/[id]', params: { id: 'new' } })} />
    </View>
  );
}

const st = StyleSheet.create({
  stepper: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: radius.lg, paddingVertical: space.md, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.outlineVariant },
  dot: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.surfaceContainer, alignItems: 'center', justifyContent: 'center' },
  dotOn: { backgroundColor: colors.gold },
  dotDone: { backgroundColor: colors.success },
  hero: { backgroundColor: colors.header, borderRadius: radius.lg, padding: space.lg, gap: 6 },
  doneIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
});
