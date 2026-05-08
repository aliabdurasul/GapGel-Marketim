import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { CartItem, CartState } from "@/types/domain.types";

interface CartStore extends CartState {
  addItem: (item: CartItem, tenantId: string, tenantSlug: string) => void;
  removeItem: (productId: string) => void;
  updateQty: (productId: string, qty: number) => void;
  clearCart: () => void;
  /** Total item count */
  itemCount: () => number;
  /** Total price */
  total: () => number;
}

export const useCartStore = create<CartStore>()(
  persist(
    (set, get) => ({
      tenantId: null,
      tenantSlug: null,
      items: [],

      addItem(item, tenantId, tenantSlug) {
        const state = get();

        // If adding from a different tenant, clear cart first
        if (state.tenantId && state.tenantId !== tenantId) {
          set({
            tenantId,
            tenantSlug,
            items: [{ ...item, quantity: item.quantity }],
          });
          return;
        }

        const existing = state.items.find((i) => i.productId === item.productId);
        if (existing) {
          set({
            items: state.items.map((i) =>
              i.productId === item.productId
                ? { ...i, quantity: Math.min(i.quantity + item.quantity, 99) }
                : i
            ),
          });
        } else {
          set({
            tenantId,
            tenantSlug,
            items: [...state.items, item],
          });
        }
      },

      removeItem(productId) {
        const items = get().items.filter((i) => i.productId !== productId);
        set({ items, tenantId: items.length === 0 ? null : get().tenantId });
      },

      updateQty(productId, qty) {
        if (qty <= 0) {
          get().removeItem(productId);
          return;
        }
        set({
          items: get().items.map((i) =>
            i.productId === productId ? { ...i, quantity: Math.min(qty, 99) } : i
          ),
        });
      },

      clearCart() {
        set({ tenantId: null, tenantSlug: null, items: [] });
      },

      itemCount() {
        return get().items.reduce((acc, i) => acc + i.quantity, 0);
      },

      total() {
        return get().items.reduce((acc, i) => acc + i.price * i.quantity, 0);
      },
    }),
    {
      name: "sk-cart",
      version: 1,
    }
  )
);
