"use client";

import { useCartStore } from "./store";
import type { CartItem } from "@/types/domain.types";

export function useCart() {
  const store = useCartStore();

  function add(item: CartItem, tenantId: string, tenantSlug: string) {
    store.addItem(item, tenantId, tenantSlug);
  }

  function remove(productId: string) {
    store.removeItem(productId);
  }

  function update(productId: string, qty: number) {
    store.updateQty(productId, qty);
  }

  function clear() {
    store.clearCart();
  }

  return {
    items: store.items,
    tenantId: store.tenantId,
    tenantSlug: store.tenantSlug,
    itemCount: store.itemCount(),
    total: store.total(),
    add,
    remove,
    update,
    clear,
    isEmpty: store.items.length === 0,
  };
}
