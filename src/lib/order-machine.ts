// ─── Order Status ────────────────────────────────────────────────────────────

export enum OrderStatus {
  CREATED = "CREATED",
  PAYMENT_PENDING = "PAYMENT_PENDING",
  CONFIRMED = "CONFIRMED",
  PREPARING = "PREPARING",
  ASSIGNED = "ASSIGNED",
  OUT_FOR_DELIVERY = "OUT_FOR_DELIVERY",
  DELIVERED = "DELIVERED",
  COMPLETED = "COMPLETED",
  CANCELLED = "CANCELLED",
}

// ─── Payment Status ───────────────────────────────────────────────────────────

export enum PaymentStatus {
  PENDING = "PENDING",
  AWAITING_TRANSFER = "AWAITING_TRANSFER",
  CONFIRMED_BY_MERCHANT = "CONFIRMED_BY_MERCHANT",
  WAIVED = "WAIVED",
  DISPUTED = "DISPUTED",
  REFUNDED_EXTERNAL = "REFUNDED_EXTERNAL",
}

// ─── Allowed transitions per status ──────────────────────────────────────────

const TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  [OrderStatus.CREATED]: [OrderStatus.PAYMENT_PENDING, OrderStatus.CANCELLED],
  [OrderStatus.PAYMENT_PENDING]: [OrderStatus.CONFIRMED, OrderStatus.CANCELLED],
  [OrderStatus.CONFIRMED]: [OrderStatus.PREPARING, OrderStatus.CANCELLED],
  [OrderStatus.PREPARING]: [OrderStatus.ASSIGNED, OrderStatus.CANCELLED],
  [OrderStatus.ASSIGNED]: [
    OrderStatus.OUT_FOR_DELIVERY,
    OrderStatus.PREPARING, // courier reassignment
  ],
  [OrderStatus.OUT_FOR_DELIVERY]: [OrderStatus.DELIVERED],
  [OrderStatus.DELIVERED]: [OrderStatus.COMPLETED],
  [OrderStatus.COMPLETED]: [],
  [OrderStatus.CANCELLED]: [],
};

// ─── Guards ───────────────────────────────────────────────────────────────────

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return TRANSITIONS[from]?.includes(to) ?? false;
}

export function canAdminOverride(_from: OrderStatus, to: OrderStatus): boolean {
  return Object.values(OrderStatus).includes(to);
}

export function isTerminal(status: OrderStatus): boolean {
  return status === OrderStatus.COMPLETED || status === OrderStatus.CANCELLED;
}

// ─── Payment guard ────────────────────────────────────────────────────────────

/**
 * PAYMENT_PENDING → CONFIRMED requires payment_status to be satisfied.
 * Enforced in order.service.ts — this function provides the rule.
 */
export function paymentAllowsConfirmation(paymentStatus: PaymentStatus): boolean {
  return (
    paymentStatus === PaymentStatus.CONFIRMED_BY_MERCHANT ||
    paymentStatus === PaymentStatus.WAIVED
  );
}

// ─── Labels (Turkish) ────────────────────────────────────────────────────────

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  [OrderStatus.CREATED]: "Oluşturuldu",
  [OrderStatus.PAYMENT_PENDING]: "Ödeme Bekleniyor",
  [OrderStatus.CONFIRMED]: "Onaylandı",
  [OrderStatus.PREPARING]: "Hazırlanıyor",
  [OrderStatus.ASSIGNED]: "Kurye Atandı",
  [OrderStatus.OUT_FOR_DELIVERY]: "Yolda",
  [OrderStatus.DELIVERED]: "Teslim Edildi",
  [OrderStatus.COMPLETED]: "Tamamlandı",
  [OrderStatus.CANCELLED]: "İptal Edildi",
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  [PaymentStatus.PENDING]: "Ödeme Bekleniyor",
  [PaymentStatus.AWAITING_TRANSFER]: "Transfer Bekleniyor",
  [PaymentStatus.CONFIRMED_BY_MERCHANT]: "Ödeme Onaylandı",
  [PaymentStatus.WAIVED]: "Muaf Tutuldu",
  [PaymentStatus.DISPUTED]: "İtiraz Açıldı",
  [PaymentStatus.REFUNDED_EXTERNAL]: "İade Edildi",
};

// ─── Payment method display ───────────────────────────────────────────────────

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  cash_on_delivery: "Kapıda Nakit",
  card_on_delivery: "Kapıda Kart",
  bank_transfer: "Havale / EFT",
  iyzico_link: "iyzico Ödeme Linki",
  paytr_link: "PayTR Ödeme Linki",
  whatsapp: "WhatsApp Ödeme",
  pos: "POS Terminali",
  other: "Diğer",
};

export const ALL_PAYMENT_METHODS = Object.keys(PAYMENT_METHOD_LABELS);
