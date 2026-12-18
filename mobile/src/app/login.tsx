import { useMutation } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { Link, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Field, Icon, T } from '@/components/ui';
import { SellerInvite } from '@/components/SellerInvite';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/store/auth';
import { colors, space } from '@/theme';

export default function Login() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { next } = useLocalSearchParams<{ next?: string }>();
  const signIn = useAuth((s) => s.signIn);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const m = useMutation({
    mutationFn: () => api.login(email.trim(), password),
    onSuccess: async (r) => {
      await signIn(r.token, r.user);
      await useAuth.getState().refresh();
      const u = useAuth.getState().user;
      if (next) router.replace(next as Href);
      else if (u?.seller) router.replace(u.seller.ready ? '/seller' : '/sell');
      else if (router.canGoBack()) router.back();
      else router.replace('/');
    },
  });
  const err = m.error instanceof ApiError ? m.error : null;

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.surface }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: space.xl, paddingTop: insets.top + space.lg, gap: space.lg }} keyboardShouldPersistTaps="handled">
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} accessibilityLabel="Close" hitSlop={10} style={{ alignSelf: 'flex-end' }}>
          <Icon name="close" />
        </Pressable>
        <Image source={require('../../assets/logo.png')} style={{ width: 180, height: 38, alignSelf: 'center' }} contentFit="contain" />
        <View style={{ gap: 4 }}>
          <T v="headlineLg">Welcome back</T>
          <T v="bodyMd" color={colors.onSurfaceVariant}>Sign in to check out, track orders and get offers.</T>
        </View>
        <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" error={err?.field('email')} />
        <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="password" error={err?.field('password')} onSubmitEditing={() => m.mutate()} />
        {err && !err.field('email') && !err.field('password') ? <T v="bodySm" color={colors.error}>{err.message}</T> : null}
        <Button title="Sign In" loading={m.isPending} disabled={!email || !password} onPress={() => m.mutate()} />
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 4 }}>
          <T v="bodyMd">New to CrazyShoppe?</T>
          <Link replace href={{ pathname: '/register', params: next ? { next } : {} }}><T v="labelLg" color={colors.primary}>Create an account</T></Link>
        </View>
        <SellerInvite replace signIn />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
