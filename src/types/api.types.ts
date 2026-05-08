// ─── Standard API response wrapper ───────────────────────────────────────────

export type ApiResponse<T> =
  | { success: true; data: T }
  | { success: false; error: ApiError };

export interface ApiError {
  code: string;
  message: string;
  details?: unknown;
}

// ─── Common error codes ───────────────────────────────────────────────────────

export const API_ERROR_CODES = {
  UNAUTHORIZED: "UNAUTHORIZED",
  FORBIDDEN: "FORBIDDEN",
  NOT_FOUND: "NOT_FOUND",
  VALIDATION_ERROR: "VALIDATION_ERROR",
  RATE_LIMITED: "RATE_LIMITED",
  INVALID_TRANSITION: "INVALID_TRANSITION",
  PAYMENT_REQUIRED: "PAYMENT_REQUIRED",
  OTP_INVALID: "OTP_INVALID",
  INTERNAL_ERROR: "INTERNAL_ERROR",
} as const;

export function ok<T>(data: T): ApiResponse<T> {
  return { success: true, data };
}

export function err(code: string, message: string, details?: unknown): ApiResponse<never> {
  return { success: false, error: { code, message, details } };
}

// ─── Request types ────────────────────────────────────────────────────────────

export interface CreateOrderRequest {
  tenantId: string;
  items: { productId: string; quantity: number }[];
  deliveryAddress: { line: string; district: string; notes?: string };
  paymentMethod: string;
  promoCode?: string;
}

export interface TransitionOrderRequest {
  to: string;
  note?: string;
}

export interface ConfirmPaymentRequest {
  externalRef?: string;
  note?: string;
}

export interface SendPaymentLinkRequest {
  link: string;
  method: string;
  note?: string;
}

export interface VerifyDeliveryOtpRequest {
  otp: string;
}
