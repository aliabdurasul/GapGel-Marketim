-- ═══════════════════════════════════════════════════════════════════════════
-- 003_functions_triggers.sql
-- DB functions + triggers for SestaKibris Phase 1
-- ═══════════════════════════════════════════════════════════════════════════

-- ─── set_updated_at ──────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.set_updated_at()
  RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- Attach to all tables with updated_at
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'profiles','tenants','courier_profiles','products','carts','orders'
  ]
  LOOP
    EXECUTE format(
      'DROP TRIGGER IF EXISTS set_updated_at ON public.%I;
       CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.%I
       FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();',
      tbl, tbl
    );
  END LOOP;
END;
$$;

-- ─── profiles_from_auth ──────────────────────────────────────────────────────
-- Auto-create profile row when a user signs up via Supabase Auth

CREATE OR REPLACE FUNCTION public.handle_new_user()
  RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, role)
  VALUES (
    NEW.id,
    NEW.email,
    NEW.raw_user_meta_data->>'full_name',
    COALESCE(NEW.raw_user_meta_data->>'role', 'CUSTOMER')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ─── generate_order_number ───────────────────────────────────────────────────
-- Format: SK-YYYY-NNNNNNN (zero-padded 7-digit sequence per year)

CREATE SEQUENCE IF NOT EXISTS public.order_seq;

CREATE OR REPLACE FUNCTION public.generate_order_number()
  RETURNS TEXT LANGUAGE plpgsql AS $$
DECLARE
  seq_val BIGINT;
  year_val TEXT;
BEGIN
  seq_val  := nextval('public.order_seq');
  year_val := to_char(now(), 'YYYY');
  RETURN 'SK-' || year_val || '-' || lpad(seq_val::TEXT, 7, '0');
END;
$$;

-- ─── Prevent updates to immutable audit tables ───────────────────────────────

CREATE OR REPLACE FUNCTION public.prevent_update()
  RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Updates on % are not allowed', TG_TABLE_NAME;
END;
$$;

DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'order_state_logs','order_payment_events','order_ratings','audit_logs'
  ]
  LOOP
    EXECUTE format(
      'DROP TRIGGER IF EXISTS no_update ON public.%I;
       CREATE TRIGGER no_update BEFORE UPDATE ON public.%I
       FOR EACH ROW EXECUTE FUNCTION public.prevent_update();',
      tbl, tbl
    );
  END LOOP;
END;
$$;

-- ─── OTP hashing for delivery_verifications ──────────────────────────────────

CREATE OR REPLACE FUNCTION public.hash_delivery_otp()
  RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.delivery_otp = crypt(NEW.delivery_otp, gen_salt('bf'));
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS hash_otp_before_insert ON public.delivery_verifications;
CREATE TRIGGER hash_otp_before_insert
  BEFORE INSERT ON public.delivery_verifications
  FOR EACH ROW EXECUTE FUNCTION public.hash_delivery_otp();

-- ─── Validate OTP helper (returns bool, safe from timing attacks) ─────────────

CREATE OR REPLACE FUNCTION public.verify_delivery_otp(
  p_order_id  UUID,
  p_otp       TEXT
) RETURNS BOOLEAN LANGUAGE sql SECURITY DEFINER AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.delivery_verifications
    WHERE order_id = p_order_id
      AND delivery_verified_at IS NULL
      AND delivery_otp = crypt(p_otp, delivery_otp)
  );
$$;

-- ─── Update merchant health score on new rating ──────────────────────────────

CREATE OR REPLACE FUNCTION public.update_tenant_health_score()
  RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  v_tenant_id UUID;
  v_avg       DECIMAL(4,2);
BEGIN
  SELECT o.tenant_id INTO v_tenant_id
  FROM public.orders o WHERE o.id = NEW.order_id;

  SELECT AVG(merchant_rating * 20.0) INTO v_avg
  FROM public.order_ratings r
  JOIN public.orders o ON o.id = r.order_id
  WHERE o.tenant_id = v_tenant_id;

  UPDATE public.tenants SET health_score = v_avg WHERE id = v_tenant_id;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS update_health_after_rating ON public.order_ratings;
CREATE TRIGGER update_health_after_rating
  AFTER INSERT ON public.order_ratings
  FOR EACH ROW EXECUTE FUNCTION public.update_tenant_health_score();

-- ─── Increment product total_sold on order completion ────────────────────────

CREATE OR REPLACE FUNCTION public.increment_products_sold()
  RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  -- Only fire when status transitions to COMPLETED
  IF NEW.status = 'COMPLETED' AND OLD.status != 'COMPLETED' THEN
    UPDATE public.products p
    SET total_sold = total_sold + oi.quantity
    FROM public.order_items oi
    WHERE oi.order_id = NEW.id AND oi.product_id = p.id;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS increment_sold_on_complete ON public.orders;
CREATE TRIGGER increment_sold_on_complete
  AFTER UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.increment_products_sold();
