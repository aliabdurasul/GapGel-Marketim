import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";
import type { Order, CartItem } from "@/types/domain.types";
import {
  OrderStatus,
  PaymentStatus,
  canTransition,
  canAdminOverride,
  isTerminal,
  paymentAllowsConfirmation,
  ORDER_STATUS_LABELS,
} from "@/lib/order-machine";
import { PLATFORM_FEE_RATE } from "@/lib/constants";
import { OrderRepository } from "@/repositories/order.repository";
import { ProductRepository } from "@/repositories/product.repository";
import { TenantRepository } from "@/repositories/tenant.repository";
import { AuditService } from "./audit.service";
import { NotificationService } from "./notification.service";
import { UserRepository } from "@/repositories/user.repository";

type DB = Database;

export interface CreateOrderInput {
  userId: string;
  tenantId: string;
  items: CartItem[];
  deliveryAddress: { line: string; district: string; notes?: string };
  paymentMethod: string;
  promoCode?: string;
  userRole: string;
}

export interface TransitionOrderInput {
  orderId: string;
  to: OrderStatus;
  actorId: string;
  actorRole: string;
  note?: string;
  isAdmin?: boolean;
}

export class OrderService {
  private orderRepo: OrderRepository;
  private productRepo: ProductRepository;
  private tenantRepo: TenantRepository;
  private userRepo: UserRepository;
  private audit: AuditService;
  private notifications: NotificationService;

  constructor(private db: SupabaseClient<DB>) {
    this.orderRepo = new OrderRepository(db);
    this.productRepo = new ProductRepository(db);
    this.tenantRepo = new TenantRepository(db);
    this.userRepo = new UserRepository(db);
    this.audit = new AuditService(db);
    this.notifications = new NotificationService();
  }

  async createOrder(input: CreateOrderInput): Promise<Order> {
    const tenant = await this.tenantRepo.findById(input.tenantId);
    if (!tenant) throw new Error("Mağaza bulunamadı");
    if (!tenant.is_open) throw new Error("Mağaza şu an kapalı");

    const productIds = input.items.map((i) => i.productId);
    const products = await this.productRepo.findManyByIds(productIds);
    const productMap = new Map(products.map((p) => [p.id, p]));

    // Validate all products belong to this tenant and are available
    for (const item of input.items) {
      const p = productMap.get(item.productId);
      if (!p) throw new Error(`Ürün bulunamadı: ${item.productId}`);
      if (p.tenant_id !== input.tenantId)
        throw new Error(`Ürün bu mağazaya ait değil: ${item.name}`);
      if (p.status === "hidden")
        throw new Error(`Ürün mevcut değil: ${p.name}`);
    }

    // Calculate totals using DB prices (never trust client prices)
    let subtotal = 0;
    const orderItems: Database["public"]["Tables"]["order_items"]["Insert"][] = input.items.map(
      (item) => {
        const p = productMap.get(item.productId)!;
        const lineTotal = p.price * item.quantity;
        subtotal += lineTotal;
        return {
          order_id: "", // filled after order insert
          product_id: p.id,
          product_name: p.name,
          product_image_url: p.image_url,
          unit_price: p.price,
          quantity: item.quantity,
          line_total: lineTotal,
        };
      }
    );

    if (subtotal < tenant.min_order_amount) {
      throw new Error(
        `Minimum sipariş tutarı ${tenant.min_order_amount} TL. Sepetiniz: ${subtotal.toFixed(2)} TL`
      );
    }

    const total = subtotal + tenant.delivery_fee;
    const platformFeeAmount = parseFloat((total * PLATFORM_FEE_RATE).toFixed(2));

    // Generate order number via DB function
    const { data: numData, error: numError } = await this.db.rpc("generate_order_number");
    if (numError) throw numError;

    const order = await this.orderRepo.create(
      {
        order_number: numData as string,
        user_id: input.userId,
        tenant_id: input.tenantId,
        status: OrderStatus.CREATED,
        payment_status: PaymentStatus.PENDING,
        payment_method: input.paymentMethod,
        subtotal,
        delivery_fee: tenant.delivery_fee,
        discount_amount: 0,
        total,
        platform_fee_amount: platformFeeAmount,
        delivery_address: input.deliveryAddress as unknown as Database["public"]["Tables"]["orders"]["Insert"]["delivery_address"],
        promo_code: input.promoCode ?? null,
      },
      orderItems
    );

    // Append initial state log
    await this.orderRepo.appendStateLog({
      order_id: order.id,
      from_state: "NONE",
      to_state: OrderStatus.CREATED,
      actor_id: input.userId,
      actor_role: input.userRole,
      note: "Sipariş oluşturuldu",
    });

    await this.audit.logAction({
      userId: input.userId,
      tenantId: input.tenantId,
      action: "ORDER_CREATED",
      entityType: "order",
      entityId: order.id,
    });

    return order;
  }

  async transitionOrder(input: TransitionOrderInput): Promise<Order> {
    const order = await this.orderRepo.findById(input.orderId);
    if (!order) throw new Error("Sipariş bulunamadı");

    const from = order.status as OrderStatus;
    const to = input.to;

    if (isTerminal(from)) {
      throw new Error(`Sipariş zaten sonlandırılmış (${from})`);
    }

    const allowed = input.isAdmin
      ? canAdminOverride(from, to)
      : canTransition(from, to);

    if (!allowed) {
      throw new Error(`Geçersiz durum geçişi: ${from} → ${to}`);
    }

    // Enforce payment check before CONFIRMED
    if (to === OrderStatus.CONFIRMED) {
      const payStatus = order.payment_status as PaymentStatus;
      if (!paymentAllowsConfirmation(payStatus)) {
        throw new Error("Ödeme onaylanmadan sipariş doğrulanamaz");
      }
    }

    const statusTimestamps: Record<string, string> = {};
    const now = new Date().toISOString();
    if (to === OrderStatus.CONFIRMED)      statusTimestamps["confirmed_at"] = now;
    if (to === OrderStatus.PREPARING)      statusTimestamps["preparing_at"] = now;
    if (to === OrderStatus.ASSIGNED)       statusTimestamps["assigned_at"] = now;
    if (to === OrderStatus.OUT_FOR_DELIVERY) statusTimestamps["out_for_delivery_at"] = now;
    if (to === OrderStatus.DELIVERED)      statusTimestamps["delivered_at"] = now;
    if (to === OrderStatus.CANCELLED)      statusTimestamps["cancelled_at"] = now;

    const updated = await this.orderRepo.updateStatus(order.id, to, statusTimestamps);

    await this.orderRepo.appendStateLog({
      order_id: order.id,
      from_state: from,
      to_state: to,
      actor_id: input.actorId,
      actor_role: input.actorRole,
      note: input.note ?? null,
    });

    await this.audit.logAction({
      userId: input.actorId,
      action: "ORDER_TRANSITIONED",
      entityType: "order",
      entityId: order.id,
      metadata: { from, to },
    });

    // Best-effort SMS notification
    const customer = await this.userRepo.findById(order.user_id);
    if (customer?.phone) {
      await this.notifications.sendOrderStatusSms(
        customer.phone,
        updated.order_number,
        ORDER_STATUS_LABELS[to]
      );
    }

    return updated;
  }
}
