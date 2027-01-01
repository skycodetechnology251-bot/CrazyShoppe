# CrazyShoppe mobile app (React Native + Expo)

The Android and iOS shopping app for the CrazyShoppe multi-vendor marketplace. It talks to the Laravel
website's JSON API (`/api/v1`, added in website version **1.12.0** (1.23.2 or newer for every feature)), so products, makers, banners, coupons,
shipping, Razorpay and tailors are all managed from the website's admin as usual.

Built with Expo SDK 58, Expo Router, TanStack Query and Zustand. It uses the same yellow & sandal theme as the
website (v1.13.0): a CrazyShoppe Yellow header (`#F9BD00`) with the smiley logo, sandalwood brown buttons and links
(`#8B5E34`), amber "Buy Now" (`#FF9F0A`) on a warm sandal background (`#F8F1E5`), with Alatsi + Instrument Sans.
All colours live in `src/theme/index.ts`; the logo is `assets/logo.png`.

## What's new in 1.0.10 (website 1.39.0)

- **Plans for 1 month, 1 year or 2 years.** The website calculates the longer periods from the monthly fee, less the discounts the admin sets.
  Seller → Plan & payment and the seller sign-up show them, with what a seller saves. It asks for the 2 years with `?two_years=1`; an older website ignores that and shows its own periods.

## What's new in 1.0.9 (website 1.38.0)

- **Barcode and QR code for every product.** Seller panel → Products → a product shows both for the product and for each size and
  colour: print a label on a printer added to the phone, send the label as a PDF, or share the link. Barcodes can be scanned into the form.
- **Scan.** *Scan a product* in the seller panel finds the seller's own product by barcode or QR code. Shoppers scan a QR code from the
  search screen and get the product in its maker's shop, with the size and colour chosen.
- **Units and sizes** that fit the category (website 1.37.0).

Codes are read and drawn in `src/lib/codes.ts`, shown by `src/components/Codes.tsx`, and scanned in `src/app/scan.tsx` (expo-camera).
On an older website the codes do not appear.

## What's new in 1.0.6 (website 1.31.0)

- **No commission.** Plans, the dashboard, earnings and orders show that the seller keeps the full price.
  Commission is still shown for older orders that had it.
- **Plans by kind of seller.** Sign-up offers Retailer, Wholesaler and Manufacturer, and shows that type's plans
  with month, quarter and year prices and every feature line. A paid plan starts once its invoice is paid.
- **Price help.** The product form shows what the shopper pays, what the seller receives, the prices of other
  shops selling the same product and a suggested price to use in one tap (`seller/price-advice`).
- **Price alerts.** Seller panel → Price alerts lists price changes by other shops with "Lower to / Raise to" and
  "Keep my price" (`seller/price-alerts`). The dashboard shows how many are open.
- **Payouts.** Earnings shows how payouts work (manual or Razorpay Route), the method, UTR and any cancel reason.
  Each payout opens with the orders it pays for (`seller/payouts/{id}`).
- **Shop link.** The dashboard has the shop's link with a Share button, and the plan with its product use.
- **Sub-categories.** Product cards show "Main › Sub", the product page has a tappable breadcrumb and Category /
  Sub-category rows, and the seller's product list shows each product's category.

## What's new in 1.0.5

- The app is connected to https://crazyshoppe.com for good. The "Connect your store" screen and
  Account → Website address are gone, so the app opens straight into the store.

## What's new in 1.0.4 (website 1.23.2)

- **Sell on CrazyShoppe inside the app**: the whole seller sign-up (account, shop, GST or PAN + Aadhaar with
  document photos, plan, bank account with passbook and ID cards) with no website redirect. "Register as a seller"
  is highlighted on the Account, Sign in and Create account screens. "Join as a tailor" works in the app too.
- **Seller panel** (Account → Seller panel): dashboard with sales chart, products with photos, sizes/colours,
  bulk prices and quick stock +/−, orders (accept, ship with your own courier or book Shiprocket, label, pickup,
  tracking), earnings and payout requests, bank details, verification, and chats with shoppers including payment links.
- **Push notifications** for orders, shipping, chat replies, payouts and offers. Tapping one opens the right
  screen. See "Push notifications" below for the Firebase setup.

## What's new in 1.0.3 (website 1.23.1)

- Sign-up asks for the email and/or SMS code when the website has sign-up verification switched on.
- Chat with sellers and manufacturers (Account → Messages, or Message on a store or product), including seller payment links.
- Manufacturers list, minimum order quantities and bulk price tables on products.
- Live courier tracking (Shiprocket) on order pages, and "Sponsored" tags on paid banners.

## Screens

| Tab / screen | What it does |
| --- | --- |
| Home | Offer strip, category rail, homepage slider and offer tiles (text over image / side-by-side / image only), offer popup (once per banner), flash deals, trending, Bespoke Studio promo, top makers, new arrivals |
| Explore | Category bubbles and sub-categories, sort, quick filters (Deals, 4★ & above, Verified makers, Local pickup, In stock) and a filter sheet (price, size, colour, discount, rating, makers) with infinite scroll |
| Search | Live search while typing (products, categories, makers) with recent searches |
| Product | Photo gallery, price / MRP / % off, size and colour variants with sold-out sizes crossed out, size chart, custom options, tailor picker for bespoke items, quantity, offers, shipping, specs, ratings and reviews, similar items and more from the maker, Add to Cart / Buy Now |
| Try it on | Put the garment over your own photo (camera or gallery), then drag, resize and fade it. Nothing is uploaded |
| Studio | Bespoke Studio: how it works, bespoke designs, specialities and tailors |
| Tailors / Tailor | Tailor directory (city, speciality, home visits, search) and profile (price list, portfolio, reviews, WhatsApp) |
| Store | Maker page with follow, sort and categories |
| Cart | Server-priced cart (stock, variants, coupons, shipping per maker, tax), coupon box, price details |
| Checkout | Contact, delivery or local pickup, measurements for bespoke items, payment methods enabled on the website |
| Pay | Razorpay Checkout inside the app (UPI apps open outside), verified by the server; Route splits to vendors happen on the server |
| Seller → Plan & payment | Choose, pay for (Razorpay), renew and cancel the shop's subscription plan. Needs website 1.34.0. In the Google Play build, Google's own screen asks: Google Play or Razorpay (`src/lib/google-play.ts`, needs website 1.35.0 and Admin → Subscription plans → Google Play; until then it shows the plan only). See `EXPO_PUBLIC_PLAN_PAYMENTS` in `src/lib/plans.ts` |
| Orders / Order | Order list, status tracker, timeline, items with tailor stage and tracking, totals, pay-now for unpaid online orders |
| Account | Sign in / register, profile and address, notifications, sign out |

## Push notifications (Firebase)

1. In the [Firebase console](https://console.firebase.google.com) create a project and add an Android app with
   package name `com.crazyshoppe.app`.
2. Download `google-services.json` and put it in this `mobile/` folder. `app.config.js` adds it to the build when
   the file is there (it only holds public app settings, which ship inside every APK anyway).
3. In Firebase → Project settings → Service accounts, generate a private key and upload that JSON file on the
   website in **Admin → Push Notifications**. Keep this file secret; never commit it.

Without `google-services.json` the app works normally and simply does not register for push.

## Run it

Requirements: Node 20+ and the Expo Go app on your phone (or an Android emulator / iOS simulator).

```bash
cd mobile
npm install
cp .env.example .env          # then set EXPO_PUBLIC_API_URL to your website, e.g. https://crazyshoppe.in
npx expo start                # scan the QR code with Expo Go
```

The website must run version 1.12.0 or newer (it adds the API). For a phone on your Wi-Fi testing against a
local Laravel server, use your computer's LAN address, e.g. `EXPO_PUBLIC_API_URL=http://192.168.1.20:8000`
and start Laravel with `php artisan serve --host 0.0.0.0`.

The app is fixed to **https://crazyshoppe.com**: it opens straight into the store, with no setup screen. A build
for another website sets `EXPO_PUBLIC_API_URL` (or `extra.apiUrl` in app.json) to that address.

Everything the app uses works in Expo Go (WebView for Razorpay, image picker for try-on, secure storage for
the sign-in token).

## Signed Android APK (GitHub Actions)

`.github/workflows/android-apk.yml` builds a release APK on GitHub and attaches it to a GitHub release. Push a tag
(or change anything in `mobile/` on main) to run it:

```bash
git tag app-v1.0.1 && git push origin app-v1.0.1
```

To have GitHub sign it with your upload key, add the four `CS_UPLOAD_*` secrets listed at the top of the workflow
(Settings → Secrets and variables → Actions). To sign on your own computer instead, use `apksigner` from the
Android SDK build-tools:

```bash
apksigner sign --ks crazyshoppe-upload.jks --ks-key-alias crazyshoppe --out CrazyShoppe.apk app-release.apk
```

Every update must be signed with the **same** key (`crazyshoppe-upload.jks`), or phones will refuse to install it
over the old version. Never commit the keystore: this repository is public. Bump `android.versionCode` in
`app.json` for each new APK. Locally, `plugins/withReleaseSigning.js` signs release builds when the
`CS_UPLOAD_STORE_FILE`, `CS_UPLOAD_STORE_PASSWORD`, `CS_UPLOAD_KEY_ALIAS` and `CS_UPLOAD_KEY_PASSWORD`
environment variables are set (`npx expo prebuild -p android && cd android && ./gradlew assembleRelease`).

## Build for the stores

```bash
npm install -g eas-cli
eas login
eas build --platform android --profile preview      # installable APK for testing
eas build --platform all --profile production       # Play Store / App Store builds
eas submit --platform android                       # or ios
```

Before the first store build, set your own `ios.bundleIdentifier` and `android.package` in `app.json`
(currently `com.crazyshoppe.app`), and put the production `EXPO_PUBLIC_API_URL` in EAS environment variables
or in `extra.apiUrl` in `app.json`.

## Checks

```bash
npm run typecheck   # TypeScript
npm run lint        # ESLint (expo lint)
npm test            # unit tests for prices, cart lines and helpers (node --test)
```

## Code map

```
src/app/            screens (Expo Router: every file is a route)
  (tabs)/           Home, Explore, Studio, Cart, Account
  product/[slug]    product page          try-on/[slug]   virtual try-on
  store/[slug]      maker page            tailor/[slug]   tailor profile
  orders/           order list + detail   pay/[number]    Razorpay payment
src/components/     UI kit (buttons, chips, price, cards, banners, sheets, top bars)
src/lib/            API client, types, formatting, cart logic, hooks
src/store/          sign-in (secure token) and cart (saved on the phone)
src/theme/          colours, fonts, spacing from the design system
```
