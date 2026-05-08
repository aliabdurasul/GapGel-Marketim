import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { transitionOrderSchema } from "@/lib/validations";
import { OrderService } from "@/services/order.service";
import { err, ok, API_ERROR_CODES } from "@/types/api.types";
import { OrderStatus } from "@/lib/order-machine";
import { USER_ROLES } from "@/lib/constants";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ orderId: string }> }
) {
  const { orderId } = await params;

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json(err(API_ERROR_CODES.UNAUTHORIZED, "Giriş yapmanız gerekiyor"), { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(err(API_ERROR_CODES.VALIDATION_ERROR, "Geçersiz JSON"), { status: 400 });
  }

  const parsed = transitionOrderSchema.safeParse({ orderId, ...body as object });
  if (!parsed.success) {
    return NextResponse.json(
      err(API_ERROR_CODES.VALIDATION_ERROR, "Doğrulama hatası", parsed.error.flatten()),
      { status: 400 }
    );
  }

  const role: string = user.user_metadata?.role ?? USER_ROLES.CUSTOMER;
  const isAdmin = role === USER_ROLES.ADMIN || role === USER_ROLES.SUPER_ADMIN;

  try {
    const service = new OrderService(supabase);
    const order = await service.transitionOrder({
      orderId: parsed.data.orderId,
      to: parsed.data.to as OrderStatus,
      actorId: user.id,
      actorRole: role,
      note: parsed.data.note,
      isAdmin,
    });

    return NextResponse.json(ok(order));
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Sunucu hatası";
    return NextResponse.json(err(API_ERROR_CODES.INVALID_TRANSITION, msg), { status: 400 });
  }
}
