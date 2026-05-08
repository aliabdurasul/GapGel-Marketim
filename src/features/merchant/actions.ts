"use server";

import { createClient } from "@/lib/supabase/server";
import { confirmPaymentSchema } from "@/lib/validations";
import { PaymentTrackingService } from "@/services/payment-tracking.service";
import type { AuthActionResult } from "@/features/auth/actions";

export async function confirmPaymentAction(
  orderId: string,
  tenantId: string,
  formData: FormData
): Promise<AuthActionResult> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "Oturum bulunamadı" };

  // Verify actor is a tenant member
  const { data: member } = await supabase
    .from("tenant_members")
    .select("*")
    .eq("tenant_id", tenantId)
    .eq("user_id", user.id)
    .single() as { data: { role: string } | null; error: unknown };

  if (!member) return { success: false, error: "Yetkisiz işlem" };

  const parsed = confirmPaymentSchema.safeParse({
    orderId,
    externalRef: (formData.get("externalRef") as string) || undefined,
    note: (formData.get("note") as string) || undefined,
  });

  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  try {
    const service = new PaymentTrackingService(supabase);
    await service.confirmPayment({
      orderId: parsed.data.orderId,
      actorId: user.id,
      actorRole: member.role,
      externalRef: parsed.data.externalRef,
      note: parsed.data.note,
    });
    return { success: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Bilinmeyen hata";
    return { success: false, error: msg };
  }
}
