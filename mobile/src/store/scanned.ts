import { create } from 'zustand';

/** A code that the scan screen read for a field on the screen below it: "barcode", or "barcode:<row>" for a size/colour. */
interface ScannedState {
  field: string | null;
  code: string | null;
  put: (field: string, code: string) => void;
  clear: () => void;
}

export const useScanned = create<ScannedState>()((set) => ({
  field: null,
  code: null,
  put: (field, code) => set({ field, code }),
  clear: () => set({ field: null, code: null }),
}));
