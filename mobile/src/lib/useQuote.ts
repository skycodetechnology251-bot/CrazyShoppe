import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { api } from './api';
import { toItems } from './cartLogic';
import { useCart } from '@/store/cart';

/** Server-priced view of the phone's cart (re-quoted shortly after every change). */
export function useQuote() {
  const lines = useCart((s) => s.lines);
  const coupon = useCart((s) => s.coupon);
  const items = toItems(lines);
  const key = JSON.stringify([items, coupon]);
  const [debounced, setDebounced] = useState(key);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(key), 300);
    return () => clearTimeout(t);
  }, [key]);
  const [dItems, dCoupon] = JSON.parse(debounced) as [ReturnType<typeof toItems>, string | null];
  return useQuery({
    queryKey: ['quote', debounced],
    queryFn: () => api.quote(dItems, dCoupon),
    enabled: dItems.length > 0,
    placeholderData: keepPreviousData,
  });
}
