export type Target =
  | { type: 'product' | 'category' | 'store' | 'tailor' | 'order'; value: string }
  | { type: 'explore'; value: Record<string, string | string[]> }
  | { type: 'studio'; value: null }
  | { type: 'conversation'; value: string }
  | { type: 'manufacturers'; value: string | null }
  | { type: 'seller_order' | 'seller_chat'; value: string }
  | { type: 'seller'; value: string | null }
  | { type: 'notifications'; value: null }
  | { type: 'url'; value: string };

export interface User {
  id: number;
  name: string;
  email: string;
  role: string;
  phone: string | null;
  avatar: string | null;
  initials: string;
  address: string | null;
  city: string | null;
  postcode: string | null;
  country: string | null;
  unread_notifications?: number;
  orders_count?: number;
  seller?: { name: string; status: string | null; onboarding_step: number; ready: boolean } | null;
  tailor?: { shop_name: string; status: string } | null;
}

export interface ShopConfig {
  site_name: string;
  logo: string | null;
  logo_icon: string | null;
  currency: { code: string; symbol: string };
  free_shipping_min: number;
  shipping_flat: number;
  tax_rate: number;
  payment_methods: PaymentMethod[];
  razorpay: { enabled: boolean; key_id: string | null; test_mode: boolean };
  support_email: string | null;
  support_phone: string | null;
  web_url: string;
  version: string | null;
  /** Which sign-up codes POST /auth/register needs (website 1.20+). */
  signup_otp?: { email: boolean; sms: boolean };
}

export type PaymentMethod = 'razorpay' | 'card' | 'cod' | 'bank';

export interface Category {
  id: number;
  name: string;
  slug: string;
  icon: string | null;
  image: string | null;
  parent_id: number | null;
  is_apparel: boolean;
  children?: Category[];
}

export interface Banner {
  id: number;
  placement: 'hero' | 'promo' | 'strip' | 'popup';
  layout: 'overlay' | 'split' | 'image' | 'text';
  title: string;
  subtitle: string | null;
  badge: string | null;
  button_text: string | null;
  link: string | null;
  target: Target | null;
  coupon_code: string | null;
  image: string | null;
  mobile_image: string | null;
  bg_color: string;
  text_color: 'light' | 'dark';
  /** A seller's paid VIP campaign. */
  sponsored?: boolean;
}

export interface StoreCard {
  id: number;
  name: string;
  slug: string;
  logo: string | null;
  initials: string;
  location: string | null;
  tagline: string | null;
  rating: number;
  followers: number;
  is_verified: boolean;
  seller_type?: SellerType;
  is_manufacturer?: boolean;
  products_count?: number;
}

export interface StoreDetail extends StoreCard {
  banner: string | null;
  description: string | null;
  reviews_count: number;
  positive_rate: number;
  local_pickup: boolean;
  following: boolean;
  categories: Category[];
}

/** Where a product sits: its category, or its sub-category with the main category above it. */
export interface CategoryInfo {
  id: number;
  name: string;
  slug: string;
  /** "Indie Apparel › Outerwear" */
  path: string;
  parent: { id: number; name: string; slug: string } | null;
  main_category: { id: number; name: string; slug: string };
  subcategory: { id: number; name: string; slug: string } | null;
}

export interface ProductCard {
  id: number;
  name: string;
  slug: string;
  image: string;
  price: number;
  compare_price: number | null;
  discount_percent: number | null;
  rating: number;
  reviews_count: number;
  badge: string | null;
  in_stock: boolean;
  is_flash_deal: boolean;
  local_pickup: boolean;
  store: { name: string; slug: string; is_verified: boolean; is_manufacturer?: boolean } | null;
  /** Website 1.27.0 and newer. */
  category?: CategoryInfo | null;
  /** Wholesale: smallest quantity per order, and cheaper unit prices from a quantity up. */
  min_order_qty?: number;
  bulk_prices?: BulkTier[];
}

export interface BulkTier {
  min_qty: number;
  price: number;
}

export interface Variant {
  id: number;
  size: string | null;
  color: string | null;
  color_hex: string | null;
  label: string;
  price: number;
  stock: number;
}

export interface SizeChart {
  name: string;
  unit: string;
  columns: string[];
  rows: string[][];
  notes: string | null;
  image: string | null;
}

export interface Review {
  id: number;
  rating: number;
  comment?: string | null;
  body?: string | null;
  user: string | null;
  date: string | null;
}

export interface ProductDetail extends Omit<ProductCard, 'store' | 'category'> {
  description: string | null;
  sku: string | null;
  gallery: string[];
  stock: number;
  options: Record<string, string[]>;
  specs: Record<string, string>;
  shipping_label: string;
  shipping_note: string | null;
  category: ({ name: string; slug: string } & Partial<CategoryInfo>) | null;
  store: StoreCard | null;
  variants: Variant[];
  sizes: string[];
  colors: { name: string; hex: string | null }[];
  size_chart: SizeChart | null;
  unit?: string | null;
  unit_name?: string | null;
  is_bespoke: boolean;
  can_try_on: boolean;
  reviews: Review[];
  rating_counts: Record<string, number>;
  web_url: string;
  related: ProductCard[];
  from_store: ProductCard[];
  offers: { code: string; description: string | null; min_total: number }[];
  can_review: boolean;
  attributes?: { label: string; value: string }[];
}

export interface Paged<T> {
  data: T[];
  meta: { current_page: number; last_page: number; total: number; per_page?: number };
}

export interface Facets {
  price: { min: number; max: number };
  sizes: string[];
  colors: { name: string; hex: string | null }[];
  makers: { name: string; slug: string; count: number }[];
}

export interface ProductsResponse extends Paged<ProductCard> {
  category: (Category & { children: Category[] }) | null;
  facets: Facets | null;
}

export interface HomeResponse {
  banners: { hero: Banner[]; promo: Banner[]; strip: Banner[]; popup: Banner | null };
  categories: Category[];
  flash: ProductCard[];
  trending: ProductCard[];
  newest: ProductCard[];
  makers: StoreCard[];
}

export interface SuggestResponse {
  products: ProductCard[];
  categories: Category[];
  stores: StoreCard[];
  total: number;
}

export interface TailorCard {
  id: number;
  shop_name: string;
  slug: string;
  photo: string | null;
  cover: string | null;
  initials: string;
  tagline: string | null;
  city: string | null;
  specialities: string[];
  experience_years: number;
  turnaround_days: number;
  starting_price: number | null;
  home_visit: boolean;
  accepts_studio: boolean;
  rating: number;
  reviews_count: number;
  is_verified: boolean;
}

export interface TailorDetail extends TailorCard {
  bio: string | null;
  languages: string[];
  state: string | null;
  price_list: { item: string; price: number | null; note: string | null }[];
  portfolio: { image: string; caption: string }[];
  whatsapp_link: string | null;
  web_url: string;
  reviews: Review[];
  rating_counts: Record<string, number>;
  can_review: boolean;
  more: TailorCard[];
}

export interface StudioResponse {
  products: ProductCard[];
  tailors: TailorCard[];
  specialities: string[];
  stages: { key: string; label: string }[];
  measurements: string[];
}

export interface CartItemInput {
  product_id: number;
  variant_id?: number | null;
  qty: number;
  options?: Record<string, string>;
  tailor_id?: number | null;
}

export interface QuoteLine {
  key: string;
  product: ProductCard;
  variant: Variant | null;
  options: Record<string, string>;
  tailor_id: number | null;
  price: number;
  qty: number;
  total: number;
  shipping: number;
  local_pickup: boolean;
  min_order_qty?: number;
  below_min_order?: boolean;
}

export interface Quote {
  lines: QuoteLine[];
  totals: {
    subtotal: number;
    compare: number;
    discount: number;
    shipping: number;
    tax: number;
    tax_rate: number;
    total: number;
    savings: number;
    count: number;
    free_shipping_min: number;
  };
  coupon: { code: string; description: string | null } | null;
  coupon_error: string | null;
  issues: { index: number | false | null; message: string; min_qty?: number }[];
  needs_measurements: boolean;
  pickup_available: boolean;
  payment_methods: PaymentMethod[];
}

export interface OrderItem {
  id: number;
  name: string;
  image: string;
  product_slug: string | null;
  options: Record<string, string>;
  price: number;
  quantity: number;
  total: number;
  status: string;
  carrier: string | null;
  tracking_number: string | null;
  tailor_stage: string | null;
  store: { name: string; slug: string } | null;
}

export interface OrderSummary {
  number: string;
  status: string;
  payment_status: string;
  payment_method: PaymentMethod;
  total: number;
  items_count: number;
  first_image: string | null;
  first_name: string | null;
  placed_at: string | null;
  awaiting_payment: boolean;
}

export interface Order extends OrderSummary {
  customer_name: string;
  email: string;
  phone: string | null;
  delivery_method: 'shipping' | 'pickup';
  address: string | null;
  city: string | null;
  postcode: string | null;
  country: string | null;
  subtotal: number;
  discount: number;
  shipping: number;
  tax: number;
  coupon_code: string | null;
  notes: string | null;
  paid_at: string | null;
  items: OrderItem[];
  events: { status: string; title: string; note: string | null; at: string | null }[];
  invoice_url: string | null;
  shipments?: Shipment[];
}

export interface Shipment {
  store: string | null;
  courier: string | null;
  awb: string;
  status: string;
  status_label: string;
  courier_status: string | null;
  expected_delivery: string | null;
  delivered_at: string | null;
  track_url: string | null;
  activities: { date?: string; status?: string; activity?: string; location?: string }[];
}

export interface RazorpayPayment {
  provider: 'razorpay';
  key_id: string;
  razorpay_order_id: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  prefill: { name: string; email: string; contact: string | null };
  order_number: string;
}

export interface Notification {
  id: number;
  type: string;
  icon: string;
  title: string;
  body: string | null;
  url: string | null;
  target: Target | null;
  read: boolean;
  at: string | null;
}

export interface Conversation {
  id: number;
  store: StoreCard;
  product: { id: number; name: string; slug: string; image: string; price: number } | null;
  last_message: { body: string; type: string; mine: boolean; at: string | null } | null;
  unread: number;
  last_message_at: string | null;
}

export interface ChatMessage {
  id: number;
  type: 'text' | 'payment_link' | string;
  body: string;
  mine: boolean;
  sender: string | null;
  payment_link: {
    title: string | null;
    amount: number;
    qty: number;
    product: { id: number; slug: string; name: string; image: string } | null;
    available: boolean;
  } | null;
  read: boolean;
  at: string | null;
}

export interface OtpResponse {
  ok: boolean;
  message: string;
  retry_after: number;
}

/* ---------- Selling on CrazyShoppe ---------- */

/** "vendor" is shown as Retailer. Wholesaler is new in website 1.30.0. */
export type SellerType = 'vendor' | 'wholesaler' | 'manufacturer';

export interface Plan {
  id: number;
  name: string;
  tagline: string | null;
  price_monthly: number;
  price_quarterly?: number;
  price_yearly: number;
  /** Calculated from the monthly fee, like the year (website 1.39.0). */
  price_two_years?: number;
  /** Always 0 from website 1.29.0: the marketplace takes no commission. */
  commission_rate: number | null;
  product_limit: number | null;
  features: string[];
  is_popular: boolean;
}

/* The shop's subscription plan and its payment (website 1.34.0). */
export interface PlanOffer extends Plan {
  free: boolean;
  current: boolean;
  trial_days: number;
  offer: { label: string; percent: number; ends_at: string | null } | null;
  /** From website 1.39.0 also full_price, the months at the monthly fee, and saving, the discount on it in %. */
  cycles: { key: string; label: string; months: number; price: number; sale_price: number; full_price?: number; saving?: number }[];
}

export interface PlanInvoice {
  id: number;
  number: string;
  description: string;
  status: 'unpaid' | 'paid' | 'cancelled' | string;
  purpose: 'start' | 'renew' | 'upgrade' | 'next' | string | null;
  plan_id: number | null;
  billing_cycle: string | null;
  lines: { name: string; total: number }[];
  tax: number;
  total: number;
  issued_at: string | null;
  paid_at: string | null;
}

export interface SellerPlanState {
  current: {
    plan: Plan | null;
    billing_cycle: string;
    free: boolean;
    expires_at: string | null;
    on_trial: boolean;
    in_grace: boolean;
    grace_ends_at: string | null;
    expired: boolean;
    next: { name: string; paid: boolean } | null;
    can_cancel: boolean;
    can_resume: boolean;
    auto_renew: 'on' | 'waiting' | 'off' | null;
  };
  plans: PlanOffer[];
  cycles: { key: string; label: string }[];
  tax_rate: number;
  online_payment: boolean;
  /** The app from Google Play may sell plans (website 1.35.0). */
  google_billing?: boolean;
  due: PlanInvoice | null;
  invoices: PlanInvoice[];
}

export interface PlanPaymentStart {
  message: string | null;
  invoice?: PlanInvoice;
  payment: RazorpayPayment | null;
  /** What to buy on Google's screen, in the app from Google Play. */
  google?: GoogleOffer | null;
}

export interface GoogleOffer {
  product_id: string;
  price: number;
  account_id: string;
  profile_id: string;
  /** What the unused time of the old plan is worth when paying through Google, which has one price per plan. */
  extra_days: number;
}

export interface SellerSetup {
  google_billing?: boolean;
  seller_types: { key: SellerType; label: string }[];
  business_types: string[];
  category_focus: string[];
  plans: Plan[];
  gst_lookup: boolean;
  payout_hold_days: number;
  auto_approve: boolean;
  signup_otp: { email: boolean; sms: boolean };
  documents: { types: string; max_mb: number };
}

export interface BankStatus {
  complete: boolean;
  missing: ('bank' | 'passbook' | 'kyc')[];
  bank_name: string | null;
  account_holder: string | null;
  holder_locked: boolean;
  account_last4: string | null;
  ifsc: string | null;
}

export interface SellerStatus {
  id: number;
  name: string;
  slug: string;
  logo: string | null;
  location: string | null;
  tagline: string | null;
  description: string | null;
  category_focus: string | null;
  seller_type: SellerType;
  status: 'pending' | 'approved' | 'rejected' | 'suspended' | null;
  onboarding_step: number;
  next_step: number | null;
  ready: boolean;
  approved: boolean;
  name_locked: boolean;
  kyc_type: 'gst' | 'pan' | null;
  kyc_label: string | null;
  kyc_editable: boolean;
  kyc_note: string | null;
  gstin: string | null;
  business_type: string | null;
  legal_name: string | null;
  pan_name: string | null;
  business_address: string | null;
  documents: { key: string; label: string; sent: boolean }[];
  bank: BankStatus;
  plan: Plan | null;
  plan_expires_at: string | null;
  /** A chosen plan that is not paid yet (website 1.34.0). */
  plan_due?: PlanInvoice | null;
  google_billing?: boolean;
  /** The shop's page on the marketplace, to share. */
  web_url: string | null;
}

export interface GstLookup {
  ok: boolean;
  verified: boolean;
  message: string;
  gstin: string;
  state: string | null;
  legal_name: string | null;
  trade_name: string | null;
  address: string | null;
  status: string | null;
  shop_name: string | null;
}

export interface SellerProductRow {
  id: number;
  name: string;
  slug: string;
  sku: string | null;
  /** Website 1.38.0 and later. */
  barcode?: string | null;
  qr_url?: string;
  image: string | null;
  price: number;
  compare_price: number | null;
  stock: number;
  low_stock_threshold: number;
  low_stock: boolean;
  status: 'active' | 'draft' | 'pending' | 'rejected' | string;
  category: string | null;
  category_info?: CategoryInfo | null;
  units_sold: number;
  has_variants: boolean | null;
  rating: number;
  updated_at: string | null;
}

export interface SellerVariant { id?: number | null; size: string | null; color: string | null; color_hex: string | null; sku: string | null; barcode?: string | null; qr_url?: string; price: number | null; stock: number }

export interface SellerProductDetail extends SellerProductRow {
  category_id: number | null;
  unit?: string | null;
  size_chart_id: number | null;
  description: string | null;
  shipping_type: 'default' | 'free' | 'fixed';
  shipping_charge: number;
  shipping_charge_extra: number | null;
  shipping_note: string | null;
  local_pickup: boolean;
  gallery: { path: string; url: string }[];
  options: { name: string; values: string }[];
  specs: { title: string; value: string }[];
  attributes: Record<string, string | number | boolean>;
  min_order_qty: number | null;
  bulk_prices: { min_qty: number; price: number }[];
  variants: SellerVariant[];
  web_url: string | null;
}

export interface CategoryField { key: string; label: string; type: 'text' | 'number' | 'select' | 'yesno' | string; options: string[]; unit: string | null; required: boolean }

export interface ProductFormMeta {
  categories: {
    id: number; name: string; fields: CategoryField[]; variants: 'size_color' | 'size' | 'color' | 'none'; apparel: boolean;
    /** Website 1.37.0 and later. `sizes` null: any size. */
    units?: { key: string; name: string }[]; default_unit?: string;
    sizes?: { types: { key: string; name: string; pattern: string; preset: string }[]; extra: string[] } | null;
  }[];
  size_charts: { id: number; name: string }[];
  size_presets: Record<string, string>;
  product_limit: number | null;
  products_count: number;
  auto_approve: boolean;
  tax_rate?: number;
}

export interface PriceCompetitor {
  id: number;
  name: string;
  store: { id: number | null; name: string | null; slug: string | null };
  price: number;
  compare_price: number | null;
  in_stock: boolean;
  url: string | null;
  match: string;
}

export interface PriceAdvice {
  breakdown: { price: number; rate: number; commission: number; you_get: number; tax_rate: number; tax: number; shopper_pays: number } | null;
  competitors: PriceCompetitor[];
  market: { count: number; in_stock: number; lowest: number | null; highest: number | null; average: number | null; median: number | null };
  suggestion: { action: 'lower' | 'raise' | 'keep' | string; price: number | null; you_get: number | null; change: number; reason: string } | null;
  tip: string | null;
  ai: boolean;
}

export interface PriceAlert {
  id: number;
  status: 'new' | 'applied' | 'dismissed' | string;
  action: 'lower' | 'raise' | string;
  product: { id: number; name: string | null; image: string | null; price: number };
  competitor: { store: string | null; product_id: number | null; url: string | null };
  old_price: number | null;
  new_price: number | null;
  own_price: number | null;
  suggested_price: number | null;
  you_get: number | null;
  reason: string | null;
  created_at: string | null;
}

export interface SellerSalesStats { units_sold: number; products_sold: number; listings: number; sold_out: number; low_stock: number }

export interface SellerOrderRow {
  number: string;
  customer_name: string;
  status: string;
  payment_status: string;
  payment_method: string;
  channel: string | null;
  total: number;
  earning: number;
  items_count: number;
  first_image: string | null;
  first_name: string | null;
  placed_at: string | null;
}

export interface SellerShipment {
  status: string;
  status_label: string;
  courier: string | null;
  awb: string | null;
  courier_status: string | null;
  expected_delivery: string | null;
  delivered_at: string | null;
  track_url: string | null;
  has_label: boolean;
  pickup_requested: boolean;
  error: string | null;
  activities: { date?: string; status?: string; activity?: string; location?: string }[];
}

export interface SellerOrderDetail extends SellerOrderRow {
  email: string | null;
  phone: string | null;
  delivery_method: string | null;
  address: string | null;
  city: string | null;
  postcode: string | null;
  country: string | null;
  notes: string | null;
  commission: number;
  items: (OrderItem & { earning: number })[];
  events: { status: string; title: string; note: string | null; at: string | null }[];
  next_statuses: string[];
  shiprocket: boolean;
  package: { weight: number; length: number; breadth: number; height: number };
  shipment: SellerShipment | null;
}

export interface Courier { courier_company_id?: number; id?: number; courier_name?: string; name?: string; rate?: number; freight_charge?: number; etd?: string; estimated_delivery_days?: string | number; rating?: number; recommended?: boolean }

export interface SellerDashboard {
  seller: SellerStatus;
  range: number;
  stats: SellerSalesStats & { gross: number; growth: number | null; net: number; orders: number; to_ship: number; urgent: number; balance: number; commission_rate: number; unread_messages: number; price_alerts?: number };
  chart: { label: string; gross: number; net: number }[];
  low_stock: SellerProductRow[];
  recent_orders: SellerOrderRow[];
}

export interface Earnings {
  balance: number;
  pending: number;
  waiting: number;
  next_payout_on: string | null;
  hold_days: number;
  commission: number;
  paid_total: number;
  bank: BankStatus;
  /** manual: the marketplace pays sellers from its bank. route: Razorpay Route pays online orders automatically. */
  payout_mode?: 'manual' | 'route' | string;
  payouts: PayoutRow[];
  items: { order: string | null; name: string; quantity: number; total: number; commission: number; earning: number; status: string; at: string | null }[];
}

export interface PayoutRow {
  id: number;
  amount: number;
  status: 'pending' | 'paid' | 'cancelled' | string;
  reference: string | null;
  note: string | null;
  requested_at: string | null;
  paid_at: string | null;
  method?: string | null;
  method_label?: string | null;
  items_count?: number;
  cancel_reason?: string | null;
}

export interface PayoutDetail extends PayoutRow {
  pay_to: string | null;
  items: { order: string | null; name: string; quantity: number; total: number; commission: number; earning: number; delivered_at: string | null }[];
}

export interface SellerConversation {
  id: number;
  customer: { name: string; initials: string; avatar: string | null } | null;
  product: { id: number; name: string; slug: string; image: string | null; price: number } | null;
  last_message: { body: string; type: string; mine: boolean; at: string | null } | null;
  unread: number;
  last_message_at: string | null;
}

export interface TailorSetup { specialities: string[]; signup_otp: { email: boolean; sms: boolean } }
export interface TailorStatus { shop_name: string; slug: string; status: string; approved: boolean; web_url: string }
