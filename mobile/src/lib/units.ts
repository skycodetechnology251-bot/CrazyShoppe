/** Units and sizes that fit a category (website 1.37.0 and later). Pure, so it can be unit tested. */
import type { ProductFormMeta } from './types';

export type FormCategory = ProductFormMeta['categories'][number];

/** Measured units: with sizes ("500 ml") the price is for the size, not for 1 litre. */
const MEASURES = ['g', 'kg', 'ml', 'L', 'm'];
const PER: Record<string, string> = { pairs: 'pair', sets: 'set', packs: 'pack', boxes: 'box', bottles: 'bottle', tubes: 'tube', reams: 'ream', dozen: 'dozen', g: 'g', kg: 'kg', ml: 'ml', L: 'L', m: 'metre' };

/** "kg" for "₹60 per kg"; null when the price is simply for one piece or for the chosen size. */
export function perUnit(unit: string | null | undefined, hasSizes: boolean): string | null {
  if (!unit || (hasSizes && MEASURES.includes(unit))) return null;
  return PER[unit] ?? null;
}

const clean = (s: string) => s.trim().toLowerCase();

/** The sizes this category does not take. Empty when the category (or an older website) has no size rules. */
export function wrongSizes(category: FormCategory | null, sizes: string[], saved: string[] = []): string[] {
  const rules = category?.sizes;
  if (!rules) return [];
  const allowed = new Set([...saved, ...rules.extra].map(clean));
  const tests = rules.types.map((t) => {
    try {
      return new RegExp(`^(?:${t.pattern})$`, 'iu');
    } catch {
      return null;
    }
  });
  // A rule this phone cannot read is left to the website, which checks again on save.
  if (tests.includes(null)) return [];
  return [...new Set(sizes.map((s) => s.trim()).filter((s) => s && !allowed.has(clean(s)) && !tests.some((t) => t!.test(s))))];
}

/** Ready-made sizes to tap, without the ones already added. */
export function suggestedSizes(category: FormCategory | null, used: string[] = []): string[] {
  const rules = category?.sizes;
  if (!rules) return [];
  const taken = new Set(used.map(clean));
  const all = [...rules.extra, ...rules.types.flatMap((t) => t.preset.split(','))].map((s) => s.trim()).filter(Boolean);
  const seen = new Set<string>();
  return all.filter((s) => !taken.has(clean(s)) && !seen.has(clean(s)) && !!seen.add(clean(s)));
}
