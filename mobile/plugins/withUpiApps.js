/**
 * Lets the app see the UPI apps on the phone (Google Pay, PhonePe, Paytm…). From Android 11 an app only sees the apps
 * it names in <queries> in AndroidManifest.xml. Razorpay asks for this for UPI payments inside a WebView.
 */
const { withAndroidManifest } = require('expo/config-plugins');

// "upi" covers every UPI app; the others are the apps' own links.
const SCHEMES = ['upi', 'gpay', 'tez', 'phonepe', 'paytmmp', 'bhim', 'credpay'];

function addUpiQueries(manifest) {
  const queries = (manifest.manifest.queries ??= []);
  if (!queries.length) queries.push({});
  const intents = (queries[0].intent ??= []);
  const known = new Set(queries.flatMap((q) => q.intent ?? []).flatMap((i) => i.data ?? []).map((d) => d.$['android:scheme']));
  for (const scheme of SCHEMES.filter((s) => !known.has(s))) {
    intents.push({ action: [{ $: { 'android:name': 'android.intent.action.VIEW' } }], data: [{ $: { 'android:scheme': scheme } }] });
  }
  return manifest;
}

module.exports = function withUpiApps(config) {
  return withAndroidManifest(config, (cfg) => {
    cfg.modResults = addUpiQueries(cfg.modResults);
    return cfg;
  });
};
