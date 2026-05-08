import type { Database } from "./database.types";
import type { OrderStatus, PaymentStatus } from "@/lib/order-machine";
import type { UserRole } from "@/lib/constants";

// ─── Row shorthand types ──────────────────────────────────────────────────────

export type Profile = Database["public"]["Tables"]["profiles"]["Row"];
export type Tenant = Database["public"]["Tables"]["tenants"]["Row"];
export type TenantMember = Database["public"]["Tables"]["tenant_members"]["Row"];
export type CourierProfile = Database["public"]["Tables"]["courier_profiles"]["Row"];
export type Product = Database["public"]["Tables"]["products"]["Row"];
export type Category = Database["public"]["Tables"]["categories"]["Row"];
export type Cart = Database["public"]["Tables"]["carts"]["Row"];
export type Order = Database["public"]["Tables"]["orders"]["Row"];
export type OrderItem = Database["public"]["Tables"]["order_items"]["Row"];
export type OrderStateLog = Database["public"]["Tables"]["order_state_logs"]["Row"];
export type OrderPaymentEvent = Database["public"]["Tables"]["order_payment_events"]["Row"];
export type DeliveryVerification = Database["public"]["Tables"]["delivery_verifications"]["Row"];
export type OrderRating = Database["public"]["Tables"]["order_ratings"]["Row"];
export type OrderDispute = Database["public"]["Tables"]["order_disputes"]["Row"];
export type OrderSubstitution = Database["public"]["Tables"]["order_substitutions"]["Row"];
export type PromoCode = Database["public"]["Tables"]["promo_codes"]["Row"];
export type AuditLog = Database["public"]["Tables"]["audit_logs"]["Row"];

// ─── Enriched types ───────────────────────────────────────────────────────────

export interface OrderWithItems extends Order {
  order_items: OrderItem[];
  tenant: Pick<Tenant, "id" | "name" | "slug" | "logo_url" | "phone">;
  delivery_verifications: Pick<DeliveryVerification, "delivery_verified_at"> | null;
  order_ratings: Pick<OrderRating, "merchant_rating" | "courier_rating"> | null;
}

export interface OrderWithFullDetails extends OrderWithItems {
  profiles: Pick<Profile, "id" | "full_name" | "email" | "phone"> | null;
  order_state_logs: OrderStateLog[];
  order_payment_events: OrderPaymentEvent[];
  order_disputes: OrderDispute[];
  order_substitutions: OrderSubstitution[];
}

export interface ProductWithCategory extends Product {
  categories: Pick<Category, "id" | "name" | "slug"> | null;
}

export interface TenantWithMemberRole extends Tenant {
  memberRole: UserRole | null;
}

// ─── Cart ─────────────────────────────────────────────────────────────────────

export interface CartItem {
  productId: string;
  quantity: number;
  name: string;
  price: number;
  imageUrl: string | null;
}

export interface CartState {
  tenantId: string | null;
  tenantSlug: string | null;
  items: CartItem[];
}

// ─── Delivery address snapshot ────────────────────────────────────────────────

export interface DeliveryAddress {
  line: string;
  district: string;
  notes?: string;
}

// ─── Auth session ─────────────────────────────────────────────────────────────

export interface SessionUser {
  id: string;
  email: string;
  role: UserRole;
  tenantId: string | null; // active tenant for merchants
}

// ─── Typed status columns ─────────────────────────────────────────────────────

export type TypedOrder = Omit<Order, "status" | "payment_status"> & {
  status: OrderStatus;
  payment_status: PaymentStatus;
};
