import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";
import type { Tenant, TenantMember } from "@/types/domain.types";

type DB = Database;

export class TenantRepository {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  constructor(private db: SupabaseClient<any>) {}

  async findBySlug(slug: string): Promise<Tenant | null> {
    const { data, error } = await this.db
      .from("tenants")
      .select("*")
      .eq("slug", slug)
      .eq("approval_status", "approved")
      .single();
    if (error) return null;
    return data as Tenant;
  }

  async findById(id: string): Promise<Tenant | null> {
    const { data, error } = await this.db
      .from("tenants")
      .select("*")
      .eq("id", id)
      .single();
    if (error) return null;
    return data as Tenant;
  }

  async listApproved(): Promise<Tenant[]> {
    const { data, error } = await this.db
      .from("tenants")
      .select("*")
      .eq("approval_status", "approved")
      .order("name");
    if (error) throw error;
    return (data ?? []) as Tenant[];
  }

  async getMemberRole(tenantId: string, userId: string): Promise<string | null> {
    const { data, error } = await this.db
      .from("tenant_members")
      .select("role")
      .eq("tenant_id", tenantId)
      .eq("user_id", userId)
      .single();
    if (error) return null;
    return data.role;
  }

  async isMember(tenantId: string, userId: string): Promise<boolean> {
    const role = await this.getMemberRole(tenantId, userId);
    return role !== null;
  }

  async update(
    id: string,
    updates: Database["public"]["Tables"]["tenants"]["Update"]
  ): Promise<Tenant | null> {
    const { data, error } = await this.db
      .from("tenants")
      .update(updates)
      .eq("id", id)
      .select()
      .single();
    if (error) throw error;
    return data as Tenant;
  }

  async listMembers(tenantId: string): Promise<TenantMember[]> {
    const { data, error } = await this.db
      .from("tenant_members")
      .select("*")
      .eq("tenant_id", tenantId);
    if (error) throw error;
    return (data ?? []) as TenantMember[];
  }
}
