import { Platform } from 'react-native';
import { getApiUrl } from './config';
import { toQuery } from './format';
import { planMode } from './plans';
import type { RazorpayResult } from './razorpay';
import type {
  CartItemInput, Category, HomeResponse, Notification, Order, OrderSummary, Paged, ProductDetail, ProductsResponse,
  Quote, RazorpayPayment, ShopConfig, StoreCard, StoreDetail, StudioResponse, SuggestResponse, TailorCard, TailorDetail, User, Conversation, ChatMessage, OtpResponse,
  SellerSetup, SellerStatus, GstLookup, SellerDashboard, SellerProductRow, SellerProductDetail, SellerSalesStats, ProductFormMeta, SellerOrderRow, SellerOrderDetail,
  Courier, Earnings, SellerConversation, TailorSetup, TailorStatus, SellerType, PriceAdvice, PriceAlert, PayoutDetail, PlanPaymentStart, SellerPlanState,
} from './types';

/** The app from Google Play pays for plans through Google's screen; the website answers with Google's product. */
const planStore = planMode === 'google' ? { store: 'google' } : {};

/** A picked photo or document to upload. */
export interface PickedFile {
  uri: string;
  name: string;
  mimeType?: string | null;
  size?: number | null;
}

export function isFile(v: unknown): v is PickedFile {
  return !!v && typeof v === 'object' && typeof (v as PickedFile).uri === 'string' && typeof (v as PickedFile).name === 'string';
}

/** Builds multipart form data with PHP-style names (a[0][b]) from plain values, arrays, objects and picked files. */
export async function toFormData(values: Record<string, unknown>): Promise<FormData> {
  const fd = new FormData();
  const add = async (key: string, v: unknown): Promise<void> => {
    if (v === undefined || v === null) return;
    if (isFile(v)) {
      const type = v.mimeType || (v.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'image/jpeg');
      if (Platform.OS === 'web') {
        const blob = await (await fetch(v.uri)).blob();
        fd.append(key, blob, v.name);
      } else {
        fd.append(key, { uri: v.uri, name: v.name, type } as unknown as Blob);
      }
      return;
    }
    if (Array.isArray(v)) {
      for (let i = 0; i < v.length; i++) await add(`${key}[${i}]`, v[i]);
      return;
    }
    if (typeof v === 'object') {
      for (const [k, x] of Object.entries(v as Record<string, unknown>)) await add(`${key}[${k}]`, x);
      return;
    }
    fd.append(key, typeof v === 'boolean' ? (v ? '1' : '0') : String(v));
  };
  for (const [k, v] of Object.entries(values)) await add(k, v);
  return fd;
}

export class ApiError extends Error {
  status: number;
  errors: Record<string, string[]>;
  constructor(status: number, message: string, errors: Record<string, string[]> = {}) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
  /** First message for a field, for showing under an input. */
  field(name: string): string | undefined {
    return this.errors[name]?.[0];
  }
}

let token: string | null = null;
let onUnauthorized: (() => void) | null = null;

export function setToken(t: string | null) {
  token = t;
}
export function setUnauthorizedHandler(fn: () => void) {
  onUnauthorized = fn;
}

async function request<T>(method: string, path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  const multipart = typeof FormData !== 'undefined' && body instanceof FormData;
  if (body !== undefined && !multipart) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  let res: Response;
  try {
    res = await fetch(getApiUrl() + path, { method, headers, body: body === undefined ? undefined : multipart ? (body as FormData) : JSON.stringify(body), signal });
  } catch (e) {
    if ((e as Error)?.name === 'AbortError') throw e;
    throw new ApiError(0, 'No connection. Check your internet and try again.');
  }
  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!res.ok) {
    if (res.status === 401 && token) onUnauthorized?.();
    const message = data?.message || (res.status === 404 ? 'Not found.' : res.status >= 500 ? 'Something went wrong on our side. Please try again.' : 'Request failed.');
    throw new ApiError(res.status, message, data?.errors ?? {});
  }
  return data as T;
}

const get = <T>(path: string, signal?: AbortSignal) => request<T>('GET', path, undefined, signal);
const post = <T>(path: string, body: unknown = {}) => request<T>('POST', path, body);
const put = <T>(path: string, body: unknown) => request<T>('PUT', path, body);
const del = <T>(path: string) => request<T>('DELETE', path);
/** Multipart POST, for forms with photos or documents. */
const upload = async <T>(path: string, values: Record<string, unknown>) => request<T>('POST', path, await toFormData(values));
const enc = encodeURIComponent;

export interface ExploreParams {
  q?: string;
  category?: string;
  sort?: string;
  min?: number | string;
  max?: number | string;
  size?: string[];
  color?: string[];
  maker?: string[];
  discount?: number;
  rating?: number;
  deals?: boolean;
  pickup?: boolean;
  verified?: boolean;
  in_stock?: boolean;
  page?: number;
  per_page?: number;
  facets?: boolean;
}

export interface CheckoutInput {
  items: CartItemInput[];
  coupon?: string | null;
  customer_name: string;
  email: string;
  phone?: string;
  delivery_method: 'shipping' | 'pickup';
  address?: string;
  city?: string;
  postcode?: string;
  country?: string;
  payment_method: string;
  notes?: string;
  measurements?: Record<string, string>;
  card_number?: string;
}

export const api = {
  config: () => get<ShopConfig>('/config'),
  home: () => get<HomeResponse>('/home'),
  categories: () => get<{ data: Category[] }>('/categories'),
  products: (p: ExploreParams) => get<ProductsResponse>('/products' + toQuery({ ...p, facets: p.facets === false ? '0' : undefined })),
  product: (slug: string) => get<{ data: ProductDetail }>(`/products/${encodeURIComponent(slug)}`),
  suggest: (q: string, signal?: AbortSignal) => get<SuggestResponse>('/search/suggest' + toQuery({ q }), signal),
  /** What a product's QR code opens; product is null when it is not on sale. Website 1.38.0 and later. */
  openQr: (code: string) => get<{ product: string | null; variant_id: number | null; store: string }>(`/q/${enc(code)}`),
  stores: (page = 1, seller_type?: SellerType) => get<Paged<StoreCard>>('/stores' + toQuery({ page, seller_type })),
  manufacturers: (p: { category?: string; page?: number } = {}) => get<Paged<StoreCard> & { category: Category | null }>('/manufacturers' + toQuery(p)),
  store: (slug: string, p: { sort?: string; category?: string; page?: number } = {}) =>
    get<{ data: StoreDetail; products: ProductsResponse['data']; meta: Paged<unknown>['meta'] }>(`/stores/${encodeURIComponent(slug)}` + toQuery(p)),
  follow: (slug: string) => post<{ following: boolean; followers: number }>(`/stores/${encodeURIComponent(slug)}/follow`),
  review: (slug: string, rating: number, comment: string) => post<{ message: string }>(`/products/${encodeURIComponent(slug)}/reviews`, { rating, comment }),

  studio: () => get<StudioResponse>('/studio'),
  tailors: (p: { q?: string; city?: string; speciality?: string; home_visit?: boolean; studio?: boolean; page?: number } = {}) =>
    get<Paged<TailorCard> & { cities: { city: string; count: number }[]; specialities: string[] }>('/tailors' + toQuery(p)),
  tailor: (slug: string) => get<{ data: TailorDetail }>(`/tailors/${encodeURIComponent(slug)}`),
  reviewTailor: (slug: string, rating: number, body: string) => post<{ message: string }>(`/tailors/${encodeURIComponent(slug)}/reviews`, { rating, body }),

  login: (email: string, password: string) => post<{ token: string; user: User }>('/auth/login', { email, password, device_name: 'CrazyShoppe app' }),
  sendOtp: (channel: 'email' | 'sms', target: string) => post<OtpResponse>('/auth/otp', { channel, target }),
  register: (d: { name: string; email: string; phone?: string; password: string; password_confirmation: string; email_otp?: string; phone_otp?: string }) =>
    post<{ token: string; user: User }>('/auth/register', { ...d, device_name: 'CrazyShoppe app' }),
  logout: () => post<{ ok: boolean }>('/auth/logout'),
  me: () => get<{ user: User }>('/me'),
  updateMe: (d: Partial<User> & { current_password?: string; password?: string; password_confirmation?: string }) => put<{ user: User }>('/me', d),

  quote: (items: CartItemInput[], coupon?: string | null) => post<Quote>('/cart/quote', { items, coupon: coupon || undefined }),
  checkout: (d: CheckoutInput) => post<{ order: Order; payment: RazorpayPayment | null; payment_error: string | null; issues: Quote['issues'] }>('/checkout', d),
  pay: (number: string) => post<{ payment: RazorpayPayment }>(`/orders/${encodeURIComponent(number)}/pay`),
  verify: (number: string, r: RazorpayResult) =>
    post<{ message: string; order: Order }>(`/orders/${encodeURIComponent(number)}/verify`, r),
  orders: (page = 1) => get<Paged<OrderSummary>>('/orders' + toQuery({ page })),
  order: (number: string) => get<{ data: Order }>(`/orders/${encodeURIComponent(number)}`),
  notifications: () => get<{ data: Notification[]; unread: number }>('/notifications'),
  readNotifications: (id?: number) => post<{ unread: number }>('/notifications/read', id ? { id } : {}),

  conversations: () => get<Paged<Conversation> & { unread: number }>('/messages'),
  conversation: (id: number | string) => get<{ data: Conversation & { messages: ChatMessage[] } }>(`/messages/${id}`),
  sendMessage: (id: number | string, body: string) => post<{ data: ChatMessage }>(`/messages/${id}`, { body }),
  startChat: (store: string, d: { product_id?: number; body?: string } = {}) =>
    post<{ data: Conversation & { messages: ChatMessage[] } }>(`/stores/${encodeURIComponent(store)}/messages`, d),

  pushRegister: (token: string, platform: string) => post<{ ok: boolean; enabled: boolean }>('/push/register', { token, platform, device_name: 'CrazyShoppe app' }),
  pushUnregister: (token: string) => post<{ ok: boolean }>('/push/unregister', { token }),

  // Selling on CrazyShoppe: sign-up (guests create their account here too) and the seller panel.
  sellerSetup: () => get<SellerSetup>('/seller/setup'),
  sellerRegister: (values: Record<string, unknown>) => upload<{ token?: string; user: User; seller: SellerStatus }>('/seller/register', { ...values, device_name: 'CrazyShoppe app' }),
  sellerStatus: () => get<{ seller: SellerStatus }>('/seller/status'),
  sellerOnboarding: (step: 1 | 2 | 3, values: Record<string, unknown>) => upload<{ seller: SellerStatus }>(`/seller/onboarding/${step}`, values),
  gstLookup: (gstin: string) => post<GstLookup>('/seller/gst-lookup', { gstin }),
  sellerVerification: (values: Record<string, unknown>) => upload<{ seller: SellerStatus; message: string }>('/seller/verification', values),
  sellerBank: (values: Record<string, unknown>) => upload<{ seller: SellerStatus; message: string }>('/seller/bank', values),
  sellerDashboard: (range = 30) => get<SellerDashboard>('/seller/dashboard' + toQuery({ range })),
  sellerProducts: (p: { q?: string; status?: string; stock?: string; page?: number } = {}) =>
    get<Paged<SellerProductRow> & { stats: SellerSalesStats }>('/seller/products' + toQuery(p)),
  /** The seller's own product with a scanned barcode, SKU or QR code. Website 1.38.0 and later. */
  sellerFindCode: (code: string) => get<{ product: SellerProductRow; variant_id: number | null }>('/seller/products/find' + toQuery({ code })),
  sellerProductForm: () => get<ProductFormMeta>('/seller/products/form'),
  sellerProduct: (id: number | string) => get<{ data: SellerProductDetail }>(`/seller/products/${id}`),
  sellerSaveProduct: (id: number | null, values: Record<string, unknown>) =>
    upload<{ data: SellerProductDetail; message: string }>(id ? `/seller/products/${id}` : '/seller/products', values),
  sellerDeleteProduct: (id: number) => del<{ ok: boolean; message: string }>(`/seller/products/${id}`),
  sellerStock: (id: number, d: { add?: number; stock?: number; low_stock_threshold?: number; variants?: { id: number; stock: number }[] }) =>
    post<{ data: SellerProductDetail; message: string }>(`/seller/products/${id}/stock`, d),
  sellerOrders: (p: { status?: string; q?: string; page?: number } = {}) => get<Paged<SellerOrderRow> & { counts: Record<string, number> }>('/seller/orders' + toQuery(p)),
  sellerOrder: (number: string) => get<{ data: SellerOrderDetail }>(`/seller/orders/${enc(number)}`),
  sellerOrderStatus: (number: string, d: { status: string; carrier?: string; tracking_number?: string }) =>
    post<{ data: SellerOrderDetail; message: string }>(`/seller/orders/${enc(number)}/status`, d),
  sellerShipment: (number: string, action: 'book' | 'courier' | 'pickup' | 'refresh' | 'cancel', d: Record<string, unknown> = {}) =>
    post<{ data: SellerOrderDetail; message: string }>(`/seller/orders/${enc(number)}/shipment/${action}`, d),
  sellerCouriers: (number: string) => get<{ data: Courier[] }>(`/seller/orders/${enc(number)}/shipment/couriers`),
  sellerLabel: (number: string) => get<{ url: string }>(`/seller/orders/${enc(number)}/shipment/label`),
  sellerEarnings: () => get<Earnings>('/seller/earnings'),
  sellerPayout: () => post<{ ok: boolean; message: string }>('/seller/payouts'),
  sellerPayoutDetail: (id: number | string) => get<PayoutDetail>(`/seller/payouts/${id}`),
  sellerPlan: () => get<SellerPlanState>('/seller/plan?two_years=1'),
  sellerPlanChoose: (plan_id: number, billing_cycle: string) => post<PlanPaymentStart>('/seller/plan', { plan_id, billing_cycle, ...planStore }),
  sellerPlanPay: (invoice: string) => post<PlanPaymentStart>(`/seller/plan/invoices/${enc(invoice)}/pay`, planStore),
  sellerPlanRazorpayChosen: (invoice: string, token: string) => post<PlanPaymentStart>(`/seller/plan/invoices/${enc(invoice)}/razorpay-chosen`, { token }),
  sellerPlanGooglePurchase: (token: string) => post<SellerPlanState & { message: string; paid: boolean; state: 'paid' | 'pending' | 'returned' }>('/seller/plan/google-purchase', { token }),
  sellerPlanVerify: (invoice: string, r: RazorpayResult) => post<SellerPlanState & { message: string; paid: boolean }>(`/seller/plan/invoices/${enc(invoice)}/verify`, r),
  sellerPlanCheck: (invoice: string) => post<SellerPlanState & { message: string; paid: boolean }>(`/seller/plan/invoices/${enc(invoice)}/check`),
  sellerPlanAct: (what: 'trial' | 'cancel' | 'resume' | 'auto-renew', d: Record<string, unknown> = {}) => post<SellerPlanState & { message: string | null; url?: string }>(`/seller/plan/${what}`, d),
  sellerPriceAdvice: (p: { name?: string; category_id?: number | null; price?: number | null; barcode?: string; product_id?: number | null }) =>
    get<PriceAdvice>('/seller/price-advice' + toQuery(p)),
  sellerPriceAlerts: (status: 'new' | 'all' = 'new', page = 1) =>
    get<{ data: PriceAlert[]; open: number; page: number; next_page: number | null }>('/seller/price-alerts' + toQuery({ status, page })),
  sellerPriceAlertAct: (id: number, d: 'apply' | 'dismiss') => post<{ data: PriceAlert; price_changed: boolean }>(`/seller/price-alerts/${id}`, { do: d }),
  sellerInbox: () => get<{ data: SellerConversation[] }>('/seller/inbox'),
  sellerConversation: (id: number | string) =>
    get<{ data: SellerConversation & { messages: ChatMessage[]; products: { id: number; name: string; price: number; stock: number; image: string | null; min_order_qty: number }[] } }>(`/seller/inbox/${id}`),
  sellerReply: (id: number | string, body: string) => post<{ data: ChatMessage }>(`/seller/inbox/${id}`, { body }),
  sellerPaymentLink: (id: number | string, d: { product_id: number; qty?: number; note?: string }) => post<{ data: ChatMessage; message: string }>(`/seller/inbox/${id}/payment-link`, d),

  tailorSetup: () => get<TailorSetup>('/tailor/setup'),
  tailorRegister: (values: Record<string, unknown>) => upload<{ token?: string; user: User; tailor: TailorStatus; message: string }>('/tailor/register', { ...values, device_name: 'CrazyShoppe app' }),
};
