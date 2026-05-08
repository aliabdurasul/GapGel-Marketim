import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { verifyDeliveryOtpSchema } from "@/lib/validations";
import { OrderService } from "@/services/order.service";
import { OrderStatus } from "@/lib/order-machine";
import { err, ok, API_ERROR_CODES } from "@/types/api.types";
import { USER_ROLES } from "@/lib/constants";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ courierId: string }> }
) {
  const { courierId } = await params;

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json(err(API_ERROR_CODES.UNAUTHORIZED, "Giriş yapmanız gerekiyor"), { status: 401 });
  }

  // Courier can only verify for their own orders
  if (user.id !== courierId) {
    return NextResponse.json(err(API_ERROR_CODES.FORBIDDEN, "Yetkisiz işlem"), { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(err(API_ERROR_CODES.VALIDATION_ERROR, "Geçersiz JSON"), { status: 400 });
  }

  const parsed = verifyDeliveryOtpSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      err(API_ERROR_CODES.VALIDATION_ERROR, "Doğrulama hatası", parsed.error.flatten()),
      { status: 400 }
    );
  }

  // Check OTP via DB function (bcrypt compare, timing-safe)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: isValid, error: otpError } = await (supabase as any).rpc("verify_delivery_otp", {
    p_order_id: parsed.data.orderId,
    p_otp: parsed.data.otp,
  });

  if (otpError || !isValid) {
    return NextResponse.json(
      err(API_ERROR_CODES.OTP_INVALID, "Geçersiz OTP kodu"),
      { status: 400 }
    );
  }

  // Mark OTP as verified
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await (supabase as any)
    .from("delivery_verifications")
    .update({ delivery_verified_at: new Date().toISOString() })
    .eq("order_id", parsed.data.orderId);

  // Transition order to DELIVERED
  try {
    const service = new OrderService(supabase);
    await service.transitionOrder({
      orderId: parsed.data.orderId,
      to: OrderStatus.DELIVERED,
      actorId: user.id,
      actorRole: USER_ROLES.COURIER,
      note: "OTP doğrulandı, teslimat tamamlandı",
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Durum güncellenemedi";
    return NextResponse.json(err(API_ERROR_CODES.INTERNAL_ERROR, msg), { status: 400 });
  }

  return NextResponse.json(ok({ verified: true }));
}
