import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";

type DB = Database;

export class AuditService {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  constructor(private db: SupabaseClient<any>) {}

  async logAction(params: {
    userId?: string;
    tenantId?: string;
    action: string;
    entityType?: string;
    entityId?: string;
    metadata?: Record<string, unknown>;
    ipAddress?: string;
  }): Promise<void> {
    const { error } = await this.db.from("audit_logs").insert({
      user_id: params.userId ?? null,
      tenant_id: params.tenantId ?? null,
      action: params.action,
      entity_type: params.entityType ?? null,
      entity_id: params.entityId ?? null,
      metadata: params.metadata ?? null,
      ip_address: params.ipAddress ?? null,
    });

    // Audit log failures must not throw — log to stderr and move on
    if (error) {
      console.error("[AuditService] Failed to log action:", params.action, error);
    }
  }
}
