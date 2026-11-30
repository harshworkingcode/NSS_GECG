import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { MerchandiseProduct } from '../types/nss';
import { resolveVariantStock } from '../utils/store';

export interface CartItem {
  key: string;
  productId: string;
  slug: string;
  name: string;
  nameHi?: string;
  priceINR: number;
  size: string;
  color: string;
  quantity: number;
  maxStock: number;
  imageUrl: string;
  allowCod: boolean;
}

interface MerchandiseContextValue {
  items: CartItem[];
  itemCount: number;
  subtotalINR: number;
  drawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
  addItem: (
    product: MerchandiseProduct,
    size: string,
    color: string,
    quantity?: number
  ) => { ok: boolean; message?: string };
  updateQuantity: (key: string, quantity: number) => void;
  removeItem: (key: string) => void;
  clearCart: () => void;
}

const STORAGE_KEY = 'nss_gec_godda_merch_cart_v1';

const MerchandiseContext = createContext<MerchandiseContextValue | null>(null);

function makeCartKey(productId: string, size: string, color: string): string {
  return `${productId}::${size}::${color}`;
}

export const MerchandiseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [items, setItems] = useState<CartItem[]>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (!saved) return [];
      const parsed = JSON.parse(saved) as CartItem[];
      return Array.isArray(parsed) ? parsed.filter((x) => x && x.productId && x.quantity > 0) : [];
    } catch {
      return [];
    }
  });
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage quota issues
    }
  }, [items]);

  const addItem = useCallback(
    (product: MerchandiseProduct, size: string, color: string, quantity = 1) => {
      const maxStock = resolveVariantStock(product, size, color);
      if (!product.active || maxStock <= 0) {
        return { ok: false, message: 'This selected option is currently out of stock.' };
      }

      const key = makeCartKey(product.id, size, color);
      const safeAdd = Math.max(1, Math.min(25, Math.floor(quantity)));
      let capped = false;

      setItems((prev) => {
        const existing = prev.find((item) => item.key === key);
        if (existing) {
          const nextQty = Math.min(maxStock, 25, existing.quantity + safeAdd);
          if (nextQty === existing.quantity) capped = true;
          return prev.map((item) =>
            item.key === key
              ? { ...item, quantity: nextQty, maxStock, priceINR: product.priceINR }
              : item
          );
        }
        const initialQty = Math.min(maxStock, 25, safeAdd);
        return [
          ...prev,
          {
            key,
            productId: product.id,
            slug: product.slug || product.id,
            name: product.name,
            nameHi: product.nameHi,
            priceINR: product.priceINR,
            size,
            color,
            quantity: initialQty,
            maxStock,
            imageUrl: product.images?.[0] || '',
            allowCod: product.allowCod,
          },
        ];
      });

      setDrawerOpen(true);
      return capped
        ? { ok: true, message: 'Maximum available stock already in cart.' }
        : { ok: true };
    },
    []
  );

  const updateQuantity = useCallback((key: string, quantity: number) => {
    const cleanQty = Math.floor(quantity);
    if (cleanQty <= 0) {
      setItems((prev) => prev.filter((item) => item.key !== key));
      return;
    }
    setItems((prev) =>
      prev.map((item) =>
        item.key === key
          ? { ...item, quantity: Math.min(item.maxStock || 25, 25, cleanQty) }
          : item
      )
    );
  }, []);

  const removeItem = useCallback((key: string) => {
    setItems((prev) => prev.filter((item) => item.key !== key));
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const itemCount = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity, 0),
    [items]
  );

  const subtotalINR = useMemo(
    () => items.reduce((sum, item) => sum + item.priceINR * item.quantity, 0),
    [items]
  );

  return (
    <MerchandiseContext.Provider
      value={{
        items,
        itemCount,
        subtotalINR,
        drawerOpen,
        setDrawerOpen,
        addItem,
        updateQuantity,
        removeItem,
        clearCart,
      }}
    >
      {children}
    </MerchandiseContext.Provider>
  );
};

export function useMerchandiseCart(): MerchandiseContextValue {
  const ctx = useContext(MerchandiseContext);
  if (!ctx) {
    throw new Error('useMerchandiseCart must be used within MerchandiseProvider');
  }
  return ctx;
}
