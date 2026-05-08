import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { productSchema } from "@/lib/validations";
import { ProductRepository } from "@/repositories/product.repository";
import { err, ok, API_ERROR_CODES } from "@/types/api.types";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ tenantId: string }> }
) {
  const { tenantId } = await params;

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json(err(API_ERROR_CODES.UNAUTHORIZED, "Giriş yapmanız gerekiyor"), { status: 401 });
  }

  const repo = new ProductRepository(supabase);
  const products = await repo.listByTenant(tenantId, true); // merchants see all
  return NextResponse.json(ok(products));
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ tenantId: string }> }
) {
  const { tenantId } = await params;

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

  const parsed = productSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      err(API_ERROR_CODES.VALIDATION_ERROR, "Doğrulama hatası", parsed.error.flatten()),
      { status: 400 }
    );
  }

  try {
    const repo = new ProductRepository(supabase);
    const product = await repo.create({
      tenant_id: tenantId,
      name: parsed.data.name,
      description: parsed.data.description ?? null,
      price: parsed.data.price,
      image_url: parsed.data.imageUrl || null,
      status: parsed.data.status,
      category_id: parsed.data.categoryId ?? null,
      barcode: parsed.data.barcode ?? null,
    });

    return NextResponse.json(ok(product), { status: 201 });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Sunucu hatası";
    return NextResponse.json(err(API_ERROR_CODES.INTERNAL_ERROR, msg), { status: 500 });
  }
}
