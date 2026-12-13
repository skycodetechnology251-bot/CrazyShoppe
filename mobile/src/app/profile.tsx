import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { BackBar } from '@/components/TopBar';
import { Button, Card, Field, T } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/store/auth';
import { space } from '@/theme';

export default function Profile() {
  const router = useRouter();
  const user = useAuth((s) => s.user);
  const setUser = useAuth((s) => s.setUser);
  const [f, setF] = useState({
    name: user?.name ?? '', phone: user?.phone ?? '', address: user?.address ?? '', city: user?.city ?? '', postcode: user?.postcode ?? '', country: user?.country ?? '',
    current_password: '', password: '', password_confirmation: '',
  });
  const set = (k: keyof typeof f) => (v: string) => setF({ ...f, [k]: v });
  const m = useMutation({
    mutationFn: () => api.updateMe({ ...f, current_password: f.password ? f.current_password : undefined, password: f.password || undefined, password_confirmation: f.password ? f.password_confirmation : undefined }),
    onSuccess: (r) => {
      setUser({ ...user!, ...r.user });
      Alert.alert('Saved', 'Your details are updated.');
      router.back();
    },
  });
  const err = m.error instanceof ApiError ? m.error : null;
  if (!user) return null;
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <BackBar title="Profile & address" />
      <ScrollView contentContainerStyle={{ padding: space.page, gap: space.md, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <Card style={{ gap: 12 }}>
          <T v="titleMd">Your details</T>
          <Field label="Full name" value={f.name} onChangeText={set('name')} error={err?.field('name')} />
          <Field label="Phone" value={f.phone} onChangeText={set('phone')} keyboardType="phone-pad" error={err?.field('phone')} />
        </Card>
        <Card style={{ gap: 12 }}>
          <T v="titleMd">Delivery address</T>
          <Field label="Address" value={f.address} onChangeText={set('address')} error={err?.field('address')} />
          <Field label="City" value={f.city} onChangeText={set('city')} error={err?.field('city')} />
          <Field label="PIN code" value={f.postcode} onChangeText={set('postcode')} keyboardType="number-pad" error={err?.field('postcode')} />
          <Field label="Country" value={f.country} onChangeText={set('country')} />
        </Card>
        <Card style={{ gap: 12 }}>
          <T v="titleMd">Change password (optional)</T>
          <Field label="Current password" value={f.current_password} onChangeText={set('current_password')} secureTextEntry error={err?.field('current_password')} />
          <Field label="New password" value={f.password} onChangeText={set('password')} secureTextEntry error={err?.field('password')} />
          <Field label="Confirm new password" value={f.password_confirmation} onChangeText={set('password_confirmation')} secureTextEntry />
        </Card>
        <Button title="Save" loading={m.isPending} onPress={() => m.mutate()} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
