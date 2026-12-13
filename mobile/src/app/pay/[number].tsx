import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Linking, Platform, View } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import { BackBar } from '@/components/TopBar';
import { Button, Empty, Loading, T } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import type { RazorpayPayment } from '@/lib/types';
import { colors, space } from '@/theme';

/** Razorpay Checkout page loaded inside the app; the result goes back to the server to be verified. */
function checkoutHtml(p: RazorpayPayment) {
  const options = {
    key: p.key_id,
    order_id: p.razorpay_order_id,
    amount: p.amount,
    currency: p.currency,
    name: p.name,
    description: p.description,
    prefill: p.prefill,
    theme: { color: colors.primary },
  };
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
<style>body{font-family:-apple-system,Roboto,sans-serif;background:#F1F4F9;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;color:#424754}</style></head>
<body><p>Opening secure payment…</p>
<script src="https://checkout.razorpay.com/v1/checkout.js"></script>
<script>
  function send(m){ window.ReactNativeWebView.postMessage(JSON.stringify(m)); }
  var o = ${JSON.stringify(options)};
  o.handler = function (r) { send({ type: 'success', response: r }); };
  o.modal = { ondismiss: function () { send({ type: 'dismissed' }); }, confirm_close: true };
  try {
    var rzp = new Razorpay(o);
    rzp.on('payment.failed', function (r) { send({ type: 'failed', error: (r && r.error && r.error.description) || 'Payment failed' }); });
    rzp.open();
  } catch (e) { send({ type: 'failed', error: 'Could not load Razorpay: ' + e.message }); }
</script></body></html>`;
}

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

  const onMessage = async (e: WebViewMessageEvent) => {
    let m: { type: string; response?: any; error?: string };
    try {
      m = JSON.parse(e.nativeEvent.data);
    } catch {
      return;
    }
    if (m.type === 'success') {
      setStatus('verifying');
      try {
        await api.verify(number, m.response);
        done();
      } catch (err) {
        setStatus('stopped');
        setMessage(err instanceof ApiError ? err.message : 'We could not confirm the payment yet. If money was taken, it will show as paid in a few minutes.');
      }
    } else {
      setStatus('stopped');
      setMessage(m.type === 'failed' ? m.error ?? 'Payment failed.' : 'Payment was not completed.');
    }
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
        <WebView
          key={attempt}
          originWhitelist={['*']}
          source={{ html: checkoutHtml(payment), baseUrl: 'https://checkout.razorpay.com' }}
          onMessage={onMessage}
          javaScriptEnabled
          domStorageEnabled
          setSupportMultipleWindows={false}
          startInLoadingState
          renderLoading={() => <Loading style={{ position: 'absolute', inset: 0 }} />}
          onShouldStartLoadWithRequest={(req) => {
            // UPI apps (upi://, intent://, tez://, phonepe://…) open outside the WebView.
            if (!/^(https?|about|data|blob):/i.test(req.url)) {
              Linking.openURL(req.url).catch(() => {});
              return false;
            }
            return true;
          }}
        />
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
