import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

import { calcTotal, PRODUCTS, type CartItem } from "./catalog";

type CartContextValue = {
  items: CartItem[];
  count: number;
  total: number;
  qtyOf: (id: string) => number;
  setQty: (id: string, qty: number) => void;
  clear: () => void;
  open: boolean;
  setOpen: (open: boolean) => void;
};

const CartContext = createContext<CartContextValue | null>(null);
const STORAGE_KEY = "protoka-cart";

export function CartProvider({ children }: { children: ReactNode }) {
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [loaded, setLoaded] = useState(false);
  const [open, setOpen] = useState(false);

  // Browser storage is read after hydration so server and client markup match.
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          const next: Record<string, number> = {};
          for (const product of PRODUCTS) {
            const qty = (parsed as Record<string, unknown>)[product.id];
            if (typeof qty === "number" && qty >= 1 && qty <= 99) next[product.id] = Math.floor(qty);
          }
          setQuantities(next);
        }
      }
    } catch {
      // Unreadable storage just means an empty cart.
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(quantities));
    } catch {
      // Storage may be unavailable (private mode); the cart still works in memory.
    }
  }, [quantities, loaded]);

  const value = useMemo<CartContextValue>(() => {
    const items = PRODUCTS.flatMap((p) => {
      const qty = quantities[p.id] ?? 0;
      return qty > 0 ? [{ id: p.id, qty }] : [];
    });
    return {
      items,
      count: items.reduce((sum, item) => sum + item.qty, 0),
      total: calcTotal(items),
      qtyOf: (id) => quantities[id] ?? 0,
      setQty: (id, qty) =>
        setQuantities((prev) => {
          const next = { ...prev };
          if (qty <= 0) delete next[id];
          else next[id] = Math.min(99, qty);
          return next;
        }),
      clear: () => setQuantities({}),
      open,
      setOpen,
    };
  }, [quantities, open]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside CartProvider");
  return ctx;
}
