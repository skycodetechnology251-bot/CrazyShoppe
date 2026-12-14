import { Alatsi_400Regular } from '@expo-google-fonts/alatsi';
import { InstrumentSans_400Regular, InstrumentSans_500Medium, InstrumentSans_600SemiBold, InstrumentSans_700Bold } from '@expo-google-fonts/instrument-sans';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SiteAddressForm } from '@/components/SiteAddress';
import { getSiteUrl, loadSiteUrl } from '@/lib/config';
import { useAuth } from '@/store/auth';
import { colors } from '@/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 60 * 1000, retry: 1 } },
});

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Alatsi_400Regular,
    InstrumentSans_400Regular,
    InstrumentSans_500Medium,
    InstrumentSans_600SemiBold,
    InstrumentSans_700Bold,
  });
  const ready = useAuth((s) => s.ready);
  const restore = useAuth((s) => s.restore);

  // The website address: built in, or saved on the phone from the first-launch screen.
  const [site, setSite] = useState<string | null>(null);
  useEffect(() => {
    loadSiteUrl().then(setSite);
  }, []);
  useEffect(() => {
    if (site) restore();
  }, [site, restore]);

  const loaded = (fontsLoaded || !!fontError) && site !== null && (ready || !site);
  useEffect(() => {
    if (loaded) SplashScreen.hideAsync().catch(() => {});
  }, [loaded]);

  if (!loaded) return null;

  if (!site) {
    return (
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <SiteAddressForm firstRun onSaved={() => setSite(getSiteUrl())} />
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <StatusBar style="dark" />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="login" options={{ presentation: 'modal' }} />
          <Stack.Screen name="register" options={{ presentation: 'modal' }} />
          <Stack.Screen name="search" options={{ animation: 'fade' }} />
          <Stack.Screen name="pay/[number]" options={{ gestureEnabled: false }} />
        </Stack>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
