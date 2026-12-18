import { useMutation, useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { Check, CodeRow, FilePick, FormError, Section, useOtp } from '@/components/FormBits';
import { BackBar } from '@/components/TopBar';
import { Button, ErrorState, Field, Icon, Loading, T } from '@/components/ui';
import { api, ApiError, type PickedFile } from '@/lib/api';
import type { TailorStatus } from '@/lib/types';
import { useAuth } from '@/store/auth';
import { colors, radius, space } from '@/theme';

/** "Join as a tailor": the tailor sign-up inside the app. */
export default function TailorJoin() {
  const router = useRouter();
  const user = useAuth((s) => s.user);
  const signIn = useAuth((s) => s.signIn);
  const setup = useQuery({ queryKey: ['tailor-setup'], queryFn: api.tailorSetup, staleTime: 5 * 60_000 });
  const needEmail = !user && !!setup.data?.signup_otp.email;
  const needSms = !user && !!setup.data?.signup_otp.sms;
  const [f, setF] = useState({
    name: '', email: '', password: '', password_confirmation: '', email_otp: '', phone_otp: '',
    shop_name: '', phone: user?.phone ?? '', whatsapp: '', city: user?.city ?? '', state: '', pincode: '', address: '', tagline: '', bio: '',
    experience_years: '', turnaround_days: '', starting_price: '', other_specialities: '', home_visit: false, terms: false,
  });
  const [specs, setSpecs] = useState<string[]>([]);
  const [photo, setPhoto] = useState<PickedFile | null>(null);
  const [done, setDone] = useState<TailorStatus | null>(null);
  const set = (k: keyof typeof f) => (v: string) => setF({ ...f, [k]: v });
  const emailOtp = useOtp('email');
  const smsOtp = useOtp('sms');
  const m = useMutation({
    mutationFn: () => api.tailorRegister({
      ...(user ? {} : { name: f.name.trim(), email: f.email.trim(), password: f.password, password_confirmation: f.password_confirmation || f.password, email_otp: needEmail ? f.email_otp : undefined, phone_otp: needSms ? f.phone_otp : undefined }),
      shop_name: f.shop_name.trim(), phone: f.phone.trim(), whatsapp: f.whatsapp.trim() || undefined, city: f.city.trim(), state: f.state.trim() || undefined, pincode: f.pincode.trim() || undefined,
      address: f.address.trim() || undefined, tagline: f.tagline.trim() || undefined, bio: f.bio.trim() || undefined, specialities: specs, other_specialities: f.other_specialities.trim() || undefined,
      experience_years: f.experience_years || undefined, turnaround_days: f.turnaround_days || undefined, starting_price: f.starting_price || undefined, home_visit: f.home_visit, terms: f.terms, photo_file: photo,
    }),
    onSuccess: async (r) => {
      if (r.token) await signIn(r.token, r.user);
      else useAuth.getState().setUser({ ...(useAuth.getState().user ?? r.user), tailor: r.user.tailor, role: r.user.role });
      setDone(r.tailor);
    },
  });
  const err = m.error instanceof ApiError ? m.error : null;
  const ready = (!!user || (!!f.name && f.email.includes('@') && f.password.length >= 8 && (!needEmail || f.email_otp.length === 6) && (!needSms || f.phone_otp.length === 6))) && !!f.shop_name && !!f.phone && !!f.city && f.terms;

  if (done || user?.tailor) {
    const t = done ?? null;
    return (
      <View style={{ flex: 1 }}>
        <BackBar title="Join as a tailor" />
        <View style={{ padding: space.page, gap: space.md }}>
          <View style={st.hero}>
            <Icon name="content_cut" size={36} color={colors.onHeader} />
            <T v="headlineLg" color={colors.onHeader}>{t ? `Welcome, ${t.shop_name}!` : 'You are a CrazyShoppe tailor'}</T>
            <T v="bodyMd" color={colors.onHeaderMuted}>
              {(t?.status ?? user?.tailor?.status) === 'approved' ? 'Your profile is live in the Bespoke Studio.' : 'Your profile goes live once the marketplace team approves it. We will send you a notification.'}
            </T>
          </View>
          <Button title="Add portfolio & price list" icon="photo_library" kind="outline" onPress={() => WebBrowser.openBrowserAsync(t?.web_url ?? '')} disabled={!t?.web_url} />
          <Button title="Back to shopping" onPress={() => router.replace('/')} />
        </View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <BackBar title="Join as a tailor" />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {setup.isPending ? <Loading /> : setup.isError ? <ErrorState error={setup.error} onRetry={() => setup.refetch()} /> : (
          <ScrollView contentContainerStyle={{ padding: space.page, gap: space.md, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
            <View style={st.hero}>
              <T v="headlineLg" color={colors.onHeader}>Get stitching orders</T>
              <T v="bodyMd" color={colors.onHeaderMuted}>Shoppers in your city find you in the Bespoke Studio and book you for stitching and alterations.</T>
            </View>
            {!user ? (
              <Section title="Your account" icon="person">
                <Field label="Your name" value={f.name} onChangeText={set('name')} error={err?.field('name')} />
                <Field label="Email" value={f.email} onChangeText={set('email')} keyboardType="email-address" autoCapitalize="none" error={err?.field('email')} />
                {needEmail ? <CodeRow label="Email code" value={f.email_otp} onChange={set('email_otp')} error={err?.field('email_otp')} onSend={() => emailOtp.send(f.email.trim())} sending={emailOtp.sending} wait={emailOtp.wait} note={emailOtp.note} disabled={!f.email.includes('@')} /> : null}
                <Field label="Password (8+ characters)" value={f.password} onChangeText={set('password')} secureTextEntry error={err?.field('password')} />
                <Field label="Confirm password" value={f.password_confirmation} onChangeText={set('password_confirmation')} secureTextEntry />
              </Section>
            ) : null}
            <Section title="Your tailoring shop" icon="content_cut">
              <Field label="Shop or business name" value={f.shop_name} onChangeText={set('shop_name')} error={err?.field('shop_name')} />
              <Field label="Mobile number" value={f.phone} onChangeText={set('phone')} keyboardType="phone-pad" error={err?.field('phone')} />
              {needSms ? <CodeRow label="SMS code" value={f.phone_otp} onChange={set('phone_otp')} error={err?.field('phone_otp')} onSend={() => smsOtp.send(f.phone.trim())} sending={smsOtp.sending} wait={smsOtp.wait} note={smsOtp.note} disabled={f.phone.replace(/\D+/g, '').length < 10} /> : null}
              <Field label="WhatsApp (optional)" value={f.whatsapp} onChangeText={set('whatsapp')} keyboardType="phone-pad" error={err?.field('whatsapp')} />
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <View style={{ flex: 1 }}><Field label="City" value={f.city} onChangeText={set('city')} error={err?.field('city')} /></View>
                <View style={{ flex: 1 }}><Field label="PIN code" value={f.pincode} onChangeText={set('pincode')} keyboardType="number-pad" maxLength={6} error={err?.field('pincode')} /></View>
              </View>
              <Field label="State (optional)" value={f.state} onChangeText={set('state')} />
              <Field label="Shop address (optional)" value={f.address} onChangeText={set('address')} multiline />
              <T v="labelMd" color={colors.onSurfaceVariant}>What do you stitch?</T>
              <View style={st.wrap}>
                {(setup.data?.specialities ?? []).map((s) => {
                  const on = specs.includes(s);
                  return (
                    <Pressable key={s} onPress={() => setSpecs(on ? specs.filter((x) => x !== s) : [...specs, s])} style={[st.pill, on && st.pillOn]}>
                      <T v="labelMd" color={on ? colors.onPrimary : colors.onSurface}>{s}</T>
                    </Pressable>
                  );
                })}
              </View>
              <Field label="Other skills (optional)" value={f.other_specialities} onChangeText={set('other_specialities')} />
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <View style={{ flex: 1 }}><Field label="Years of experience" value={f.experience_years} onChangeText={set('experience_years')} keyboardType="number-pad" /></View>
                <View style={{ flex: 1 }}><Field label="Days to deliver" value={f.turnaround_days} onChangeText={set('turnaround_days')} keyboardType="number-pad" /></View>
              </View>
              <Field label="Starting price (₹)" value={f.starting_price} onChangeText={set('starting_price')} keyboardType="decimal-pad" />
              <Field label="Tagline (optional)" value={f.tagline} onChangeText={set('tagline')} />
              <Field label="About you (optional)" value={f.bio} onChangeText={set('bio')} multiline style={{ minHeight: 80, textAlignVertical: 'top' }} />
              <FilePick label="Your photo or shop photo (optional)" value={photo} onChange={setPhoto} pdf={false} square error={err?.field('photo_file')} />
              <Check value={f.home_visit} onChange={(v) => setF({ ...f, home_visit: v })}>I can visit customers at home for measurements</Check>
            </Section>
            <Check value={f.terms} onChange={(v) => setF({ ...f, terms: v })} error={err?.field('terms')}>I agree to the CrazyShoppe tailor terms.</Check>
            <FormError error={m.error} shown={['name', 'email', 'password', 'email_otp', 'phone_otp', 'shop_name', 'phone', 'whatsapp', 'city', 'pincode', 'terms', 'photo_file']} />
            <Button title={user ? 'Join as a tailor' : 'Create account & join'} icon="content_cut" loading={m.isPending} disabled={!ready} onPress={() => m.mutate()} />
          </ScrollView>
        )}
      </KeyboardAvoidingView>
    </View>
  );
}

const st = StyleSheet.create({
  hero: { backgroundColor: colors.header, borderRadius: radius.lg, padding: space.lg, gap: 6 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.full, backgroundColor: colors.surfaceContainer },
  pillOn: { backgroundColor: colors.primary },
});
