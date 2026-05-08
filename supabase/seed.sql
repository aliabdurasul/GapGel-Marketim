-- ═══════════════════════════════════════════════════════════════════════════
-- seed.sql — Development seed data
-- 3 merchants · 10 products each · 1 customer · 2 couriers
-- Run after migrations: supabase db reset  OR  psql < supabase/seed.sql
-- ═══════════════════════════════════════════════════════════════════════════

-- ─── Auth users (Supabase local dev) ─────────────────────────────────────────
-- Passwords: password123 (bcrypt) — for local dev only

-- Customer
INSERT INTO auth.users (id, email, encrypted_password, email_confirmed_at, role, aud)
VALUES (
  'aaaaaaaa-0000-0000-0000-000000000001',
  'customer@test.com',
  crypt('password123', gen_salt('bf')),
  now(), 'authenticated', 'authenticated'
) ON CONFLICT DO NOTHING;

-- Merchant owner – Fresh Market
INSERT INTO auth.users (id, email, encrypted_password, email_confirmed_at, role, aud)
VALUES (
  'aaaaaaaa-0000-0000-0000-000000000002',
  'merchant.fresh@test.com',
  crypt('password123', gen_salt('bf')),
  now(), 'authenticated', 'authenticated'
) ON CONFLICT DO NOTHING;

-- Merchant owner – Aqua Express
INSERT INTO auth.users (id, email, encrypted_password, email_confirmed_at, role, aud)
VALUES (
  'aaaaaaaa-0000-0000-0000-000000000003',
  'merchant.aqua@test.com',
  crypt('password123', gen_salt('bf')),
  now(), 'authenticated', 'authenticated'
) ON CONFLICT DO NOTHING;

-- Merchant owner – GasGo
INSERT INTO auth.users (id, email, encrypted_password, email_confirmed_at, role, aud)
VALUES (
  'aaaaaaaa-0000-0000-0000-000000000004',
  'merchant.gas@test.com',
  crypt('password123', gen_salt('bf')),
  now(), 'authenticated', 'authenticated'
) ON CONFLICT DO NOTHING;

-- Couriers
INSERT INTO auth.users (id, email, encrypted_password, email_confirmed_at, role, aud)
VALUES
  ('aaaaaaaa-0000-0000-0000-000000000005', 'courier1@test.com', crypt('password123', gen_salt('bf')), now(), 'authenticated', 'authenticated'),
  ('aaaaaaaa-0000-0000-0000-000000000006', 'courier2@test.com', crypt('password123', gen_salt('bf')), now(), 'authenticated', 'authenticated')
ON CONFLICT DO NOTHING;

-- ─── Profiles ─────────────────────────────────────────────────────────────────

INSERT INTO public.profiles (id, email, full_name, role, is_verified) VALUES
  ('aaaaaaaa-0000-0000-0000-000000000001', 'customer@test.com',       'Ali Veli',        'CUSTOMER',        true),
  ('aaaaaaaa-0000-0000-0000-000000000002', 'merchant.fresh@test.com', 'Mehmet Çelik',    'MERCHANT_OWNER',  true),
  ('aaaaaaaa-0000-0000-0000-000000000003', 'merchant.aqua@test.com',  'Hasan Su',        'MERCHANT_OWNER',  true),
  ('aaaaaaaa-0000-0000-0000-000000000004', 'merchant.gas@test.com',   'Recep Yakıt',     'MERCHANT_OWNER',  true),
  ('aaaaaaaa-0000-0000-0000-000000000005', 'courier1@test.com',       'Kadir Yıldız',    'COURIER',         true),
  ('aaaaaaaa-0000-0000-0000-000000000006', 'courier2@test.com',       'Osman Demir',     'COURIER',         true)
ON CONFLICT DO NOTHING;

-- ─── Tenants ──────────────────────────────────────────────────────────────────

INSERT INTO public.tenants (id, slug, name, description, approval_status, is_open,
  min_order_amount, delivery_fee, avg_prep_minutes,
  payment_methods, payment_instructions)
VALUES
  (
    'bbbbbbbb-0000-0000-0000-000000000001',
    'fresh-market',
    'Fresh Market',
    'Kıbrıs''ın en taze sebze ve meyveleri kapınıza gelsin',
    'approved', true,
    50.00, 15.00, 25,
    '{cash_on_delivery,bank_transfer}',
    'Havale için: Garanti Bankası IBAN TR00 0000 0000 0000 0000 0000 00 | Açıklama: Sipariş numaranızı yazınız'
  ),
  (
    'bbbbbbbb-0000-0000-0000-000000000002',
    'aqua-express',
    'Aqua Express',
    'Su, içecek ve temizlik ürünleri – hızlı teslimat',
    'approved', true,
    30.00, 10.00, 15,
    '{cash_on_delivery,card_on_delivery}',
    'Kapıda nakit veya kart ile ödeme yapabilirsiniz'
  ),
  (
    'bbbbbbbb-0000-0000-0000-000000000003',
    'gasgo',
    'GasGo',
    'Tüp gaz ve yakıt – 7/24 acil teslimat',
    'approved', true,
    0.00, 20.00, 10,
    '{cash_on_delivery}',
    'Yalnızca nakit ödeme kabul edilmektedir'
  )
ON CONFLICT DO NOTHING;

-- ─── Tenant members ───────────────────────────────────────────────────────────

INSERT INTO public.tenant_members (tenant_id, user_id, role) VALUES
  ('bbbbbbbb-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000002', 'OWNER'),
  ('bbbbbbbb-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000003', 'OWNER'),
  ('bbbbbbbb-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000004', 'OWNER')
ON CONFLICT DO NOTHING;

-- ─── Courier profiles ─────────────────────────────────────────────────────────

INSERT INTO public.courier_profiles (id, vehicle_type, is_online, approval_status, rating, total_deliveries, deposit_paid)
VALUES
  ('aaaaaaaa-0000-0000-0000-000000000005', 'SCOOTER',    true,  'approved', 4.80, 127, true),
  ('aaaaaaaa-0000-0000-0000-000000000006', 'MOTORCYCLE', false, 'approved', 4.65,  89, true)
ON CONFLICT DO NOTHING;

-- ─── Categories ───────────────────────────────────────────────────────────────

-- Fresh Market
INSERT INTO public.categories (id, tenant_id, name, slug, sort_order) VALUES
  ('cccccccc-0001-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001', 'Sebzeler',   'sebzeler',   1),
  ('cccccccc-0001-0000-0000-000000000002', 'bbbbbbbb-0000-0000-0000-000000000001', 'Meyveler',   'meyveler',   2),
  ('cccccccc-0001-0000-0000-000000000003', 'bbbbbbbb-0000-0000-0000-000000000001', 'Süt Ürünleri', 'sut-urunleri', 3)
ON CONFLICT DO NOTHING;

-- Aqua Express
INSERT INTO public.categories (id, tenant_id, name, slug, sort_order) VALUES
  ('cccccccc-0002-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000002', 'Su',        'su',        1),
  ('cccccccc-0002-0000-0000-000000000002', 'bbbbbbbb-0000-0000-0000-000000000002', 'İçecekler', 'icecekler', 2)
ON CONFLICT DO NOTHING;

-- GasGo
INSERT INTO public.categories (id, tenant_id, name, slug, sort_order) VALUES
  ('cccccccc-0003-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000003', 'Tüp Gaz', 'tup-gaz', 1),
  ('cccccccc-0003-0000-0000-000000000002', 'bbbbbbbb-0000-0000-0000-000000000003', 'Yakıt',   'yakit',   2)
ON CONFLICT DO NOTHING;

-- ─── Products – Fresh Market ───────────────────────────────────────────────────

INSERT INTO public.products (id, tenant_id, category_id, name, price, status, sort_order) VALUES
  ('dddddddd-0001-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001', 'cccccccc-0001-0000-0000-000000000001', 'Domates (kg)',          25.00, 'active', 1),
  ('dddddddd-0001-0000-0000-000000000002', 'bbbbbbbb-0000-0000-0000-000000000001', 'cccccccc-0001-0000-0000-000000000001', 'Salatalık (kg)',         20.00, 'active', 2),
  ('dddddddd-0001-0000-0000-000000000003', 'bbbbbbbb-0000-0000-0000-000000000001', 'cccccccc-0001-0000-0000-000000000001', 'Biber (kg)',             22.00, 'active', 3),
  ('dddddddd-0001-0000-0000-000000000004', 'bbbbbbbb-0000-0000-0000-000000000001', 'cccccccc-0001-0000-0000-000000000001', 'Patlıcan (kg)',          18.00, 'active', 4),
  ('dddddddd-0001-0000-0000-000000000005', 'bbbbbbbb-0000-0000-0000-000000000001', 'cccccccc-0001-0000-0000-000000000002', 'Elma (kg)',              30.00, 'active', 5),
  ('dddddddd-0001-0000-0000-000000000006', 'bbbbbbbb-0000-0000-0000-000000000001', 'cccccccc-0001-0000-0000-000000000002', 'Muz (kg)',               35.00, 'active', 6),
  ('dddddddd-0001-0000-0000-000000000007', 'bbbbbbbb-0000-0000-0000-000000000001', 'cccccccc-0001-0000-0000-000000000002', 'Portakal (kg)',          28.00, 'active', 7),
  ('dddddddd-0001-0000-0000-000000000008', 'bbbbbbbb-0000-0000-0000-000000000001', 'cccccccc-0001-0000-0000-000000000003', 'Tam Yağlı Süt (1L)',     28.00, 'active', 8),
  ('dddddddd-0001-0000-0000-000000000009', 'bbbbbbbb-0000-0000-0000-000000000001', 'cccccccc-0001-0000-0000-000000000003', 'Yoğurt (500g)',          22.00, 'active', 9),
  ('dddddddd-0001-0000-0000-000000000010', 'bbbbbbbb-0000-0000-0000-000000000001', 'cccccccc-0001-0000-0000-000000000003', 'Kaşar Peynir (200g)',    55.00, 'active', 10)
ON CONFLICT DO NOTHING;

-- ─── Products – Aqua Express ──────────────────────────────────────────────────

INSERT INTO public.products (id, tenant_id, category_id, name, price, status, sort_order) VALUES
  ('dddddddd-0002-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000002', 'cccccccc-0002-0000-0000-000000000001', 'Damacana Su (19L)',      35.00, 'active', 1),
  ('dddddddd-0002-0000-0000-000000000002', 'bbbbbbbb-0000-0000-0000-000000000002', 'cccccccc-0002-0000-0000-000000000001', 'Pet Su (1.5L) x6',       30.00, 'active', 2),
  ('dddddddd-0002-0000-0000-000000000003', 'bbbbbbbb-0000-0000-0000-000000000002', 'cccccccc-0002-0000-0000-000000000001', 'Soda (200ml) x6',        25.00, 'active', 3),
  ('dddddddd-0002-0000-0000-000000000004', 'bbbbbbbb-0000-0000-0000-000000000002', 'cccccccc-0002-0000-0000-000000000002', 'Kola Kutu (330ml) x6',   45.00, 'active', 4),
  ('dddddddd-0002-0000-0000-000000000005', 'bbbbbbbb-0000-0000-0000-000000000002', 'cccccccc-0002-0000-0000-000000000002', 'Meyve Suyu (1L) Elma',   28.00, 'active', 5),
  ('dddddddd-0002-0000-0000-000000000006', 'bbbbbbbb-0000-0000-0000-000000000002', 'cccccccc-0002-0000-0000-000000000002', 'Ayran (500ml)',           15.00, 'active', 6),
  ('dddddddd-0002-0000-0000-000000000007', 'bbbbbbbb-0000-0000-0000-000000000002', 'cccccccc-0002-0000-0000-000000000002', 'Çay (400g)',              60.00, 'active', 7),
  ('dddddddd-0002-0000-0000-000000000008', 'bbbbbbbb-0000-0000-0000-000000000002', 'cccccccc-0002-0000-0000-000000000002', 'Nescafe (200g)',          85.00, 'active', 8),
  ('dddddddd-0002-0000-0000-000000000009', 'bbbbbbbb-0000-0000-0000-000000000002', 'cccccccc-0002-0000-0000-000000000002', 'Portakal Suyu (1L)',      30.00, 'active', 9),
  ('dddddddd-0002-0000-0000-000000000010', 'bbbbbbbb-0000-0000-0000-000000000002', 'cccccccc-0002-0000-0000-000000000002', 'Enerji İçeceği (250ml)', 22.00, 'active', 10)
ON CONFLICT DO NOTHING;

-- ─── Products – GasGo ─────────────────────────────────────────────────────────

INSERT INTO public.products (id, tenant_id, category_id, name, price, status, sort_order) VALUES
  ('dddddddd-0003-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000003', 'cccccccc-0003-0000-0000-000000000001', 'Tüp Gaz 12kg (Aygaz)',   380.00, 'active', 1),
  ('dddddddd-0003-0000-0000-000000000002', 'bbbbbbbb-0000-0000-0000-000000000003', 'cccccccc-0003-0000-0000-000000000001', 'Tüp Gaz 5kg (Aygaz)',    195.00, 'active', 2),
  ('dddddddd-0003-0000-0000-000000000003', 'bbbbbbbb-0000-0000-0000-000000000003', 'cccccccc-0003-0000-0000-000000000001', 'Tüp Gaz 12kg (İpragaz)', 370.00, 'active', 3),
  ('dddddddd-0003-0000-0000-000000000004', 'bbbbbbbb-0000-0000-0000-000000000003', 'cccccccc-0003-0000-0000-000000000001', 'Tüp Gaz 5kg (İpragaz)',  185.00, 'active', 4),
  ('dddddddd-0003-0000-0000-000000000005', 'bbbbbbbb-0000-0000-0000-000000000003', 'cccccccc-0003-0000-0000-000000000001', 'Tüp Gaz Hortumu',         45.00, 'active', 5),
  ('dddddddd-0003-0000-0000-000000000006', 'bbbbbbbb-0000-0000-0000-000000000003', 'cccccccc-0003-0000-0000-000000000002', 'Motorin (10L Bidon)',    350.00, 'active', 6),
  ('dddddddd-0003-0000-0000-000000000007', 'bbbbbbbb-0000-0000-0000-000000000003', 'cccccccc-0003-0000-0000-000000000002', 'Benzin 95 (10L Bidon)',  320.00, 'active', 7),
  ('dddddddd-0003-0000-0000-000000000008', 'bbbbbbbb-0000-0000-0000-000000000003', 'cccccccc-0003-0000-0000-000000000001', 'Tüp Gaz Regülatörü',      85.00, 'active', 8),
  ('dddddddd-0003-0000-0000-000000000009', 'bbbbbbbb-0000-0000-0000-000000000003', 'cccccccc-0003-0000-0000-000000000001', 'Tüp Gaz 2kg (Kamp)',     120.00, 'active', 9),
  ('dddddddd-0003-0000-0000-000000000010', 'bbbbbbbb-0000-0000-0000-000000000003', 'cccccccc-0003-0000-0000-000000000002', 'Madeni Yağ 4L',           180.00, 'active', 10)
ON CONFLICT DO NOTHING;
