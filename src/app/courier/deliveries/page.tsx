import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { OrderRepository } from "@/repositories/order.repository";
import { OrderStatus } from "@/lib/order-machine";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Teslimatlarım" };

export default async function CourierDeliveriesPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const repo = new OrderRepository(supabase);
  const orders = await repo.listByCourier(user.id, [
    OrderStatus.ASSIGNED,
    OrderStatus.OUT_FOR_DELIVERY,
  ]);

  return (
    <main className="p-4 space-y-4">
      <h1 className="text-xl font-bold">Aktif Teslimatlar</h1>

      {orders.length === 0 ? (
        <p className="text-muted-foreground text-sm">Atanmış teslimat bulunmuyor.</p>
      ) : (
        <div className="space-y-3">
          {orders.map((order) => (
            <Card key={order.id}>
              <CardContent className="pt-4 space-y-1">
                <div className="flex items-center justify-between">
                  <p className="font-semibold">{order.order_number}</p>
                  <Badge>{order.status}</Badge>
                </div>
                <p className="text-sm text-muted-foreground">
                  {(order.delivery_address as { line?: string })?.line ?? "Adres belirtilmemiş"}
                </p>
                <p className="text-sm font-medium">{order.total.toFixed(2)} TL</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </main>
  );
}
