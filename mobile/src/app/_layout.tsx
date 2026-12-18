import { Alatsi_400Regular } from '@expo-google-fonts/alatsi';
import { InstrumentSans_400Regular, InstrumentSans_500Medium, InstrumentSans_600SemiBold, InstrumentSans_700Bold } from '@expo-google-fonts/instrument-sans';
import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import * as Notifications from 'expo-notifications';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SiteAddressForm } from '@/components/SiteAddress';
import { getSiteUrl, loadSiteUrl } from '@/lib/config';
import { useOpenTarget } from '@/lib/hooks';
import { registerForPush, targetFromData } from '@/lib/push';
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
        <PushBridge />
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

/** Asks for notification permission once, registers the phone with the shop, and opens the right screen when a notification is tapped. */
function PushBridge() {
  const open = useOpenTarget();
  const qc = useQueryClient();
  useEffect(() => {
    registerForPush(true);
    const handle = (r: Notifications.NotificationResponse | null) => {
      if (!r) return;
      const { target, url } = targetFromData(r.notification.request.content.data as Record<string, unknown>);
      open(target, url);
    };
    Notifications.getLastNotificationResponseAsync().then((r) => { if (r) { handle(r); Notifications.clearLastNotificationResponseAsync().catch(() => {}); } }).catch(() => {});
    const tapped = Notifications.addNotificationResponseReceivedListener(handle);
    // A notification while the app is open: refresh what it is about.
    const received = Notifications.addNotificationReceivedListener(() => {
      qc.invalidateQueries();
      useAuth.getState().refresh();
    });
    return () => {
      tapped.remove();
      received.remove();
    };
  }, [open, qc]);
  return null;
}
