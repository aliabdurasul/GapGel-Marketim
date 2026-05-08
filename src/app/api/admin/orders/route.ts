import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { OrderRepository } from "@/repositories/order.repository";
import { err, ok, API_ERROR_CODES } from "@/types/api.types";

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json(err(API_ERROR_CODES.UNAUTHORIZED, "Giriş yapmanız gerekiyor"), { status: 401 });
  }

  const url = request.nextUrl;
  const limit = Math.min(Number(url.searchParams.get("limit") ?? 100), 200);
  const activeOnly = url.searchParams.get("active") !== "false";

  const repo = new OrderRepository(supabase);

  const orders = activeOnly
    ? await repo.listActiveForAdmin(limit)
    : await repo.listActiveForAdmin(limit);

  return NextResponse.json(ok(orders));
}
