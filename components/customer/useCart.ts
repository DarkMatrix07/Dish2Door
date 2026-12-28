"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { CART_STORAGE_KEY, MAX_LINE_QUANTITY, readStoredCart, writeStoredCart, type StoredCartItem } from "@/lib/cart";
import { flyToCart, tapFeedback } from "@/lib/cart-feedback";

const EMPTY: StoredCartItem[] = [];

// The stored cart is parsed only when its text changes, so every component reading it
// shares one array and React can skip re-rendering the ones that did not change.
let snapshotText: string | null = null;
let snapshot: StoredCartItem[] = EMPTY;

function getSnapshot() {
  let text: string | null = null;
  try {
    text = window.localStorage.getItem(CART_STORAGE_KEY);
  } catch {
    return snapshot;
  }
  if (text !== snapshotText) {
    snapshotText = text;
    snapshot = readStoredCart();
  }
  return snapshot;
}

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener("dish2door-cart-updated", onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener("dish2door-cart-updated", onChange);
  };
}

export function linePricePaise(item: Pick<StoredCartItem, "pricePaise" | "discountPercent">) {
  return Math.round(item.pricePaise * (1 - (item.discountPercent ?? 0) / 100));
}

function warnQuantityCap() {
  toast.error(`You can order up to ${MAX_LINE_QUANTITY} of one item.`, { id: "line-quantity-cap" });
}

// One cart for the home page, kitchen pages and the cart bar. The rules (one kitchen per
// order, the per-line cap) match what checkout enforces on the server.
export function useCart() {
  const lines = useSyncExternalStore(subscribe, getSnapshot, () => EMPTY);

  const add = useCallback((line: StoredCartItem, source?: Element | null) => {
    const cart = readStoredCart();
    const other = cart[0];
    if (other && other.restaurantId !== line.restaurantId) {
      toast.error(`Your cart has food from ${other.restaurantName ?? "another kitchen"}.`, {
        id: "cart-other-kitchen",
        description: "One order can come from one kitchen.",
        action: { label: "Start new cart", onClick: () => { writeStoredCart([line]); tapFeedback(); toast.success(`Added ${line.name}`); } }
      });
      return;
    }
    const existing = cart.find((entry) => entry.id === line.id);
    if (existing && existing.quantity >= MAX_LINE_QUANTITY) return warnQuantityCap();
    writeStoredCart(existing
      ? cart.map((entry) => (entry.id === line.id ? { ...entry, quantity: entry.quantity + 1 } : entry))
      : [...cart, { ...line, quantity: 1 }]);
    if (existing) tapFeedback();
    else flyToCart(source ?? null);
  }, []);

  const step = useCallback((id: string, delta: number) => {
    const cart = readStoredCart();
    const existing = cart.find((entry) => entry.id === id);
    if (!existing) return;
    if (delta > 0 && existing.quantity + delta > MAX_LINE_QUANTITY) return warnQuantityCap();
    writeStoredCart(cart
      .map((entry) => (entry.id === id ? { ...entry, quantity: entry.quantity + delta } : entry))
      .filter((entry) => entry.quantity > 0));
    tapFeedback();
  }, []);

  return useMemo(() => {
    const quantities = new Map(lines.map((line) => [line.id, line.quantity]));
    return {
      lines,
      add,
      step,
      quantityOf: (id: string) => quantities.get(id) ?? 0,
      count: lines.reduce((sum, line) => sum + line.quantity, 0),
      totalPaise: lines.reduce((sum, line) => sum + linePricePaise(line) * line.quantity, 0)
    };
  }, [lines, add, step]);
}
