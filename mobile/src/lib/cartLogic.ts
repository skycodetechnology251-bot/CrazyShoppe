/** Pure cart helpers (no React Native imports). The server prices the cart; the phone only keeps the lines. */
import type { CartItemInput } from './types';

export interface CartLine extends CartItemInput {
  /** What the shopper saw when adding it, for instant display before the server quote arrives. */
  name: string;
  slug: string;
  image: string;
  price: number;
  compare_price: number | null;
  label: string | null;
  store: string | null;
}

export function lineKey(l: Pick<CartLine, 'product_id' | 'variant_id' | 'options' | 'tailor_id'>): string {
  const opts = Object.keys(l.options ?? {})
    .sort()
    .map((k) => `${k}=${(l.options ?? {})[k]}`)
    .join('&');
  return `${l.product_id}|${l.variant_id ?? 0}|${l.tailor_id ?? 0}|${opts}`;
}

/** Most units of one line; the same as the website, so bulk orders fit. */
export const MAX_QTY = 100000;

export function addLine(lines: CartLine[], line: CartLine, max = MAX_QTY): CartLine[] {
  const key = lineKey(line);
  const i = lines.findIndex((l) => lineKey(l) === key);
  if (i === -1) return [...lines, { ...line, qty: Math.min(Math.max(1, line.qty), max) }];
  return lines.map((l, j) => (j === i ? { ...l, qty: Math.min(l.qty + Math.max(1, line.qty), max) } : l));
}

export function setQty(lines: CartLine[], key: string, qty: number): CartLine[] {
  if (qty < 1) return lines.filter((l) => lineKey(l) !== key);
  return lines.map((l) => (lineKey(l) === key ? { ...l, qty: Math.min(Math.floor(qty), MAX_QTY) } : l));
}

export function count(lines: CartLine[]): number {
  return lines.reduce((n, l) => n + l.qty, 0);
}

export function toItems(lines: CartLine[]): CartItemInput[] {
  return lines.map(({ product_id, variant_id, qty, options, tailor_id }) => ({ product_id, variant_id: variant_id ?? null, qty, options: options ?? {}, tailor_id: tailor_id ?? null }));
}

/** Picks the variant for the chosen size/colour. */
export function findVariant<V extends { size: string | null; color: string | null }>(variants: V[], size: string | null, color: string | null): V | undefined {
  return variants.find((v) => (v.size ?? null) === (size ?? null) && (v.color ?? null) === (color ?? null))
    ?? (variants.every((v) => !v.color) ? variants.find((v) => v.size === size) : undefined)
    ?? (variants.every((v) => !v.size) ? variants.find((v) => v.color === color) : undefined);
}

/** Unit price for a quantity, from the product's bulk prices (the server's quote has the final say). */
export function bulkUnitPrice(base: number, productPrice: number, tiers: { min_qty: number; price: number }[] | undefined, qty: number): number {
  const tier = [...(tiers ?? [])].sort((a, b) => a.min_qty - b.min_qty).filter((t) => qty >= t.min_qty).pop();
  if (!tier || productPrice <= 0) return base;
  return Math.round(Math.min(base, (base * tier.price) / productPrice) * 100) / 100;
}
