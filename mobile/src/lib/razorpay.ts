import type { RazorpayPayment } from './types';

/** What Razorpay Checkout returns after a payment; the website checks the signature. */
export interface RazorpayResult {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

/** The address to open a UPI app with: Android's "intent://pay?…#Intent;scheme=upi;…" becomes "upi://pay?…". */
export function upiUrl(url: string): string {
  const scheme = /^intent:\/\/.*#Intent;(?:.*;)?scheme=([a-z][a-z0-9+.-]*);/i.exec(url)?.[1];
  return scheme ? url.replace(/^intent:/i, `${scheme}:`).replace(/#Intent;.*$/i, '') : url;
}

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
