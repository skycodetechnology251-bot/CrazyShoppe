export type Target =
  | { type: 'product' | 'category' | 'store' | 'tailor' | 'order'; value: string }
  | { type: 'explore'; value: Record<string, string | string[]> }
  | { type: 'studio'; value: null }
  | { type: 'conversation'; value: string }
  | { type: 'manufacturers'; value: string | null }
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
  seller_type?: 'vendor' | 'manufacturer';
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

export interface ProductDetail extends Omit<ProductCard, 'store'> {
  description: string | null;
  sku: string | null;
  gallery: string[];
  stock: number;
  options: Record<string, string[]>;
  specs: Record<string, string>;
  shipping_label: string;
  shipping_note: string | null;
  category: { name: string; slug: string } | null;
  store: StoreCard | null;
  variants: Variant[];
  sizes: string[];
  colors: { name: string; hex: string | null }[];
  size_chart: SizeChart | null;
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
