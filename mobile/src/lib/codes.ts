import makeQr from 'qrcode-generator';

/** Barcodes and QR codes of products: reading scans, and drawing them on the screen and on labels. Same rules as the website's labels. */

const EAN_L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
const EAN_PARITY = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
const C128 = (
  '212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 ' +
  '221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 ' +
  '231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 ' +
  '314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 ' +
  '111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 ' +
  '114131 311141 411131 211412 211214 211232 2331112'
).split(' ');
const flip = (s: string) => [...s].map((b) => (b === '1' ? '0' : '1')).join('');
const back = (s: string) => [...s].reverse().join('');

export function eanOk(code: string): boolean {
  if (!/^(\d{8}|\d{12,13})$/.test(code)) return false;
  const sum = [...code.slice(0, -1)].reverse().reduce((n, d, i) => n + Number(d) * (i % 2 ? 1 : 3), 0);
  return (10 - (sum % 10)) % 10 === Number(code.slice(-1));
}

function code128(text: string): string {
  const pairs = /^(\d\d){2,}$/.test(text);
  const codes = pairs ? [105, ...text.match(/\d\d/g)!.map(Number)] : [104, ...[...text].map((c) => c.charCodeAt(0) - 32)];
  codes.push(codes.reduce((n, c, i) => n + c * Math.max(1, i), 0) % 103, 106);
  return codes.map((c) => [...C128[c]].map((w, i) => (i % 2 ? '0' : '1').repeat(Number(w))).join('')).join('');
}

/** The bars as 1 (black) and 0, and how many empty ones are needed on each side. EAN/UPC when the last digit is right, else Code 128. */
export function barcodeBits(value: string | null | undefined): { bits: string; quiet: number } | null {
  const code = String(value ?? '').trim().replace(/[^\x20-\x7E]/g, '');
  if (!code) return null;
  if (eanOk(code) && code.length === 8) {
    return { quiet: 7, bits: '101' + [...code.slice(0, 4)].map((d) => EAN_L[+d]).join('') + '01010' + [...code.slice(4)].map((d) => flip(EAN_L[+d])).join('') + '101' };
  }
  if (eanOk(code)) {
    const c = code.padStart(13, '0');
    const left = [...c.slice(1, 7)].map((d, i) => (EAN_PARITY[+c[0]][i] === 'L' ? EAN_L[+d] : back(flip(EAN_L[+d])))).join('');
    return { quiet: 11, bits: '101' + left + '01010' + [...c.slice(7)].map((d) => flip(EAN_L[+d])).join('') + '101' };
  }
  return { quiet: 10, bits: code128(code) };
}

/** Empty squares a QR code needs on each side. */
export const QR_QUIET = 4;

/** The rows of a QR code as 1 (black) and 0. */
export function qrRows(text: string): string[] {
  const q = makeQr(0, 'M');
  q.addData(text);
  q.make();
  const n = q.getModuleCount();
  return Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => (q.isDark(r, c) ? '1' : '0')).join(''));
}

/** Black stretches in a row of 1s and 0s: [start, length]. */
export function runs(bits: string): [number, number][] {
  return [...bits.matchAll(/1+/g)].map((m) => [m.index, m[0].length]);
}

/** Product and size/colour in a product's QR code (…/q/12 or …/q/12-3), or null for anything else. */
export function readQrLink(text: string): { code: string; product: number; variant: number | null } | null {
  const m = text.trim().match(/^https?:\/\/[^/\s]+(?:\/[^?#\s]*)?\/q\/((\d{1,18})(?:-(\d{1,18}))?)\/?(?:[?#]\S*)?$/i);
  return m ? { code: m[1], product: Number(m[2]), variant: m[3] ? Number(m[3]) : null } : null;
}

export interface LabelData { shop: string; name: string; option?: string | null; price: string; barcode: string | null; link: string }

/** Label sizes in mm. */
export const LABEL_SIZES: [number, number][] = [[50, 25], [38, 25], [40, 30], [50, 50], [75, 50], [100, 50]];

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** About how wide a text is, in font sizes. Errs on the wide side. */
const wide = (s: string) => [...s].reduce((n, c) => n + (/[iljt.,:;'| /()]/.test(c) ? 0.36 : /[A-Zmw@&₹%]/.test(c) ? 0.8 : 0.6), 0);

/** One label as a page of exactly w × h mm: text and QR code at the top, the barcode below. */
export function labelSvg(d: LabelData, w: number, h: number): string {
  const r = (n: number) => Math.round(n * 1000) / 1000;
  const pad = 1;
  const base = Math.min(3.6, Math.max(2.1, h * 0.095));
  const dot = 0.125; // a printer dot at 203 dpi; bars and squares are whole dots
  const whole = (size: number, most: number) => Math.min(most, Math.floor(size / dot + 1e-6) * dot);
  const out: string[] = [];
  const text = (s: string, cx: number, y: number, size: number, bold: boolean, room: number, cut: boolean) => {
    let t = s;
    if (cut && wide(t) * size > room) {
      const chars = [...t];
      while (chars.length > 1 && (wide(chars.join('')) + 0.8) * size > room) chars.pop();
      t = chars.join('').trimEnd() + '…';
    }
    const fit = cut ? size : Math.min(size, room / wide(t)); // prices and codes get smaller, never cut off
    out.push(`<text x="${r(cx)}" y="${r(y + size * 0.8)}" font-size="${r(fit)}"${bold ? ' font-weight="700"' : ''} text-anchor="middle">${esc(t)}</text>`);
  };

  const bars = barcodeBits(d.barcode);
  const unit = bars ? whole(w / (bars.bits.length + bars.quiet * 2), 0.5) : 0;
  const digits = base * 1.1;
  const low = bars && unit ? Math.max(5, h * 0.24) : 0;
  const qr = qrRows(d.link);
  const sq = whole(Math.min(w * 0.5, h - pad - (low ? low + digits : 0)) / (qr.length + QR_QUIET * 2), 0.625);
  const side = sq * (qr.length + QR_QUIET * 2);
  const top = low ? Math.max(side, h - pad - digits - h * 0.38) : h;

  // Text on the left: the lines that fit, the price always.
  const room = w - side - pad;
  const cx = pad + room / 2;
  const lines: [string, number, boolean, boolean][] = [[d.shop, base * 0.85, false, true], [d.name, base, true, true]];
  if (d.option) lines.push([d.option, base * 0.95, false, true]);
  lines.push([d.price, base * 1.25, true, false]);
  const height = () => lines.reduce((n, l) => n + l[1] * 1.2, 0);
  if (height() > top - pad) lines.shift();
  let y = pad + Math.max(0, (top - pad - height()) / 2);
  for (const [s, size, bold, cut] of lines) {
    text(s, cx, y, size, bold, room - 0.5, cut);
    y += size * 1.2;
  }

  const qx = w - side + QR_QUIET * sq;
  const qy = (top - side) / 2 + QR_QUIET * sq;
  out.push(`<path d="${qr.map((row, i) => runs(row).map(([x, n]) => `M${r(qx + x * sq)} ${r(qy + i * sq)}h${r(n * sq)}v${r(sq)}h-${r(n * sq)}z`).join('')).join('')}"/>`);
  if (bars && unit) {
    const bx = (w - bars.bits.length * unit) / 2;
    const end = h - pad - digits;
    out.push(`<path d="${runs(bars.bits).map(([x, n]) => `M${r(bx + x * unit)} ${r(top)}h${r(n * unit)}V${r(end)}h-${r(n * unit)}z`).join('')}"/>`);
    text(d.barcode!, w / 2, end + digits * 0.1, base * 0.9, false, w - pad * 2, false);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges" font-family="Roboto, 'Noto Sans', 'Noto Sans Devanagari', Arial, sans-serif">${out.join('')}</svg>`;
}

/** The label as a web page for the phone's print screen. */
export function labelHtml(d: LabelData, w: number, h: number): string {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>@page{size:${w}mm ${h}mm;margin:0}html,body{margin:0;padding:0;height:100%;overflow:hidden;background:#fff}svg{display:block;width:100%;height:100%}</style></head><body>${labelSvg(d, w, h)}</body></html>`;
}
