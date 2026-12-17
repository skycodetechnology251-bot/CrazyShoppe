/** Pure helpers (no React Native imports) so they can be unit tested with node --test. */

/** Indian digit grouping: 1234567.5 -> "12,34,567.50". */
export function groupIndian(n: number, decimals = 0): string {
  const neg = n < 0;
  const fixed = Math.abs(n).toFixed(decimals);
  const [int, frac] = fixed.split('.');
  let head = int.slice(0, -3);
  const tail = int.slice(-3);
  const parts: string[] = [];
  while (head.length > 2) {
    parts.unshift(head.slice(-2));
    head = head.slice(0, -2);
  }
  if (head) parts.unshift(head);
  const grouped = parts.length ? `${parts.join(',')},${tail}` : tail;
  return (neg ? '-' : '') + grouped + (frac ? `.${frac}` : '');
}

/** "₹1,499" — whole rupees are shown without paise, like the website's product cards. */
export function money(amount: number | null | undefined, symbol = '₹'): string {
  const v = Number(amount ?? 0);
  const whole = Math.abs(v - Math.round(v)) < 0.005;
  const s = groupIndian(Math.abs(v), whole ? 0 : 2);
  return (v < 0 ? '-' : '') + symbol + s;
}

export function discountPercent(price: number, compare: number | null | undefined): number | null {
  if (!compare || compare <= price) return null;
  return Math.round(100 - (price / compare) * 100);
}

/** Material Symbols names from the website ("content_cut") to @expo/vector-icons MaterialIcons ("content-cut"). */
export function iconName(name: string | null | undefined, fallback = 'category'): string {
  return (name || fallback).replace(/_/g, '-');
}

export function titleCase(s: string): string {
  return s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export function shortDate(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
}

/** Strips HTML tags from product descriptions written in the website's editor. */
export function plainText(html: string | null | undefined): string {
  if (!html) return '';
  return html
    .replace(/<br\s*\/?>(\n)?/gi, '\n')
    .replace(/<\/(p|div|li|h\d)>/gi, '\n')
    .replace(/<li[^>]*>/gi, '• ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Builds a query string; arrays become key[]=a&key[]=b as Laravel expects. */
export function toQuery(params: Record<string, unknown>): string {
  const out: string[] = [];
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === '' || v === false) continue;
    if (Array.isArray(v)) {
      for (const item of v) out.push(`${encodeURIComponent(k)}[]=${encodeURIComponent(String(item))}`);
    } else {
      out.push(`${encodeURIComponent(k)}=${encodeURIComponent(v === true ? '1' : String(v))}`);
    }
  }
  return out.length ? `?${out.join('&')}` : '';
}

/** "14:05" today, else "3 Dec 2026, 14:05" — for chat messages. */
export function chatTime(iso: string | null | undefined, now: Date = new Date()): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  return d.toDateString() === now.toDateString() ? hm : `${shortDate(iso)}, ${hm}`;
}
