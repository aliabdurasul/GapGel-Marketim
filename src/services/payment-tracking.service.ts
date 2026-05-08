import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";
import { PaymentStatus } from "@/lib/order-machine";
import { OrderRepository } from "@/repositories/order.repository";
import { PaymentEventRepository } from "@/repositories/payment-event.repository";
import { AuditService } from "./audit.service";

type DB = Database;

export interface ConfirmPaymentInput {
  orderId: string;
  actorId: string;
  actorRole: string;
  externalRef?: string;
  note?: string;
}

export interface SendPaymentLinkInput {
  orderId: string;
  actorId: string;
  actorRole: string;
  link: string;
  method: string;
  note?: string;
}

export interface NoteRefundInput {
  orderId: string;
  actorId: string;
  actorRole: string;
  note?: string;
  externalRef?: string;
}

export interface WavePaymentInput {
  orderId: string;
  actorId: string;
  actorRole: string;
  note?: string;
}

export class PaymentTrackingService {
  private orderRepo: OrderRepository;
  private paymentEventRepo: PaymentEventRepository;
  private audit: AuditService;

  constructor(private db: SupabaseClient<DB>) {
    this.orderRepo = new OrderRepository(db);
    this.paymentEventRepo = new PaymentEventRepository(db);
    this.audit = new AuditService(db);
  }

  /** Merchant confirms they received payment externally */
  async confirmPayment(input: ConfirmPaymentInput): Promise<void> {
    const order = await this.orderRepo.findById(input.orderId);
    if (!order) throw new Error("Sipariş bulunamadı");

    const previousStatus = order.payment_status;

    await this.orderRepo.updatePaymentStatus(
      input.orderId,
      PaymentStatus.CONFIRMED_BY_MERCHANT,
      {
        external_payment_ref: input.externalRef ?? null,
        payment_note: input.note ?? null,
      }
    );

    await this.paymentEventRepo.append({
      order_id: input.orderId,
      actor_id: input.actorId,
      actor_role: input.actorRole,
      event_type: "PAYMENT_CONFIRMED",
      previous_status: previousStatus,
      new_status: PaymentStatus.CONFIRMED_BY_MERCHANT,
      note: input.note ?? null,
      metadata: input.externalRef ? { external_ref: input.externalRef } : null,
    });

    await this.audit.logAction({
      userId: input.actorId,
      action: "PAYMENT_CONFIRMED",
      entityType: "order",
      entityId: input.orderId,
    });
  }

  /** Merchant sends payment link to customer (bank transfer, WhatsApp, etc.) */
  async sendPaymentLink(input: SendPaymentLinkInput): Promise<void> {
    const order = await this.orderRepo.findById(input.orderId);
    if (!order) throw new Error("Sipariş bulunamadı");

    const previousStatus = order.payment_status;

    await this.orderRepo.updatePaymentStatus(
      input.orderId,
      PaymentStatus.AWAITING_TRANSFER,
      {
        payment_method: input.method,
        payment_note: input.note ?? null,
      }
    );

    await this.paymentEventRepo.append({
      order_id: input.orderId,
      actor_id: input.actorId,
      actor_role: input.actorRole,
      event_type: "PAYMENT_LINK_SENT",
      previous_status: previousStatus,
      new_status: PaymentStatus.AWAITING_TRANSFER,
      note: input.note ?? null,
      metadata: { link: input.link, method: input.method },
    });

    await this.audit.logAction({
      userId: input.actorId,
      action: "PAYMENT_LINK_SENT",
      entityType: "order",
      entityId: input.orderId,
    });
  }

  /** Admin or merchant notes an external refund was processed */
  async noteRefund(input: NoteRefundInput): Promise<void> {
    const order = await this.orderRepo.findById(input.orderId);
    if (!order) throw new Error("Sipariş bulunamadı");

    const previousStatus = order.payment_status;

    await this.orderRepo.updatePaymentStatus(
      input.orderId,
      PaymentStatus.REFUNDED_EXTERNAL,
      {
        payment_note: input.note ?? null,
        external_payment_ref: input.externalRef ?? null,
      }
    );

    await this.paymentEventRepo.append({
      order_id: input.orderId,
      actor_id: input.actorId,
      actor_role: input.actorRole,
      event_type: "REFUND_NOTED",
      previous_status: previousStatus,
      new_status: PaymentStatus.REFUNDED_EXTERNAL,
      note: input.note ?? null,
    });
  }

  /** Merchant waives payment (e.g., goodwill, comp order) */
  async wavePayment(input: WavePaymentInput): Promise<void> {
    const order = await this.orderRepo.findById(input.orderId);
    if (!order) throw new Error("Sipariş bulunamadı");

    const previousStatus = order.payment_status;

    await this.orderRepo.updatePaymentStatus(input.orderId, PaymentStatus.WAIVED, {
      payment_note: input.note ?? null,
    });

    await this.paymentEventRepo.append({
      order_id: input.orderId,
      actor_id: input.actorId,
      actor_role: input.actorRole,
      event_type: "PAYMENT_WAIVED",
      previous_status: previousStatus,
      new_status: PaymentStatus.WAIVED,
      note: input.note ?? null,
    });

    await this.audit.logAction({
      userId: input.actorId,
      action: "PAYMENT_WAIVED",
      entityType: "order",
      entityId: input.orderId,
    });
  }
}
