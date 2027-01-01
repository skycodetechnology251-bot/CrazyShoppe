import { Linking } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import { checkoutHtml, upiUrl, type RazorpayResult } from '@/lib/razorpay';
import type { RazorpayPayment } from '@/lib/types';
import { colors } from '@/theme';
import { Loading } from './ui';

/**
 * Razorpay Checkout inside the app. What it reports is only a claim: the caller sends a success to the website, which
 * checks Razorpay's signature before anything counts as paid.
 */
export function RazorpayCheckout({ payment, onSuccess, onStop }: { payment: RazorpayPayment; onSuccess: (r: RazorpayResult) => void; onStop: (message: string) => void }) {
  const onMessage = (e: WebViewMessageEvent) => {
    let m: { type: string; response?: RazorpayResult; error?: string };
    try {
      m = JSON.parse(e.nativeEvent.data);
    } catch {
      return;
    }
    if (m.type === 'success' && m.response) onSuccess(m.response);
    else onStop(m.type === 'failed' ? m.error ?? 'Payment failed.' : 'Payment was not completed.');
  };
  return (
    <WebView
      originWhitelist={['*']}
      source={{ html: checkoutHtml(payment, colors.header), baseUrl: 'https://checkout.razorpay.com' }}
      onMessage={onMessage}
      javaScriptEnabled
      domStorageEnabled
      setSupportMultipleWindows={false}
      startInLoadingState
      renderLoading={() => <Loading style={{ position: 'absolute', inset: 0 }} />}
      onShouldStartLoadWithRequest={(req) => {
        // UPI apps (upi://, intent://, tez://, phonepe://…) open outside the WebView.
        if (!/^(https?|about|data|blob):/i.test(req.url)) {
          Linking.openURL(upiUrl(req.url)).catch(() => {});
          return false;
        }
        return true;
      }}
    />
  );
}
