import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { OrderRepository } from "@/repositories/order.repository";
import { TenantRepository } from "@/repositories/tenant.repository";
import { OrderStatus } from "@/lib/order-machine";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Merchant Dashboard" };

export default async function MerchantDashboardPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // Get first tenant membership
  const { data: membership } = await supabase
    .from("tenant_members")
    .select("*")
    .eq("user_id", user.id)
    .limit(1)
    .single() as { data: { tenant_id: string; role: string } | null; error: unknown };

  if (!membership) {
    return (
      <main className="p-6">
        <p className="text-muted-foreground">Henüz bir mağazaya bağlı değilsiniz.</p>
      </main>
    );
  }

  const tenantRepo = new TenantRepository(supabase);
  const orderRepo = new OrderRepository(supabase);

  const [tenant, activeOrders] = await Promise.all([
    tenantRepo.findById(membership.tenant_id),
    orderRepo.listByTenant(membership.tenant_id, [
      OrderStatus.CREATED,
      OrderStatus.PAYMENT_PENDING,
      OrderStatus.CONFIRMED,
      OrderStatus.PREPARING,
    ]),
  ]);

  return (
    <main className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold">{tenant?.name ?? "Dashboard"}</h1>
        <p className="text-muted-foreground text-sm">{membership.role}</p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-1">
            <CardTitle className="text-sm font-medium text-muted-foreground">Aktif Sipariş</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{activeOrders.length}</p>
          </CardContent>
        </Card>
      </div>

      <section>
        <h2 className="text-lg font-semibold mb-3">Yeni Siparişler</h2>
        {activeOrders.length === 0 ? (
          <p className="text-muted-foreground text-sm">Aktif sipariş bulunmuyor.</p>
        ) : (
          <div className="space-y-3">
            {activeOrders.map((order) => (
              <Card key={order.id}>
                <CardContent className="pt-4 flex items-center justify-between">
                  <div>
                    <p className="font-medium">{order.order_number}</p>
                    <p className="text-sm text-muted-foreground">
                      {order.total.toFixed(2)} TL · {order.payment_method}
                    </p>
                  </div>
                  <Badge>{order.status}</Badge>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
