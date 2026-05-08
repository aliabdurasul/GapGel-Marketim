import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";
import type { OrderPaymentEvent } from "@/types/domain.types";

type DB = Database;

export class PaymentEventRepository {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  constructor(private db: SupabaseClient<any>) {}

  async append(
    event: Database["public"]["Tables"]["order_payment_events"]["Insert"]
  ): Promise<OrderPaymentEvent> {
    const { data, error } = await this.db
      .from("order_payment_events")
      .insert(event)
      .select()
      .single();
    if (error) throw error;
    return data as OrderPaymentEvent;
  }

  async listByOrder(orderId: string): Promise<OrderPaymentEvent[]> {
    const { data, error } = await this.db
      .from("order_payment_events")
      .select("*")
      .eq("order_id", orderId)
      .order("created_at");
    if (error) throw error;
    return (data ?? []) as OrderPaymentEvent[];
  }
}
