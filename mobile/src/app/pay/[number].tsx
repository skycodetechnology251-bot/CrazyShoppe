import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Platform, View } from 'react-native';
import { RazorpayCheckout } from '@/components/RazorpayCheckout';
import { BackBar } from '@/components/TopBar';
import { Button, Empty, Loading, T } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import type { RazorpayResult } from '@/lib/razorpay';
import type { RazorpayPayment } from '@/lib/types';
import { colors, space } from '@/theme';

export default function Pay() {
  const { number, payment: raw } = useLocalSearchParams<{ number: string; payment?: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const initial = useMemo(() => {
    try {
      return raw ? (JSON.parse(raw) as RazorpayPayment) : null;
    } catch {
      return null;
    }
  }, [raw]);
  const [payment, setPayment] = useState<RazorpayPayment | null>(initial);
  const [status, setStatus] = useState<'paying' | 'verifying' | 'stopped'>('paying');
  const [message, setMessage] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  const start = useMutation({
    mutationFn: () => api.pay(number),
    onSuccess: (r) => {
      setPayment(r.payment);
      setStatus('paying');
      setAttempt((a) => a + 1);
    },
    onError: (e) => {
      setStatus('stopped');
      setMessage(e instanceof ApiError ? e.message : 'Could not start the payment.');
      if (e instanceof ApiError && e.status === 409) router.replace({ pathname: '/orders/[number]', params: { number } });
    },
  });

  useEffect(() => {
    if (!initial) start.mutate();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const done = useCallback(() => {
    qc.invalidateQueries({ queryKey: ['orders'] });
    router.replace({ pathname: '/orders/[number]', params: { number, placed: '1' } });
  }, [number, qc, router]);

  const onSuccess = async (r: RazorpayResult) => {
    setStatus('verifying');
    try {
      await api.verify(number, r);
      done();
    } catch (err) {
      setStatus('stopped');
      setMessage(err instanceof ApiError ? err.message : 'We could not confirm the payment yet. If money was taken, it will show as paid in a few minutes.');
    }
  };
  const onStop = (why: string) => {
    setStatus('stopped');
    setMessage(why);
  };

  if (Platform.OS === 'web') {
    return (
      <View style={{ flex: 1 }}>
        <BackBar title="Payment" />
        <Empty icon="smartphone" title="Pay in the mobile app" body={`Online payment opens inside the Android or iOS app. Order ${number} is saved; you can pay from My Orders on your phone.`} action="View order" onAction={done} />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <BackBar title={`Pay for ${number}`} />
      {status === 'paying' && payment ? (
        <RazorpayCheckout key={attempt} payment={payment} onSuccess={onSuccess} onStop={onStop} />
      ) : status === 'verifying' || start.isPending ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 }}>
          <Loading />
          <T v="bodyMd" color={colors.onSurfaceVariant}>{status === 'verifying' ? 'Confirming your payment…' : 'Starting secure payment…'}</T>
        </View>
      ) : (
        <View style={{ padding: space.lg, gap: space.md }}>
          <Empty icon="error_outline" title="Payment not completed" body={message ?? undefined} />
          <Button kind="buy" title="Try again" onPress={() => start.mutate()} loading={start.isPending} />
          <Button kind="outline" title="Pay later from My Orders" onPress={done} />
        </View>
      )}
    </View>
  );
}
