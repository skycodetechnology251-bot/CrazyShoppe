import type { RazorpayPayment } from './types';

/** What Razorpay Checkout returns after a payment; the website checks the signature. */
export interface RazorpayResult {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

/** Links that open one UPI app directly, by its Android package. */
const APP_LINKS: Record<string, string> = {
  'com.google.android.apps.nbu.paisa.user': 'tez://upi/',
  'com.phonepe.app': 'phonepe://',
  'net.one97.paytm': 'paytmmp://',
};

/**
 * The addresses to open a UPI app with, best first. Android's "intent://pay?…#Intent;scheme=upi;package=com.phonepe.app;end"
 * becomes "phonepe://pay?…" (the app the buyer picked), then "upi://pay?…" (any UPI app on the phone).
 */
export function upiUrls(url: string): string[] {
  const [, link, extras] = /^intent:\/\/(.*?)#Intent;(.*)$/i.exec(url) ?? [];
  if (link === undefined) return [url];
  const part = (name: string) => new RegExp(`(?:^|;)${name}=([^;]+)`, 'i').exec(extras)?.[1];
  const scheme = part('scheme') ?? 'upi';
  const own = scheme.toLowerCase() === 'upi' && /^pay\?/i.test(link) ? APP_LINKS[part('package') ?? ''] : undefined;
  return [...(own ? [own + link] : []), `${scheme}://${link}`];
}

/**
 * The browser name to open Checkout with. Razorpay hides UPI when it sees Android's WebView mark ("; wv"), so the mark
 * goes; the rest stays the phone's own.
 */
export function checkoutUserAgent(webViewUserAgent: string): string {
  return webViewUserAgent.replace(/;\s*wv(?=\))/i, '').replace(/\sVersion\/4\.0(?=\s)/, '');
}

/** A blank page that only tells the app the WebView's browser name. */
export const USER_AGENT_HTML = '<!doctype html><script>window.ReactNativeWebView.postMessage(navigator.userAgent)</script>';

/** The page with Razorpay Checkout that the app shows in a WebView. */
export function checkoutHtml(p: RazorpayPayment, color: string): string {
  const options = {
    key: p.key_id,
    order_id: p.razorpay_order_id,
    amount: p.amount,
    currency: p.currency,
    name: p.name,
    description: p.description,
    prefill: p.prefill,
    theme: { color },
    webview_intent: true, // offer the UPI apps on the phone (GPay, PhonePe, Paytm…)
  };
  // A shop name with "</script>" in it must not end the script.
  const json = JSON.stringify(options).replace(/</g, '\\u003c');
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
<style>body{font-family:-apple-system,Roboto,sans-serif;background:#F8F1E5;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;color:#5E5243}</style></head>
<body><p>Opening secure payment…</p>
<script src="https://checkout.razorpay.com/v1/checkout.js"></script>
<script>
  function send(m){ window.ReactNativeWebView.postMessage(JSON.stringify(m)); }
  var o = ${json};
  o.handler = function (r) { send({ type: 'success', response: r }); };
  o.modal = { ondismiss: function () { send({ type: 'dismissed' }); }, confirm_close: true };
  try {
    var rzp = new Razorpay(o);
    rzp.on('payment.failed', function (r) { send({ type: 'failed', error: (r && r.error && r.error.description) || 'Payment failed' }); });
    rzp.open();
  } catch (e) { send({ type: 'failed', error: 'Could not load Razorpay: ' + e.message }); }
</script></body></html>`;
}
