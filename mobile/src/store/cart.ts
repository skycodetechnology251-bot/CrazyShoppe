import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { addLine, lineKey, setQty, type CartLine } from '@/lib/cartLogic';

interface CartState {
  lines: CartLine[];
  coupon: string | null;
  add: (line: CartLine) => void;
  setQty: (key: string, qty: number) => void;
  remove: (key: string) => void;
  setCoupon: (code: string | null) => void;
  clear: () => void;
}

export const useCart = create<CartState>()(
  persist(
    (set) => ({
      lines: [],
      coupon: null,
      add: (line) => set((s) => ({ lines: addLine(s.lines, line) })),
      setQty: (key, qty) => set((s) => ({ lines: setQty(s.lines, key, qty) })),
      remove: (key) => set((s) => ({ lines: setQty(s.lines, key, 0) })),
      setCoupon: (coupon) => set({ coupon: coupon ? coupon.trim().toUpperCase() : null }),
      clear: () => set({ lines: [], coupon: null }),
    }),
    { name: 'cs_cart', storage: createJSONStorage(() => AsyncStorage), version: 1 },
  ),
);

export const useCartCount = () => useCart((s) => s.lines.reduce((n, l) => n + l.qty, 0));
export { lineKey };
