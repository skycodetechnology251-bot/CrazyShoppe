import { Alert, Linking } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import { checkoutHtml, upiUrls, type RazorpayResult } from '@/lib/razorpay';
import type { RazorpayPayment } from '@/lib/types';
import { colors } from '@/theme';
import { Loading } from './ui';

/** Opens the UPI app the buyer picked, or else any UPI app. */
async function openApp(url: string) {
  for (const u of upiUrls(url)) {
    try {
      await Linking.openURL(u);
      return;
    } catch {
      // That app is not on this phone: try the next address.
    }
  }
  Alert.alert('UPI app not found', 'This app is not on your phone. Choose another UPI app, or pay another way.');
}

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
      javaScriptCanOpenWindowsAutomatically // Razorpay opens the UPI app after a server call, which can outlast the tap
      startInLoadingState
      renderLoading={() => <Loading style={{ position: 'absolute', inset: 0 }} />}
      onShouldStartLoadWithRequest={(req) => {
        // UPI apps (upi://, intent://, tez://, phonepe://…) open outside the WebView.
        if (!/^(https?|about|data|blob):/i.test(req.url)) {
          openApp(req.url);
          return false;
        }
        return true;
      }}
    />
  );
}
