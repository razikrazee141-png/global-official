"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import type { CartItem } from "@/types/database";

interface CartContextValue {
  items: CartItem[];
  totalItems: number;
  estimatedSubtotal: number;
  addItem: (item: Omit<CartItem, "id">) => void;
  updateQuantity: (id: string, quantity: number) => void;
  removeItem: (id: string) => void;
  clearCart: () => void;
  hydrated: boolean;
}

const STORAGE_KEY = "gc_cart_v1";

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as CartItem[];
        if (Array.isArray(parsed)) {
          setItems(parsed);
        }
      }
    } catch {
      // Ignore invalid local storage state
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage quota errors
    }
  }, [items, hydrated]);

  const addItem = (incoming: Omit<CartItem, "id">) => {
    setItems((prev) => {
      // Ready-made items without custom specs merge by productId
      if (incoming.productType === "ready_made") {
        const idx = prev.findIndex(
          (i) => i.productId === incoming.productId && i.productType === "ready_made"
        );
        if (idx >= 0) {
          const copy = [...prev];
          const nextQty = Math.min(
            copy[idx].maxQuantity,
            copy[idx].quantity + incoming.quantity
          );
          copy[idx] = { ...copy[idx], quantity: nextQty };
          return copy;
        }
      }
      const id =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random()}`;
      return [...prev, { ...incoming, id }];
    });
  };

  const updateQuantity = (id: string, quantity: number) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const clamped = Math.max(item.minQuantity, Math.min(item.maxQuantity, quantity));
        return { ...item, quantity: clamped };
      })
    );
  };

  const removeItem = (id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  };

  const clearCart = () => {
    setItems([]);
  };

  const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);
  const estimatedSubtotal = items.reduce(
    (sum, item) => sum + item.unitPrice * item.quantity,
    0
  );

  return (
    <CartContext.Provider
      value={{
        items,
        totalItems,
        estimatedSubtotal,
        addItem,
        updateQuantity,
        removeItem,
        clearCart,
        hydrated,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error("useCart must be used within CartProvider");
  }
  return ctx;
}
