import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { confirmPaymentSchema } from "@/lib/validations";
import { PaymentTrackingService } from "@/services/payment-tracking.service";
import { err, ok, API_ERROR_CODES } from "@/types/api.types";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ tenantId: string; orderId: string }> }
) {
  const { tenantId, orderId } = await params;

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json(err(API_ERROR_CODES.UNAUTHORIZED, "Giriş yapmanız gerekiyor"), { status: 401 });
  }

  // Verify actor is a member of this tenant
  const { data: member } = await supabase
    .from("tenant_members")
    .select("*")
    .eq("tenant_id", tenantId)
    .eq("user_id", user.id)
    .single() as { data: { role: string } | null; error: unknown };

  if (!member) {
    return NextResponse.json(err(API_ERROR_CODES.FORBIDDEN, "Bu mağazaya erişim yetkiniz yok"), { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const parsed = confirmPaymentSchema.safeParse({ orderId, ...body as object });
  if (!parsed.success) {
    return NextResponse.json(
      err(API_ERROR_CODES.VALIDATION_ERROR, "Doğrulama hatası", parsed.error.flatten()),
      { status: 400 }
    );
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

    return NextResponse.json(ok({ message: "Ödeme onaylandı" }));
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Sunucu hatası";
    return NextResponse.json(err(API_ERROR_CODES.INTERNAL_ERROR, msg), { status: 400 });
  }
}
