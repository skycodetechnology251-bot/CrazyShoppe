import { useMutation } from '@tanstack/react-query';
import { Link, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Field, Icon, T } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useShopConfig } from '@/lib/hooks';
import { useAuth } from '@/store/auth';
import { colors, radius, space } from '@/theme';

/** "Send code" button with a cooldown, and the message the server sent back. */
function useOtp(channel: 'email' | 'sms') {
  const [wait, setWait] = useState(0);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);
  const m = useMutation({
    mutationFn: (target: string) => api.sendOtp(channel, target),
    onSuccess: (r) => {
      setNote({ ok: r.ok, text: r.message });
      setWait(r.retry_after || 0);
    },
    onError: (e) => {
      const msg = e instanceof ApiError ? e.message : 'Could not send the code.';
      setNote({ ok: false, text: msg });
      const retry = Number((msg.match(/wait (\d+) seconds/) || [])[1] || 0);
      if (retry) setWait(retry);
    },
  });
  return { send: m.mutate, sending: m.isPending, wait, note };
}

function CodeRow({ label, value, onChange, onSend, sending, wait, disabled, note, error }: {
  label: string; value: string; onChange: (v: string) => void; onSend: () => void; sending: boolean; wait: number; disabled: boolean;
  note: { ok: boolean; text: string } | null; error?: string;
}) {
  return (
    <View style={{ gap: 6 }}>
      <View style={st.codeRow}>
        <View style={{ flex: 1 }}>
          <Field label={label} value={value} onChangeText={(v) => onChange(v.replace(/\D+/g, '').slice(0, 6))} keyboardType="number-pad" autoComplete="one-time-code" textContentType="oneTimeCode" maxLength={6} placeholder="6-digit code" />
        </View>
        <Pressable onPress={onSend} disabled={disabled || sending || wait > 0} style={[st.send, (disabled || sending || wait > 0) && { opacity: 0.5 }]} accessibilityRole="button">
          <T v="labelMd" color={colors.onPrimary}>{sending ? 'Sending…' : wait > 0 ? `Resend in ${wait}s` : 'Send code'}</T>
        </Pressable>
      </View>
      {error ? <T v="bodySm" color={colors.error}>{error}</T> : null}
      {note ? <T v="bodySm" color={note.ok ? colors.success : colors.error}>{note.text}</T> : null}
    </View>
  );
}

export default function Register() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { next } = useLocalSearchParams<{ next?: string }>();
  const signIn = useAuth((s) => s.signIn);
  const { data: config } = useShopConfig();
  const needEmail = !!config?.signup_otp?.email;
  const needSms = !!config?.signup_otp?.sms;
  const [f, setF] = useState({ name: '', email: '', phone: '', password: '', password_confirmation: '', email_otp: '', phone_otp: '' });
  const set = (k: keyof typeof f) => (v: string) => setF({ ...f, [k]: v });
  const emailOtp = useOtp('email');
  const smsOtp = useOtp('sms');
  const m = useMutation({
    mutationFn: () =>
      api.register({
        name: f.name,
        email: f.email.trim(),
        phone: f.phone.trim() || undefined,
        password: f.password,
        password_confirmation: f.password_confirmation || f.password,
        email_otp: needEmail ? f.email_otp : undefined,
        phone_otp: needSms ? f.phone_otp : undefined,
      }),
    onSuccess: async (r) => {
      await signIn(r.token, r.user);
      await useAuth.getState().refresh();
      if (next) router.replace(next as Href);
      else if (router.canGoBack()) router.back();
      else router.replace('/');
    },
  });
  const err = m.error instanceof ApiError ? m.error : null;
  const ready = !!f.name && !!f.email && !!f.password && (!needSms || !!f.phone) && (!needEmail || f.email_otp.length === 6) && (!needSms || f.phone_otp.length === 6);

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.surface }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: space.xl, paddingTop: insets.top + space.lg, gap: space.md }} keyboardShouldPersistTaps="handled">
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} accessibilityLabel="Close" hitSlop={10} style={{ alignSelf: 'flex-end' }}>
          <Icon name="close" />
        </Pressable>
        <View style={{ gap: 4 }}>
          <T v="headlineLg">Create your account</T>
          <T v="bodyMd" color={colors.onSurfaceVariant}>Get 10% off your first order with code WELCOME10.</T>
        </View>
        <Field label="Full name" value={f.name} onChangeText={set('name')} autoComplete="name" error={err?.field('name')} />
        <Field label="Email" value={f.email} onChangeText={set('email')} keyboardType="email-address" autoCapitalize="none" autoComplete="email" error={err?.field('email')} />
        {needEmail ? (
          <CodeRow
            label="Email code" value={f.email_otp} onChange={set('email_otp')} error={err?.field('email_otp')}
            onSend={() => emailOtp.send(f.email.trim())} sending={emailOtp.sending} wait={emailOtp.wait} note={emailOtp.note} disabled={!f.email.includes('@')}
          />
        ) : null}
        <Field label={needSms ? 'Mobile number' : 'Phone (optional)'} value={f.phone} onChangeText={set('phone')} keyboardType="phone-pad" autoComplete="tel" error={err?.field('phone')} />
        {needSms ? (
          <CodeRow
            label="SMS code" value={f.phone_otp} onChange={set('phone_otp')} error={err?.field('phone_otp')}
            onSend={() => smsOtp.send(f.phone.trim())} sending={smsOtp.sending} wait={smsOtp.wait} note={smsOtp.note} disabled={f.phone.replace(/\D+/g, '').length < 10}
          />
        ) : null}
        <Field label="Password (8+ characters)" value={f.password} onChangeText={set('password')} secureTextEntry autoComplete="new-password" error={err?.field('password')} />
        <Field label="Confirm password" value={f.password_confirmation} onChangeText={set('password_confirmation')} secureTextEntry autoComplete="new-password" />
        {err && !Object.keys(err.errors).length ? <T v="bodySm" color={colors.error}>{err.message}</T> : null}
        <Button title="Create Account" loading={m.isPending} disabled={!ready} onPress={() => m.mutate()} />
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 4 }}>
          <T v="bodyMd">Already have an account?</T>
          <Link replace href={{ pathname: '/login', params: next ? { next } : {} }}><T v="labelLg" color={colors.primary}>Sign in</T></Link>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const st = StyleSheet.create({
  codeRow: { flexDirection: 'row', alignItems: 'stretch', gap: 8 },
  send: { backgroundColor: colors.primary, borderRadius: radius.md, paddingHorizontal: 14, alignSelf: 'stretch', marginTop: 20, alignItems: 'center', justifyContent: 'center' },
});
