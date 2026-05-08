import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";
import type { Product, ProductWithCategory } from "@/types/domain.types";

type DB = Database;

export class ProductRepository {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  constructor(private db: SupabaseClient<any>) {}

  async listByTenant(tenantId: string, includeHidden = false): Promise<ProductWithCategory[]> {
    let query = this.db
      .from("products")
      .select("*, categories(id, name, slug)")
      .eq("tenant_id", tenantId)
      .order("sort_order");

    if (!includeHidden) {
      query = query.in("status", ["active", "out_of_stock"]);
    }

    const { data, error } = await query;
    if (error) throw error;
    return (data ?? []) as ProductWithCategory[];
  }

  async findById(id: string): Promise<Product | null> {
    const { data, error } = await this.db
      .from("products")
      .select("*")
      .eq("id", id)
      .single();
    if (error) return null;
    return data as Product;
  }

  async findManyByIds(ids: string[]): Promise<Product[]> {
    if (ids.length === 0) return [];
    const { data, error } = await this.db
      .from("products")
      .select("*")
      .in("id", ids);
    if (error) throw error;
    return (data ?? []) as Product[];
  }

  async create(
    insert: Database["public"]["Tables"]["products"]["Insert"]
  ): Promise<Product> {
    const { data, error } = await this.db
      .from("products")
      .insert(insert)
      .select()
      .single();
    if (error) throw error;
    return data as Product;
  }

  async update(
    id: string,
    tenantId: string,
    updates: Database["public"]["Tables"]["products"]["Update"]
  ): Promise<Product | null> {
    const { data, error } = await this.db
      .from("products")
      .update(updates)
      .eq("id", id)
      .eq("tenant_id", tenantId)
      .select()
      .single();
    if (error) throw error;
    return data as Product;
  }

  async setStatus(
    id: string,
    tenantId: string,
    status: "active" | "out_of_stock" | "hidden"
  ): Promise<void> {
    const { error } = await this.db
      .from("products")
      .update({ status })
      .eq("id", id)
      .eq("tenant_id", tenantId);
    if (error) throw error;
  }
}
