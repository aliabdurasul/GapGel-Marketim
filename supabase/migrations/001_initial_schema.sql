-- ═══════════════════════════════════════════════════════════════════════════
-- 001_initial_schema.sql
-- SestaKibris Phase 1 — 16 tables, no fintech tables
-- Run: supabase db push
-- ═══════════════════════════════════════════════════════════════════════════

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ─── profiles ────────────────────────────────────────────────────────────────
-- Extends auth.users. Created automatically via trigger on auth.users insert.
CREATE TABLE IF NOT EXISTS public.profiles (
  id            UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email         TEXT UNIQUE NOT NULL,
  full_name     TEXT,
  phone         TEXT,
  role          TEXT NOT NULL DEFAULT 'CUSTOMER'
                  CHECK (role IN ('SUPER_ADMIN','ADMIN','MERCHANT_OWNER','MERCHANT_MANAGER','MERCHANT_STAFF','COURIER','CUSTOMER')),
  is_verified   BOOLEAN NOT NULL DEFAULT false,
  is_blocked    BOOLEAN NOT NULL DEFAULT false,
  avatar_url    TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ─── tenants ─────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.tenants (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug                TEXT UNIQUE NOT NULL,
  name                TEXT NOT NULL,
  description         TEXT,
  logo_url            TEXT,
  cover_url           TEXT,
  phone               TEXT,
  email               TEXT,
  address             TEXT,
  district            TEXT,
  delivery_mode       TEXT NOT NULL DEFAULT 'platform'
                        CHECK (delivery_mode IN ('platform','self','hybrid')),
  approval_status     TEXT NOT NULL DEFAULT 'pending'
                        CHECK (approval_status IN ('pending','approved','suspended')),
  min_order_amount    DECIMAL(10,2) NOT NULL DEFAULT 0,
  delivery_fee        DECIMAL(10,2) NOT NULL DEFAULT 0,
  avg_prep_minutes    INTEGER NOT NULL DEFAULT 20,
  health_score        DECIMAL(4,2) NOT NULL DEFAULT 100,
  payment_methods     TEXT[] NOT NULL DEFAULT '{cash_on_delivery}',
  payment_instructions TEXT,
  is_open             BOOLEAN NOT NULL DEFAULT true,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ─── tenant_members ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.tenant_members (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  user_id     UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role        TEXT NOT NULL CHECK (role IN ('OWNER','MANAGER','STAFF')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(tenant_id, user_id)
);

-- ─── courier_profiles ────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.courier_profiles (
  id              UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  vehicle_type    TEXT NOT NULL
                    CHECK (vehicle_type IN ('BICYCLE','SCOOTER','MOTORCYCLE','CAR','FOOT')),
  is_online       BOOLEAN NOT NULL DEFAULT false,
  approval_status TEXT NOT NULL DEFAULT 'pending'
                    CHECK (approval_status IN ('pending','approved','suspended')),
  courier_type    TEXT NOT NULL DEFAULT 'platform'
                    CHECK (courier_type IN ('platform','merchant')),
  tenant_id       UUID REFERENCES public.tenants(id),
  rating          DECIMAL(3,2) NOT NULL DEFAULT 5.00,
  total_deliveries INTEGER NOT NULL DEFAULT 0,
  deposit_paid    BOOLEAN NOT NULL DEFAULT false,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ─── categories ──────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.categories (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  slug        TEXT NOT NULL,
  sort_order  INTEGER NOT NULL DEFAULT 0,
  UNIQUE(tenant_id, slug)
);

-- ─── products ────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.products (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  category_id   UUID REFERENCES public.categories(id) ON DELETE SET NULL,
  name          TEXT NOT NULL,
  description   TEXT,
  price         DECIMAL(10,2) NOT NULL CHECK (price >= 0),
  image_url     TEXT,
  status        TEXT NOT NULL DEFAULT 'active'
                  CHECK (status IN ('active','out_of_stock','hidden')),
  barcode       TEXT,
  sort_order    INTEGER NOT NULL DEFAULT 0,
  total_sold    INTEGER NOT NULL DEFAULT 0,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_products_tenant_status ON public.products(tenant_id, status);

-- ─── carts ───────────────────────────────────────────────────────────────────
-- Server-side cart: one cart per user per tenant
CREATE TABLE IF NOT EXISTS public.carts (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  tenant_id   UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  items       JSONB NOT NULL DEFAULT '[]',
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(user_id, tenant_id)
);

-- ─── orders ──────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.orders (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number          TEXT UNIQUE NOT NULL,
  user_id               UUID NOT NULL REFERENCES public.profiles(id),
  tenant_id             UUID NOT NULL REFERENCES public.tenants(id),
  courier_id            UUID REFERENCES public.profiles(id),

  -- Dual status track
  status                TEXT NOT NULL DEFAULT 'CREATED'
                          CHECK (status IN ('CREATED','PAYMENT_PENDING','CONFIRMED','PREPARING','ASSIGNED','OUT_FOR_DELIVERY','DELIVERED','COMPLETED','CANCELLED')),
  payment_status        TEXT NOT NULL DEFAULT 'PENDING'
                          CHECK (payment_status IN ('PENDING','AWAITING_TRANSFER','CONFIRMED_BY_MERCHANT','WAIVED','DISPUTED','REFUNDED_EXTERNAL')),

  -- Payment tracking (no money handled by platform)
  payment_method        TEXT,
  external_payment_ref  TEXT,
  payment_note          TEXT,

  -- Financial metadata (calculated; platform_fee_amount not collected in Phase 1)
  subtotal              DECIMAL(10,2) NOT NULL CHECK (subtotal >= 0),
  delivery_fee          DECIMAL(10,2) NOT NULL DEFAULT 0,
  discount_amount       DECIMAL(10,2) NOT NULL DEFAULT 0,
  total                 DECIMAL(10,2) NOT NULL CHECK (total >= 0),
  platform_fee_amount   DECIMAL(10,2) NOT NULL DEFAULT 0,

  -- Delivery
  delivery_address      JSONB NOT NULL,
  promo_code            TEXT,

  -- Timestamps
  confirmed_at          TIMESTAMPTZ,
  preparing_at          TIMESTAMPTZ,
  assigned_at           TIMESTAMPTZ,
  out_for_delivery_at   TIMESTAMPTZ,
  delivered_at          TIMESTAMPTZ,
  cancelled_at          TIMESTAMPTZ,
  cancellation_reason   TEXT,

  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_orders_user_id         ON public.orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_tenant_status   ON public.orders(tenant_id, status);
CREATE INDEX IF NOT EXISTS idx_orders_courier_status  ON public.orders(courier_id, status);
CREATE INDEX IF NOT EXISTS idx_orders_status_created  ON public.orders(status, created_at DESC);

-- ─── order_items ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.order_items (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id           UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id         UUID REFERENCES public.products(id) ON DELETE SET NULL,
  product_name       TEXT NOT NULL,
  product_image_url  TEXT,
  unit_price         DECIMAL(10,2) NOT NULL,
  quantity           INTEGER NOT NULL CHECK (quantity > 0),
  delivered_qty      INTEGER CHECK (delivered_qty >= 0),
  line_total         DECIMAL(10,2) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON public.order_items(order_id);

-- ─── order_state_logs (IMMUTABLE) ────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.order_state_logs (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id    UUID NOT NULL REFERENCES public.orders(id),
  from_state  TEXT NOT NULL,
  to_state    TEXT NOT NULL,
  actor_id    UUID NOT NULL REFERENCES public.profiles(id),
  actor_role  TEXT NOT NULL,
  note        TEXT,
  metadata    JSONB,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_state_logs_order_id ON public.order_state_logs(order_id);

-- ─── order_payment_events (IMMUTABLE) ────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.order_payment_events (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id         UUID NOT NULL REFERENCES public.orders(id),
  actor_id         UUID NOT NULL REFERENCES public.profiles(id),
  actor_role       TEXT NOT NULL,
  event_type       TEXT NOT NULL
                     CHECK (event_type IN ('PAYMENT_LINK_SENT','PAYMENT_CONFIRMED','PAYMENT_DISPUTED','REFUND_NOTED','PAYMENT_WAIVED')),
  previous_status  TEXT,
  new_status       TEXT NOT NULL,
  note             TEXT,
  metadata         JSONB,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_payment_events_order_id ON public.order_payment_events(order_id);

-- ─── delivery_verifications ──────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.delivery_verifications (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id              UUID UNIQUE NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  delivery_otp          TEXT NOT NULL, -- stored as bcrypt hash
  delivery_verified_at  TIMESTAMPTZ,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ─── order_ratings (IMMUTABLE) ───────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.order_ratings (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id         UUID UNIQUE NOT NULL REFERENCES public.orders(id),
  user_id          UUID NOT NULL REFERENCES public.profiles(id),
  merchant_rating  SMALLINT NOT NULL CHECK (merchant_rating BETWEEN 1 AND 5),
  courier_rating   SMALLINT CHECK (courier_rating BETWEEN 1 AND 5),
  comment          TEXT,
  tags             TEXT[] NOT NULL DEFAULT '{}',
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ─── order_disputes ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.order_disputes (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id    UUID NOT NULL REFERENCES public.orders(id),
  user_id     UUID NOT NULL REFERENCES public.profiles(id),
  reason      TEXT NOT NULL
                CHECK (reason IN ('NOT_DELIVERED','WRONG_ITEMS','QUALITY_ISSUE','PAYMENT_ISSUE','OTHER')),
  status      TEXT NOT NULL DEFAULT 'OPEN'
                CHECK (status IN ('OPEN','UNDER_REVIEW','RESOLVED','CLOSED')),
  description TEXT,
  admin_note  TEXT,
  resolved_at TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ─── order_substitutions ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.order_substitutions (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id             UUID NOT NULL REFERENCES public.orders(id),
  original_product_id  UUID REFERENCES public.products(id) ON DELETE SET NULL,
  suggested_product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
  original_name        TEXT NOT NULL,
  suggested_name       TEXT NOT NULL,
  price_diff           DECIMAL(10,2) NOT NULL DEFAULT 0,
  status               TEXT NOT NULL DEFAULT 'PENDING'
                         CHECK (status IN ('PENDING','ACCEPTED','REJECTED')),
  merchant_note        TEXT,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  responded_at         TIMESTAMPTZ
);

-- ─── promo_codes ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.promo_codes (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code            TEXT UNIQUE NOT NULL,
  tenant_id       UUID REFERENCES public.tenants(id) ON DELETE CASCADE,
  discount_type   TEXT NOT NULL CHECK (discount_type IN ('percentage','fixed')),
  discount_value  DECIMAL(10,2) NOT NULL CHECK (discount_value > 0),
  min_order       DECIMAL(10,2) NOT NULL DEFAULT 0,
  max_uses        INTEGER,
  used_count      INTEGER NOT NULL DEFAULT 0,
  expires_at      TIMESTAMPTZ,
  is_active       BOOLEAN NOT NULL DEFAULT true,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ─── audit_logs (APPEND ONLY) ────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  tenant_id    UUID REFERENCES public.tenants(id) ON DELETE SET NULL,
  action       TEXT NOT NULL,
  entity_type  TEXT,
  entity_id    UUID,
  metadata     JSONB,
  ip_address   INET,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_user_id    ON public.audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_tenant_id  ON public.audit_logs(tenant_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON public.audit_logs(created_at DESC);
