import { getApiUrl } from './config';
import { toQuery } from './format';
import type {
  CartItemInput, Category, Conversation, ConversationDetail, ChatMessage, HomeResponse, Notification, Order, OrderSummary, Paged, ProductDetail, ProductsResponse,
  Quote, RazorpayPayment, ShopConfig, StoreCard, StoreDetail, StudioResponse, SuggestResponse, TailorCard, TailorDetail, User,
} from './types';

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
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  let res: Response;
  try {
    res = await fetch(getApiUrl() + path, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined, signal });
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
  manufacturer?: boolean;
  bulk?: boolean;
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
  stores: (page = 1, seller_type?: 'vendor' | 'manufacturer') => get<Paged<StoreCard>>('/stores' + toQuery({ page, seller_type })),
  /** Manufacturers, all or those selling in a category (and its sub-categories). */
  manufacturers: (p: { category?: string; page?: number } = {}) =>
    get<Paged<StoreCard> & { category: Category | null }>('/manufacturers' + toQuery(p)),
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
  register: (d: { name: string; email: string; phone?: string; password: string; password_confirmation: string }) =>
    post<{ token: string; user: User }>('/auth/register', { ...d, device_name: 'CrazyShoppe app' }),
  logout: () => post<{ ok: boolean }>('/auth/logout'),
  me: () => get<{ user: User }>('/me'),
  updateMe: (d: Partial<User> & { current_password?: string; password?: string; password_confirmation?: string }) => put<{ user: User }>('/me', d),

  quote: (items: CartItemInput[], coupon?: string | null) => post<Quote>('/cart/quote', { items, coupon: coupon || undefined }),
  checkout: (d: CheckoutInput) => post<{ order: Order; payment: RazorpayPayment | null; payment_error: string | null; issues: Quote['issues'] }>('/checkout', d),
  pay: (number: string) => post<{ payment: RazorpayPayment }>(`/orders/${encodeURIComponent(number)}/pay`),
  verify: (number: string, r: { razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string }) =>
    post<{ message: string; order: Order }>(`/orders/${encodeURIComponent(number)}/verify`, r),
  orders: (page = 1) => get<Paged<OrderSummary>>('/orders' + toQuery({ page })),
  order: (number: string) => get<{ data: Order }>(`/orders/${encodeURIComponent(number)}`),
  conversations: () => get<Paged<Conversation> & { unread: number }>('/messages'),
  conversation: (id: number | string) => get<{ data: ConversationDetail }>(`/messages/${encodeURIComponent(String(id))}`),
  sendMessage: (id: number | string, body: string) => post<{ data: ChatMessage }>(`/messages/${encodeURIComponent(String(id))}`, { body }),
  /** Opens (or reuses) the chat with a store, optionally about a product and with a first message. */
  startChat: (storeSlug: string, d: { product_id?: number; body?: string } = {}) =>
    post<{ data: ConversationDetail }>(`/stores/${encodeURIComponent(storeSlug)}/messages`, d),
  notifications: () => get<{ data: Notification[]; unread: number }>('/notifications'),
  readNotifications: (id?: number) => post<{ unread: number }>('/notifications/read', id ? { id } : {}),
};
