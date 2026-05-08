import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";
import type { Order, OrderItem, OrderWithItems, OrderWithFullDetails, OrderStateLog } from "@/types/domain.types";
import type { OrderStatus } from "@/lib/order-machine";

type DB = Database;

export class OrderRepository {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  constructor(private db: SupabaseClient<any>) {}

  async findById(id: string): Promise<Order | null> {
    const { data, error } = await this.db
      .from("orders")
      .select("*")
      .eq("id", id)
      .single();
    if (error) return null;
    return data as Order;
  }

  async findWithItems(id: string): Promise<OrderWithItems | null> {
    const { data, error } = await this.db
      .from("orders")
      .select(`
        *,
        order_items(*),
        tenant:tenants(id, name, slug, logo_url, phone),
        delivery_verifications(delivery_verified_at),
        order_ratings(merchant_rating, courier_rating)
      `)
      .eq("id", id)
      .single();
    if (error) return null;
    return data as unknown as OrderWithItems;
  }

  async findWithFullDetails(id: string): Promise<OrderWithFullDetails | null> {
    const { data, error } = await this.db
      .from("orders")
      .select(`
        *,
        order_items(*),
        tenant:tenants(id, name, slug, logo_url, phone),
        profiles(id, full_name, email, phone),
        delivery_verifications(delivery_verified_at),
        order_ratings(merchant_rating, courier_rating),
        order_state_logs(*),
        order_payment_events(*),
        order_disputes(*),
        order_substitutions(*)
      `)
      .eq("id", id)
      .single();
    if (error) return null;
    return data as unknown as OrderWithFullDetails;
  }

  async listByUser(userId: string, limit = 20, offset = 0): Promise<OrderWithItems[]> {
    const { data, error } = await this.db
      .from("orders")
      .select(`
        *,
        order_items(*),
        tenant:tenants(id, name, slug, logo_url, phone),
        delivery_verifications(delivery_verified_at),
        order_ratings(merchant_rating, courier_rating)
      `)
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1);
    if (error) throw error;
    return (data ?? []) as unknown as OrderWithItems[];
  }

  async listByTenant(
    tenantId: string,
    statuses?: OrderStatus[],
    limit = 50,
    offset = 0
  ): Promise<OrderWithItems[]> {
    let query = this.db
      .from("orders")
      .select(`
        *,
        order_items(*),
        tenant:tenants(id, name, slug, logo_url, phone),
        delivery_verifications(delivery_verified_at),
        order_ratings(merchant_rating, courier_rating)
      `)
      .eq("tenant_id", tenantId)
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1);

    if (statuses?.length) {
      query = query.in("status", statuses);
    }

    const { data, error } = await query;
    if (error) throw error;
    return (data ?? []) as unknown as OrderWithItems[];
  }

  async listByCourier(courierId: string, statuses?: OrderStatus[]): Promise<OrderWithItems[]> {
    let query = this.db
      .from("orders")
      .select(`
        *,
        order_items(*),
        tenant:tenants(id, name, slug, logo_url, phone),
        delivery_verifications(delivery_verified_at),
        order_ratings(merchant_rating, courier_rating)
      `)
      .eq("courier_id", courierId)
      .order("created_at", { ascending: false });

    if (statuses?.length) {
      query = query.in("status", statuses);
    }

    const { data, error } = await query;
    if (error) throw error;
    return (data ?? []) as unknown as OrderWithItems[];
  }

  async listActiveForAdmin(limit = 100): Promise<Order[]> {
    const { data, error } = await this.db
      .from("orders")
      .select("*")
      .not("status", "in", '("COMPLETED","CANCELLED")')
      .order("created_at", { ascending: false })
      .limit(limit);
    if (error) throw error;
    return (data ?? []) as Order[];
  }

  async create(
    insert: Database["public"]["Tables"]["orders"]["Insert"],
    items: Database["public"]["Tables"]["order_items"]["Insert"][]
  ): Promise<Order> {
    const { data, error } = await this.db
      .from("orders")
      .insert(insert)
      .select()
      .single();
    if (error) throw error;
    const order = data as Order;

    if (items.length > 0) {
      const itemsWithOrderId = items.map((item) => ({
        ...item,
        order_id: order.id,
      }));
      const { error: itemError } = await this.db.from("order_items").insert(itemsWithOrderId);
      if (itemError) throw itemError;
    }

    return order;
  }

  async updateStatus(
    id: string,
    status: string,
    extra?: Partial<Database["public"]["Tables"]["orders"]["Update"]>
  ): Promise<Order> {
    const { data, error } = await this.db
      .from("orders")
      .update({ status, ...extra })
      .eq("id", id)
      .select()
      .single();
    if (error) throw error;
    return data as Order;
  }

  async updatePaymentStatus(
    id: string,
    paymentStatus: string,
    extra?: Partial<Database["public"]["Tables"]["orders"]["Update"]>
  ): Promise<Order> {
    const { data, error } = await this.db
      .from("orders")
      .update({ payment_status: paymentStatus, ...extra })
      .eq("id", id)
      .select()
      .single();
    if (error) throw error;
    return data as Order;
  }

  async appendStateLog(log: Database["public"]["Tables"]["order_state_logs"]["Insert"]): Promise<void> {
    const { error } = await this.db.from("order_state_logs").insert(log);
    if (error) throw error;
  }

  async getStateLogs(orderId: string): Promise<OrderStateLog[]> {
    const { data, error } = await this.db
      .from("order_state_logs")
      .select("*")
      .eq("order_id", orderId)
      .order("created_at");
    if (error) throw error;
    return (data ?? []) as OrderStateLog[];
  }
}
