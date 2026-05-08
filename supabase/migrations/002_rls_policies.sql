-- ═══════════════════════════════════════════════════════════════════════════
-- 002_rls_policies.sql
-- Row Level Security for all 16 tables
-- ═══════════════════════════════════════════════════════════════════════════

-- Enable RLS on all tables
ALTER TABLE public.profiles               ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tenants                ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tenant_members         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.courier_profiles       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products               ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.carts                  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders                 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_state_logs       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_payment_events   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_verifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_ratings          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_disputes         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_substitutions    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.promo_codes            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs             ENABLE ROW LEVEL SECURITY;

-- ─── Helper functions ─────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.current_user_role()
  RETURNS TEXT LANGUAGE sql STABLE SECURITY DEFINER AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid()
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
  RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER AS $$
  SELECT current_user_role() IN ('ADMIN','SUPER_ADMIN')
$$;

CREATE OR REPLACE FUNCTION public.is_merchant_of(p_tenant_id UUID)
  RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.tenant_members
    WHERE tenant_id = p_tenant_id
      AND user_id = auth.uid()
  )
$$;

-- ─── profiles ─────────────────────────────────────────────────────────────────

-- Users see only their own profile; admins see all
CREATE POLICY "profiles: own read"
  ON public.profiles FOR SELECT
  USING (id = auth.uid() OR is_admin());

-- Users update their own profile
CREATE POLICY "profiles: own update"
  ON public.profiles FOR UPDATE
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- Trigger-managed insert (no direct client insert)
CREATE POLICY "profiles: admin full"
  ON public.profiles FOR ALL
  USING (is_admin());

-- ─── tenants ─────────────────────────────────────────────────────────────────

-- Public read for approved tenants
CREATE POLICY "tenants: public read"
  ON public.tenants FOR SELECT
  USING (approval_status = 'approved');

-- Admins read all
CREATE POLICY "tenants: admin read"
  ON public.tenants FOR SELECT
  USING (is_admin());

-- Merchants read their own tenant
CREATE POLICY "tenants: member read"
  ON public.tenants FOR SELECT
  USING (is_merchant_of(id));

-- Merchant owners update their own tenant
CREATE POLICY "tenants: owner update"
  ON public.tenants FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.tenant_members
      WHERE tenant_id = id AND user_id = auth.uid() AND role = 'OWNER'
    )
  );

-- Admin full CRUD
CREATE POLICY "tenants: admin manage"
  ON public.tenants FOR ALL
  USING (is_admin());

-- ─── tenant_members ───────────────────────────────────────────────────────────

CREATE POLICY "tenant_members: member read"
  ON public.tenant_members FOR SELECT
  USING (user_id = auth.uid() OR is_merchant_of(tenant_id) OR is_admin());

CREATE POLICY "tenant_members: admin manage"
  ON public.tenant_members FOR ALL
  USING (is_admin());

-- ─── courier_profiles ─────────────────────────────────────────────────────────

CREATE POLICY "courier_profiles: own read"
  ON public.courier_profiles FOR SELECT
  USING (id = auth.uid() OR is_admin());

CREATE POLICY "courier_profiles: own update"
  ON public.courier_profiles FOR UPDATE
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

CREATE POLICY "courier_profiles: admin manage"
  ON public.courier_profiles FOR ALL
  USING (is_admin());

-- ─── categories ──────────────────────────────────────────────────────────────

CREATE POLICY "categories: public read"
  ON public.categories FOR SELECT
  USING (true);

CREATE POLICY "categories: merchant manage"
  ON public.categories FOR ALL
  USING (is_merchant_of(tenant_id) OR is_admin());

-- ─── products ─────────────────────────────────────────────────────────────────

CREATE POLICY "products: public read active"
  ON public.products FOR SELECT
  USING (status IN ('active','out_of_stock'));

CREATE POLICY "products: merchant read all"
  ON public.products FOR SELECT
  USING (is_merchant_of(tenant_id) OR is_admin());

CREATE POLICY "products: merchant manage"
  ON public.products FOR ALL
  USING (is_merchant_of(tenant_id) OR is_admin());

-- ─── carts ───────────────────────────────────────────────────────────────────

CREATE POLICY "carts: own access"
  ON public.carts FOR ALL
  USING (user_id = auth.uid());

-- ─── orders ──────────────────────────────────────────────────────────────────

-- Customers see their own orders
CREATE POLICY "orders: customer read"
  ON public.orders FOR SELECT
  USING (user_id = auth.uid());

-- Customers create orders
CREATE POLICY "orders: customer insert"
  ON public.orders FOR INSERT
  WITH CHECK (user_id = auth.uid());

-- Merchants see their tenant's orders
CREATE POLICY "orders: merchant read"
  ON public.orders FOR SELECT
  USING (is_merchant_of(tenant_id));

-- Merchants update status/payment on their orders
CREATE POLICY "orders: merchant update"
  ON public.orders FOR UPDATE
  USING (is_merchant_of(tenant_id));

-- Couriers see orders assigned to them
CREATE POLICY "orders: courier read"
  ON public.orders FOR SELECT
  USING (courier_id = auth.uid());

-- Couriers update assigned orders
CREATE POLICY "orders: courier update"
  ON public.orders FOR UPDATE
  USING (courier_id = auth.uid());

-- Admins see all
CREATE POLICY "orders: admin manage"
  ON public.orders FOR ALL
  USING (is_admin());

-- ─── order_items ──────────────────────────────────────────────────────────────

-- Inherit access from parent order
CREATE POLICY "order_items: read via order"
  ON public.order_items FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id
        AND (o.user_id = auth.uid()
          OR is_merchant_of(o.tenant_id)
          OR o.courier_id = auth.uid()
          OR is_admin())
    )
  );

CREATE POLICY "order_items: insert via order"
  ON public.order_items FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id AND o.user_id = auth.uid()
    )
  );

CREATE POLICY "order_items: admin manage"
  ON public.order_items FOR ALL
  USING (is_admin());

-- ─── order_state_logs (read-only for most) ────────────────────────────────────

CREATE POLICY "state_logs: read"
  ON public.order_state_logs FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id
        AND (o.user_id = auth.uid()
          OR is_merchant_of(o.tenant_id)
          OR o.courier_id = auth.uid()
          OR is_admin())
    )
  );

CREATE POLICY "state_logs: service insert"
  ON public.order_state_logs FOR INSERT
  WITH CHECK (actor_id = auth.uid() OR is_admin());

-- ─── order_payment_events (read-only for most) ────────────────────────────────

CREATE POLICY "payment_events: read"
  ON public.order_payment_events FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id
        AND (o.user_id = auth.uid()
          OR is_merchant_of(o.tenant_id)
          OR is_admin())
    )
  );

CREATE POLICY "payment_events: service insert"
  ON public.order_payment_events FOR INSERT
  WITH CHECK (actor_id = auth.uid() OR is_admin());

-- ─── delivery_verifications ───────────────────────────────────────────────────

-- Couriers can read and update OTP verification for their order
CREATE POLICY "delivery_verif: courier"
  ON public.delivery_verifications FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id AND o.courier_id = auth.uid()
    )
  );

CREATE POLICY "delivery_verif: customer read"
  ON public.delivery_verifications FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id AND o.user_id = auth.uid()
    )
  );

CREATE POLICY "delivery_verif: admin manage"
  ON public.delivery_verifications FOR ALL
  USING (is_admin());

-- ─── order_ratings ────────────────────────────────────────────────────────────

CREATE POLICY "ratings: customer insert"
  ON public.order_ratings FOR INSERT
  WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id AND o.user_id = auth.uid()
    )
  );

CREATE POLICY "ratings: public read"
  ON public.order_ratings FOR SELECT
  USING (true);

CREATE POLICY "ratings: admin manage"
  ON public.order_ratings FOR ALL
  USING (is_admin());

-- ─── order_disputes ───────────────────────────────────────────────────────────

CREATE POLICY "disputes: customer manage"
  ON public.order_disputes FOR ALL
  USING (user_id = auth.uid());

CREATE POLICY "disputes: merchant read"
  ON public.order_disputes FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id AND is_merchant_of(o.tenant_id)
    )
  );

CREATE POLICY "disputes: admin manage"
  ON public.order_disputes FOR ALL
  USING (is_admin());

-- ─── order_substitutions ──────────────────────────────────────────────────────

CREATE POLICY "substitutions: read"
  ON public.order_substitutions FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id
        AND (o.user_id = auth.uid()
          OR is_merchant_of(o.tenant_id)
          OR o.courier_id = auth.uid()
          OR is_admin())
    )
  );

CREATE POLICY "substitutions: merchant insert"
  ON public.order_substitutions FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id AND is_merchant_of(o.tenant_id)
    )
  );

CREATE POLICY "substitutions: customer update"
  ON public.order_substitutions FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id AND o.user_id = auth.uid()
    )
  );

-- ─── promo_codes ──────────────────────────────────────────────────────────────

-- Active promo codes are publicly readable (no code exposure — only validation via API)
CREATE POLICY "promo_codes: merchant read"
  ON public.promo_codes FOR SELECT
  USING (is_merchant_of(tenant_id) OR is_admin() OR tenant_id IS NULL);

CREATE POLICY "promo_codes: merchant manage"
  ON public.promo_codes FOR ALL
  USING (is_merchant_of(tenant_id) OR is_admin());

-- ─── audit_logs ───────────────────────────────────────────────────────────────

-- Only admins can read audit logs; service role inserts
CREATE POLICY "audit_logs: admin read"
  ON public.audit_logs FOR SELECT
  USING (is_admin());

CREATE POLICY "audit_logs: insert"
  ON public.audit_logs FOR INSERT
  WITH CHECK (user_id = auth.uid() OR is_admin());
