export const APP_NAME = "SestaKibris";
export const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

// Order number prefix
export const ORDER_PREFIX = "SK";

// Delivery OTP length
export const OTP_LENGTH = 6;

// Platform fee rate (informational only in Phase 1 — not collected)
export const PLATFORM_FEE_RATE = 0.1; // 10%

// Auto-cancel if merchant doesn't confirm payment within this window (ms)
export const PAYMENT_CONFIRM_TIMEOUT_MS = 10 * 60 * 1000; // 10 minutes

// Auto-reassign if courier doesn't pick up within this window (ms)
export const COURIER_PICKUP_TIMEOUT_MS = 15 * 60 * 1000; // 15 minutes

// User roles
export const USER_ROLES = {
  SUPER_ADMIN: "SUPER_ADMIN",
  ADMIN: "ADMIN",
  MERCHANT_OWNER: "MERCHANT_OWNER",
  MERCHANT_MANAGER: "MERCHANT_MANAGER",
  MERCHANT_STAFF: "MERCHANT_STAFF",
  COURIER: "COURIER",
  CUSTOMER: "CUSTOMER",
} as const;

export type UserRole = (typeof USER_ROLES)[keyof typeof USER_ROLES];

// Routes per role (for middleware redirect)
export const ROLE_DEFAULT_ROUTES: Record<UserRole, string> = {
  SUPER_ADMIN: "/admin/dashboard",
  ADMIN: "/admin/dashboard",
  MERCHANT_OWNER: "/merchant/dashboard",
  MERCHANT_MANAGER: "/merchant/orders",
  MERCHANT_STAFF: "/merchant/orders",
  COURIER: "/courier/deliveries",
  CUSTOMER: "/",
};

// Protected route prefixes
export const PROTECTED_ROUTES = {
  customer: ["/cart", "/orders", "/profile"],
  merchant: ["/merchant"],
  courier: ["/courier"],
  admin: ["/admin"],
} as const;
