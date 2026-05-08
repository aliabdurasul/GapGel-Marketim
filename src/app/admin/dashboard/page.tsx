import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { OrderRepository } from "@/repositories/order.repository";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Admin Dashboard" };

export default async function AdminDashboardPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const repo = new OrderRepository(supabase);
  const orders = await repo.listActiveForAdmin(50);

  return (
    <main className="p-6 space-y-6">
      <h1 className="text-2xl font-bold">Admin Dashboard</h1>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-1">
            <CardTitle className="text-sm font-medium text-muted-foreground">Aktif Sipariş</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{orders.length}</p>
          </CardContent>
        </Card>
      </div>

      <section>
        <h2 className="text-lg font-semibold mb-3">Tüm Aktif Siparişler</h2>
        {orders.length === 0 ? (
          <p className="text-muted-foreground text-sm">Aktif sipariş yok.</p>
        ) : (
          <div className="space-y-2">
            {orders.map((order) => (
              <Card key={order.id}>
                <CardContent className="pt-4 flex items-center justify-between">
                  <div>
                    <p className="font-medium">{order.order_number}</p>
                    <p className="text-sm text-muted-foreground">
                      {order.total.toFixed(2)} TL
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Badge variant="outline">{order.payment_status}</Badge>
                    <Badge>{order.status}</Badge>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
