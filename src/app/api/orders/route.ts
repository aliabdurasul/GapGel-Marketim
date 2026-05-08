import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { checkRateLimit } from "@/lib/rate-limit";
import { createOrderSchema } from "@/lib/validations";
import { OrderService } from "@/services/order.service";
import { err, ok, API_ERROR_CODES } from "@/types/api.types";

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(err(API_ERROR_CODES.UNAUTHORIZED, "Giriş yapmanız gerekiyor"), { status: 401 });
  }

  // Rate limiting
  const rl = await checkRateLimit("orderCreate", user.id);
  if (!rl.success) {
    return NextResponse.json(
      err(API_ERROR_CODES.RATE_LIMITED, `Çok fazla istek. ${rl.retryAfter}s bekleyin.`),
      { status: 429, headers: { "Retry-After": String(rl.retryAfter) } }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(err(API_ERROR_CODES.VALIDATION_ERROR, "Geçersiz JSON"), { status: 400 });
  }

  const parsed = createOrderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      err(API_ERROR_CODES.VALIDATION_ERROR, "Doğrulama hatası", parsed.error.flatten()),
      { status: 400 }
    );
  }

  try {
    const service = new OrderService(supabase);
    const order = await service.createOrder({
      userId: user.id,
      tenantId: parsed.data.tenantId,
      items: parsed.data.items.map((i) => ({
        productId: i.productId,
        quantity: i.quantity,
        name: "",    // resolved by service from DB
        price: 0,   // resolved by service from DB
        imageUrl: null,
      })),
      deliveryAddress: parsed.data.deliveryAddress,
      paymentMethod: parsed.data.paymentMethod,
      promoCode: parsed.data.promoCode,
      userRole: user.user_metadata?.role ?? "CUSTOMER",
    });

    return NextResponse.json(ok(order), { status: 201 });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Sunucu hatası";
    return NextResponse.json(err(API_ERROR_CODES.INTERNAL_ERROR, msg), { status: 400 });
  }
}
