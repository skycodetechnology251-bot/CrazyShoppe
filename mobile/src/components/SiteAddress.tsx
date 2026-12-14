import { Image } from 'expo-image';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getSiteUrl, probeSiteUrl, saveSiteUrl } from '@/lib/config';
import { colors, space } from '@/theme';
import { Button, Field, T } from './ui';

/** Asks for the CrazyShoppe website address, checks it answers, and saves it on the phone. */
export function SiteAddressForm({ onSaved, firstRun }: { onSaved: (url: string) => void; firstRun?: boolean }) {
  const insets = useSafeAreaInsets();
  const [value, setValue] = useState(getSiteUrl().replace(/^https:\/\//, ''));
  const [error, setError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    setError(undefined);
    const r = await probeSiteUrl(value);
    setBusy(false);
    if (!r.ok) {
      setError(r.error);
      return;
    }
    onSaved(await saveSiteUrl(r.url));
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.background }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: space.xl, paddingTop: insets.top + (firstRun ? 48 : space.lg), gap: space.lg }} keyboardShouldPersistTaps="handled">
        {firstRun ? <Image source={require('../../assets/logo.png')} style={{ width: 200, height: 42, alignSelf: 'center' }} contentFit="contain" accessibilityLabel="CrazyShoppe" /> : null}
        <View style={{ gap: 4 }}>
          <T v="headlineLg">{firstRun ? 'Connect your store' : 'Website address'}</T>
          <T v="bodyMd" color={colors.onSurfaceVariant}>
            Enter the address of your CrazyShoppe website. The app loads products, orders and Razorpay payments from it.
          </T>
        </View>
        <Field
          label="Website address"
          placeholder="crazyshoppe.in"
          value={value}
          onChangeText={setValue}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          returnKeyType="go"
          onSubmitEditing={submit}
          error={error}
        />
        <Button title="Connect" kind="primary" onPress={submit} loading={busy} disabled={!value.trim()} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
