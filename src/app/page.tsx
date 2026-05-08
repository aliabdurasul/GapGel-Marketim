import { createClient } from "@/lib/supabase/server";
import { TenantRepository } from "@/repositories/tenant.repository";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";

export default async function HomePage() {
  const supabase = await createClient();
  const repo = new TenantRepository(supabase);
  const tenants = await repo.listApproved();

  return (
    <main className="min-h-screen bg-background">
      <header className="border-b px-4 py-3 sticky top-0 bg-background/80 backdrop-blur z-10">
        <h1 className="text-xl font-bold">SestaKibris</h1>
      </header>

      <section className="p-4">
        <h2 className="text-lg font-semibold mb-3">Marketler</h2>
        {tenants.length === 0 ? (
          <p className="text-muted-foreground text-sm">Henüz market bulunmuyor.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {tenants.map((tenant) => (
              <Link key={tenant.id} href={`/stores/${tenant.slug}`}>
                <Card className="hover:shadow-md transition-shadow cursor-pointer h-full">
                  <CardHeader className="pb-2">
                    <div className="flex items-center gap-3">
                      <div>
                        <CardTitle className="text-base">{tenant.name}</CardTitle>
                        <p className="text-xs text-muted-foreground">{tenant.district}</p>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="pt-0">
                    <p className="text-sm text-muted-foreground line-clamp-2 mb-3">
                      {tenant.description}
                    </p>
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge variant={tenant.is_open ? "default" : "secondary"}>
                        {tenant.is_open ? "Açık" : "Kapalı"}
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        Min. {tenant.min_order_amount} TL · {tenant.avg_prep_minutes} dk
                      </span>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
