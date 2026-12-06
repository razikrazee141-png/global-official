"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import type { CartItem } from "@/types/database";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";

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
  const [signedInUserId, setSignedInUserId] = useState<string | null>(null);
  const skipNextRemotePush = useRef(false);

  const pushCartToServer = useCallback(async (nextItems: CartItem[]) => {
    try {
      await fetch("/api/cart", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: nextItems.map((i) => ({
            productId: i.productId,
            quantity: i.quantity,
            customization: i.customization,
          })),
        }),
      });
    } catch {
      // Ignore transient network sync failures
    }
  }, []);

  const loadRemoteCart = useCallback(async (localSnapshot: CartItem[]) => {
    try {
      const res = await fetch("/api/cart");
      if (!res.ok) return;
      const data = (await res.json()) as { items?: CartItem[]; unauthenticated?: boolean };
      if (data.unauthenticated) return;

      const remoteItems = data.items || [];
      if (remoteItems.length > 0 && localSnapshot.length === 0) {
        skipNextRemotePush.current = true;
        setItems(remoteItems);
      } else if (localSnapshot.length > 0 && remoteItems.length === 0) {
        await pushCartToServer(localSnapshot);
      } else if (remoteItems.length > 0) {
        skipNextRemotePush.current = true;
        setItems(remoteItems);
      }
    } catch {
      // Ignore transient remote cart fetch errors
    }
  }, [pushCartToServer]);

  useEffect(() => {
    let initialLocal: CartItem[] = [];
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as CartItem[];
        if (Array.isArray(parsed)) {
          initialLocal = parsed;
          setItems(parsed);
        }
      }
    } catch {
      // Ignore invalid local storage state
    } finally {
      setHydrated(true);
    }

    const supabase = createBrowserSupabaseClient();
    if (!supabase) return;

    supabase.auth.getUser().then(({ data }) => {
      if (data.user) {
        setSignedInUserId(data.user.id);
        loadRemoteCart(initialLocal);
      }
    });

    const { data: authSub } = supabase.auth.onAuthStateChange((_event, session) => {
      const uid = session?.user?.id ?? null;
      setSignedInUserId(uid);
      if (uid) {
        const currentLocal = (() => {
          try {
            const raw = localStorage.getItem(STORAGE_KEY);
            return raw ? (JSON.parse(raw) as CartItem[]) : [];
          } catch {
            return [];
          }
        })();
        loadRemoteCart(currentLocal);
      }
    });

    return () => {
      authSub.subscription.unsubscribe();
    };
  }, [loadRemoteCart]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage quota errors
    }

    if (signedInUserId) {
      if (skipNextRemotePush.current) {
        skipNextRemotePush.current = false;
      } else {
        pushCartToServer(items);
      }
    }
  }, [items, hydrated, signedInUserId, pushCartToServer]);

  const addItem = (incoming: Omit<CartItem, "id">) => {
    setItems((prev) => {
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
