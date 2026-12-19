
-- === 0001_initial_schema.sql ===
-- ============================================================================
-- GLOBAL CREATIONS â€“ Migration 0001: Core Schema, Sequences & Triggers
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. PROFILES & ADDRESSES
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  business_name TEXT,
  email TEXT UNIQUE,
  phone TEXT,
  phone_verified BOOLEAN NOT NULL DEFAULT FALSE,
  avatar_url TEXT,
  whatsapp_opt_in BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_profiles_phone ON public.profiles(phone);
CREATE INDEX IF NOT EXISTS idx_profiles_email ON public.profiles(email);

CREATE TABLE IF NOT EXISTS public.addresses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  label TEXT NOT NULL DEFAULT 'Primary',
  recipient_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  address_line TEXT NOT NULL,
  city TEXT NOT NULL,
  district TEXT NOT NULL,
  state TEXT NOT NULL,
  pin_code TEXT NOT NULL,
  country TEXT NOT NULL DEFAULT 'India',
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_addresses_user_id ON public.addresses(user_id);

-- ----------------------------------------------------------------------------
-- 2. MULTI-ADMIN RBAC TABLES
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admin_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  module TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.role_permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  role_id UUID NOT NULL REFERENCES public.admin_roles(id) ON DELETE CASCADE,
  permission_id UUID NOT NULL REFERENCES public.permissions(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(role_id, permission_id)
);

CREATE TABLE IF NOT EXISTS public.admin_memberships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  role_id UUID NOT NULL REFERENCES public.admin_roles(id) ON DELETE RESTRICT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_admin_memberships_user ON public.admin_memberships(user_id);
CREATE INDEX IF NOT EXISTS idx_admin_memberships_role ON public.admin_memberships(role_id);

-- ----------------------------------------------------------------------------
-- 3. PRODUCT CATALOG TABLES
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT,
  image_url TEXT,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
  sku TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  short_description TEXT,
  description TEXT,
  product_type TEXT NOT NULL CHECK (product_type IN ('ready_made', 'customized')),
  base_price NUMERIC(12,2) NOT NULL CHECK (base_price >= 0),
  requires_quotation BOOLEAN NOT NULL DEFAULT FALSE,
  min_quantity INTEGER NOT NULL DEFAULT 1 CHECK (min_quantity >= 1),
  max_quantity INTEGER NOT NULL DEFAULT 10000 CHECK (max_quantity >= min_quantity),
  stock_quantity INTEGER NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
  track_inventory BOOLEAN NOT NULL DEFAULT FALSE,
  customization_schema JSONB NOT NULL DEFAULT '{}'::jsonb,
  available_shapes JSONB NOT NULL DEFAULT '[]'::jsonb,
  available_colors JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  is_archived BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_products_category ON public.products(category_id);
CREATE INDEX IF NOT EXISTS idx_products_type ON public.products(product_type);
CREATE INDEX IF NOT EXISTS idx_products_active ON public.products(is_active, is_archived, is_featured);

CREATE TABLE IF NOT EXISTS public.product_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  storage_path TEXT NOT NULL,
  alt_text TEXT,
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_product_images_product ON public.product_images(product_id);

-- ----------------------------------------------------------------------------
-- 4. CARTS & CART ITEMS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.carts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  session_token TEXT UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.cart_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cart_id UUID NOT NULL REFERENCES public.carts(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  quantity INTEGER NOT NULL CHECK (quantity >= 1),
  customization_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cart_items_cart ON public.cart_items(cart_id);

-- ----------------------------------------------------------------------------
-- 5. ATOMIC ORDER NUMBER SEQUENCE & ORDERS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.order_sequences (
  order_year INTEGER PRIMARY KEY,
  last_value INTEGER NOT NULL DEFAULT 0
);

CREATE OR REPLACE FUNCTION public.generate_gc_order_number(p_year INTEGER DEFAULT EXTRACT(YEAR FROM NOW())::INTEGER)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_seq INTEGER;
BEGIN
  INSERT INTO public.order_sequences(order_year, last_value)
  VALUES (p_year, 1)
  ON CONFLICT (order_year)
  DO UPDATE SET last_value = public.order_sequences.last_value + 1
  RETURNING last_value INTO v_seq;

  RETURN 'GC-' || p_year::TEXT || '-' || LPAD(v_seq::TEXT, 5, '0');
END;
$$;

CREATE TABLE IF NOT EXISTS public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number TEXT NOT NULL UNIQUE,
  invoice_number TEXT UNIQUE,
  customer_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  order_source TEXT NOT NULL CHECK (order_source IN ('online', 'offline')),
  customer_name TEXT NOT NULL,
  customer_email TEXT,
  customer_phone TEXT NOT NULL,
  business_name TEXT,
  shipping_address JSONB NOT NULL DEFAULT '{}'::jsonb,
  order_status TEXT NOT NULL DEFAULT 'pending_confirmation' CHECK (
    order_status IN (
      'pending_confirmation',
      'confirmed',
      'design_pending',
      'design_approval',
      'production',
      'quality_check',
      'ready',
      'completed',
      'on_hold',
      'cancelled'
    )
  ),
  fulfillment_status TEXT NOT NULL DEFAULT 'pending' CHECK (
    fulfillment_status IN (
      'pending',
      'packed',
      'shipped',
      'out_for_delivery',
      'delivered',
      'returned'
    )
  ),
  payment_status TEXT NOT NULL DEFAULT 'pending' CHECK (
    payment_status IN (
      'pending',
      'processing',
      'paid',
      'failed',
      'partially_refunded',
      'refunded'
    )
  ),
  quotation_required BOOLEAN NOT NULL DEFAULT FALSE,
  quotation_status TEXT NOT NULL DEFAULT 'not_required' CHECK (
    quotation_status IN ('not_required', 'pending_review', 'approved', 'rejected')
  ),
  subtotal_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (subtotal_amount >= 0),
  discount_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
  delivery_charge NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (delivery_charge >= 0),
  tax_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (tax_amount >= 0),
  total_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (total_amount >= 0),
  advance_paid NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (advance_paid >= 0),
  balance_due NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (balance_due >= 0),
  estimated_completion_date DATE,
  customer_notes TEXT,
  internal_notes TEXT,
  razorpay_order_id TEXT UNIQUE,
  created_by_admin_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_orders_number ON public.orders(order_number);
CREATE INDEX IF NOT EXISTS idx_orders_customer ON public.orders(customer_id);
CREATE INDEX IF NOT EXISTS idx_orders_phone ON public.orders(customer_phone);
CREATE INDEX IF NOT EXISTS idx_orders_statuses ON public.orders(order_status, fulfillment_status, payment_status);
CREATE INDEX IF NOT EXISTS idx_orders_source_created ON public.orders(order_source, created_at DESC);

CREATE OR REPLACE FUNCTION public.assign_order_identifiers()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.order_number IS NULL OR BTRIM(NEW.order_number) = '' THEN
    NEW.order_number := public.generate_gc_order_number(EXTRACT(YEAR FROM COALESCE(NEW.created_at, NOW()))::INTEGER);
  END IF;
  IF NEW.invoice_number IS NULL OR BTRIM(NEW.invoice_number) = '' THEN
    NEW.invoice_number := 'INV-' || NEW.order_number;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.prevent_order_number_change()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF OLD.order_number IS DISTINCT FROM NEW.order_number THEN
    RAISE EXCEPTION 'order_number is immutable once generated (% -> %)', OLD.order_number, NEW.order_number;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_assign_order_identifiers ON public.orders;
CREATE TRIGGER trg_assign_order_identifiers
  BEFORE INSERT ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.assign_order_identifiers();

DROP TRIGGER IF EXISTS trg_immutable_order_number ON public.orders;
CREATE TRIGGER trg_immutable_order_number
  BEFORE UPDATE ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_order_number_change();

CREATE TABLE IF NOT EXISTS public.order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
  product_name TEXT NOT NULL,
  sku TEXT,
  product_type TEXT NOT NULL CHECK (product_type IN ('ready_made', 'customized')),
  quantity INTEGER NOT NULL CHECK (quantity >= 1),
  unit_price NUMERIC(12,2) NOT NULL CHECK (unit_price >= 0),
  line_total NUMERIC(12,2) NOT NULL CHECK (line_total >= 0),
  customization_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_order_items_order ON public.order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_order_items_product ON public.order_items(product_id);

CREATE TABLE IF NOT EXISTS public.order_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  status_category TEXT NOT NULL CHECK (status_category IN ('order', 'fulfillment', 'payment', 'quotation')),
  previous_status TEXT,
  new_status TEXT NOT NULL,
  note TEXT,
  is_customer_visible BOOLEAN NOT NULL DEFAULT TRUE,
  changed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_order_status_history_order ON public.order_status_history(order_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.order_files (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  order_item_id UUID REFERENCES public.order_items(id) ON DELETE SET NULL,
  uploaded_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  file_kind TEXT NOT NULL CHECK (file_kind IN ('logo', 'reference_image', 'design_proof', 'other')),
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  file_size_bytes BIGINT NOT NULL CHECK (file_size_bytes > 0),
  storage_bucket TEXT NOT NULL DEFAULT 'customer-designs',
  storage_path TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_order_files_order ON public.order_files(order_id);

CREATE TABLE IF NOT EXISTS public.order_media (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  uploaded_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  media_type TEXT NOT NULL CHECK (media_type IN ('image', 'video')),
  caption TEXT,
  storage_bucket TEXT NOT NULL DEFAULT 'order-media',
  storage_path TEXT NOT NULL,
  is_customer_visible BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_order_media_order ON public.order_media(order_id);

-- ----------------------------------------------------------------------------
-- 6. PAYMENTS, REFUNDS & WEBHOOK EVENTS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  payment_source TEXT NOT NULL CHECK (payment_source IN ('online_razorpay', 'offline_manual')),
  payment_method TEXT NOT NULL CHECK (payment_method IN ('razorpay', 'cash', 'upi', 'bank_transfer', 'other')),
  payment_stage TEXT NOT NULL DEFAULT 'full' CHECK (payment_stage IN ('advance', 'balance', 'full', 'additional')),
  amount NUMERIC(12,2) NOT NULL CHECK (amount > 0),
  currency TEXT NOT NULL DEFAULT 'INR',
  status TEXT NOT NULL CHECK (status IN ('pending', 'processing', 'captured', 'failed', 'refunded')),
  gateway_order_id TEXT,
  gateway_payment_id TEXT UNIQUE,
  gateway_signature TEXT,
  transaction_reference TEXT,
  recorded_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  notes TEXT,
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payments_order ON public.payments(order_id);
CREATE INDEX IF NOT EXISTS idx_payments_gateway_order ON public.payments(gateway_order_id);

CREATE TABLE IF NOT EXISTS public.refunds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  payment_id UUID NOT NULL REFERENCES public.payments(id) ON DELETE RESTRICT,
  amount NUMERIC(12,2) NOT NULL CHECK (amount > 0),
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'initiated' CHECK (status IN ('initiated', 'processed', 'failed')),
  gateway_refund_id TEXT UNIQUE,
  processed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_refunds_order ON public.refunds(order_id);

CREATE TABLE IF NOT EXISTS public.payment_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider TEXT NOT NULL DEFAULT 'razorpay',
  event_id TEXT NOT NULL UNIQUE,
  event_type TEXT NOT NULL,
  payload JSONB NOT NULL,
  processed BOOLEAN NOT NULL DEFAULT FALSE,
  processing_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 7. WHATSAPP AUTOMATION, TEMPLATES, DELIVERY, AUDIT LOGS & SETTINGS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.notification_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_key TEXT NOT NULL UNIQUE,
  template_name TEXT NOT NULL,
  language_code TEXT NOT NULL DEFAULT 'en',
  body_preview TEXT NOT NULL,
  variables_schema JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.whatsapp_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID REFERENCES public.orders(id) ON DELETE SET NULL,
  recipient_phone TEXT NOT NULL,
  event_key TEXT NOT NULL,
  template_name TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL CHECK (status IN ('queued', 'sent', 'delivered', 'read', 'failed', 'awaiting_credentials')),
  provider_message_id TEXT,
  error_message TEXT,
  retry_count INTEGER NOT NULL DEFAULT 0,
  triggered_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_whatsapp_logs_order ON public.whatsapp_logs(order_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.delivery_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL UNIQUE REFERENCES public.orders(id) ON DELETE CASCADE,
  carrier_name TEXT,
  tracking_number TEXT,
  tracking_url TEXT,
  dispatched_at TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ,
  delivery_notes TEXT,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.admin_activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  ip_address TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_admin_activity_created ON public.admin_activity_logs(created_at DESC);

CREATE TABLE IF NOT EXISTS public.store_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  business_name TEXT NOT NULL DEFAULT 'GLOBAL CREATIONS',
  tagline TEXT NOT NULL DEFAULT 'Customized Keychains & Promotional Products',
  logo_url TEXT,
  contact_phone TEXT NOT NULL DEFAULT '+91 90000 00000',
  whatsapp_number TEXT NOT NULL DEFAULT '+91 90000 00000',
  business_email TEXT NOT NULL DEFAULT 'orders@globalcreations.in',
  address TEXT NOT NULL DEFAULT 'Configure business address in Admin Settings',
  social_links JSONB NOT NULL DEFAULT '{}'::jsonb,
  default_delivery_charge NUMERIC(12,2) NOT NULL DEFAULT 99.00,
  free_delivery_threshold NUMERIC(12,2) NOT NULL DEFAULT 2500.00,
  tax_percentage NUMERIC(5,2) NOT NULL DEFAULT 18.00,
  default_min_order_qty INTEGER NOT NULL DEFAULT 10,
  max_upload_size_mb INTEGER NOT NULL DEFAULT 5,
  allowed_upload_types JSONB NOT NULL DEFAULT '["image/jpeg","image/png","application/pdf"]'::jsonb,
  order_processing_config JSONB NOT NULL DEFAULT '{"allow_offline_orders":true,"require_otp_for_tracking":true}'::jsonb,
  whatsapp_config JSONB NOT NULL DEFAULT '{"enabled":false,"auto_send_order_confirmation":true,"auto_send_status_updates":true}'::jsonb,
  payment_config JSONB NOT NULL DEFAULT '{"razorpay_enabled":true,"offline_methods":["cash","upi","bank_transfer"]}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 8. UPDATED_AT TIMESTAMP HELPER
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'profiles','addresses','admin_memberships','categories','products',
    'carts','cart_items','orders','refunds','notification_templates',
    'delivery_records','store_settings'
  ]
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_touch_%I ON public.%I;', t, t);
    EXECUTE format('CREATE TRIGGER trg_touch_%I BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();', t, t);
  END LOOP;
END;
$$;


-- === 0002_rls_and_storage.sql ===
-- ============================================================================
-- GLOBAL CREATIONS â€“ Migration 0002: Row Level Security & Storage Buckets
-- ============================================================================

-- Helper functions for RBAC authorization inside PostgreSQL RLS
CREATE OR REPLACE FUNCTION public.is_active_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_memberships am
    WHERE am.user_id = auth.uid()
      AND am.is_active = TRUE
  );
$$;

CREATE OR REPLACE FUNCTION public.has_permission(p_code TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_memberships am
    JOIN public.admin_roles ar ON ar.id = am.role_id
    LEFT JOIN public.role_permissions rp ON rp.role_id = ar.id
    LEFT JOIN public.permissions perm ON perm.id = rp.permission_id
    WHERE am.user_id = auth.uid()
      AND am.is_active = TRUE
      AND (ar.slug = 'super_admin' OR perm.code = p_code)
  );
$$;

-- Enable RLS across ALL exposed tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.carts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cart_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_sequences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_media ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.refunds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.whatsapp_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_settings ENABLE ROW LEVEL SECURITY;

-- PROFILES
CREATE POLICY "profiles_select_own_or_admin" ON public.profiles
  FOR SELECT USING (auth.uid() = id OR public.is_active_admin());
CREATE POLICY "profiles_insert_own" ON public.profiles
  FOR INSERT WITH CHECK (auth.uid() = id OR public.has_permission('orders.create_offline'));
CREATE POLICY "profiles_update_own_or_admin" ON public.profiles
  FOR UPDATE USING (auth.uid() = id OR public.has_permission('admins.manage'));

-- ADDRESSES
CREATE POLICY "addresses_own_crud" ON public.addresses
  FOR ALL USING (auth.uid() = user_id OR public.is_active_admin())
  WITH CHECK (auth.uid() = user_id OR public.has_permission('orders.create_offline'));

-- RBAC METADATA (admin read, super_admin write)
CREATE POLICY "admin_roles_admin_read" ON public.admin_roles
  FOR SELECT USING (public.is_active_admin());
CREATE POLICY "admin_roles_super_write" ON public.admin_roles
  FOR ALL USING (public.has_permission('admins.manage'))
  WITH CHECK (public.has_permission('admins.manage'));

CREATE POLICY "permissions_admin_read" ON public.permissions
  FOR SELECT USING (public.is_active_admin());
CREATE POLICY "role_permissions_admin_read" ON public.role_permissions
  FOR SELECT USING (public.is_active_admin());
CREATE POLICY "admin_memberships_read" ON public.admin_memberships
  FOR SELECT USING (auth.uid() = user_id OR public.has_permission('admins.manage'));
CREATE POLICY "admin_memberships_super_write" ON public.admin_memberships
  FOR ALL USING (public.has_permission('admins.manage'))
  WITH CHECK (public.has_permission('admins.manage'));

-- PUBLIC CATALOG (browsable without login; write restricted to product/super admin)
CREATE POLICY "categories_public_read" ON public.categories
  FOR SELECT USING (is_active = TRUE OR public.is_active_admin());
CREATE POLICY "categories_admin_write" ON public.categories
  FOR ALL USING (public.has_permission('products.manage'))
  WITH CHECK (public.has_permission('products.manage'));

CREATE POLICY "products_public_read" ON public.products
  FOR SELECT USING ((is_active = TRUE AND is_archived = FALSE) OR public.is_active_admin());
CREATE POLICY "products_admin_write" ON public.products
  FOR ALL USING (public.has_permission('products.manage'))
  WITH CHECK (public.has_permission('products.manage'));

CREATE POLICY "product_images_public_read" ON public.product_images
  FOR SELECT USING (TRUE);
CREATE POLICY "product_images_admin_write" ON public.product_images
  FOR ALL USING (public.has_permission('products.manage'))
  WITH CHECK (public.has_permission('products.manage'));

-- CARTS & CART ITEMS
CREATE POLICY "carts_own" ON public.carts
  FOR ALL USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
CREATE POLICY "cart_items_own" ON public.cart_items
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.carts c WHERE c.id = cart_items.cart_id AND c.user_id = auth.uid())
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.carts c WHERE c.id = cart_items.cart_id AND c.user_id = auth.uid())
  );

-- ORDERS & RELATED RECORDS
CREATE POLICY "orders_select_own_or_admin" ON public.orders
  FOR SELECT USING (customer_id = auth.uid() OR public.has_permission('orders.read'));
CREATE POLICY "orders_insert_customer_or_admin" ON public.orders
  FOR INSERT WITH CHECK (customer_id = auth.uid() OR public.has_permission('orders.create_offline'));
CREATE POLICY "orders_update_admin" ON public.orders
  FOR UPDATE USING (public.has_permission('orders.update') OR public.has_permission('production.update'));

CREATE POLICY "order_items_select_own_or_admin" ON public.order_items
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_items.order_id AND (o.customer_id = auth.uid() OR public.has_permission('orders.read')))
  );
CREATE POLICY "order_items_insert_own_or_admin" ON public.order_items
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_items.order_id AND (o.customer_id = auth.uid() OR public.has_permission('orders.create_offline')))
  );

CREATE POLICY "order_status_history_select" ON public.order_status_history
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_status_history.order_id
        AND ((o.customer_id = auth.uid() AND order_status_history.is_customer_visible = TRUE) OR public.has_permission('orders.read'))
    )
  );
CREATE POLICY "order_status_history_admin_insert" ON public.order_status_history
  FOR INSERT WITH CHECK (public.has_permission('orders.update') OR public.has_permission('production.update'));

CREATE POLICY "order_files_select" ON public.order_files
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_files.order_id AND (o.customer_id = auth.uid() OR public.has_permission('orders.read')))
  );
CREATE POLICY "order_files_insert" ON public.order_files
  FOR INSERT WITH CHECK (
    uploaded_by = auth.uid() OR public.has_permission('orders.create_offline') OR public.has_permission('orders.update')
  );

CREATE POLICY "order_media_select" ON public.order_media
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_media.order_id
        AND ((o.customer_id = auth.uid() AND order_media.is_customer_visible = TRUE) OR public.has_permission('orders.read'))
    )
  );
CREATE POLICY "order_media_admin_write" ON public.order_media
  FOR ALL USING (public.has_permission('production.media') OR public.has_permission('orders.update'))
  WITH CHECK (public.has_permission('production.media') OR public.has_permission('orders.update'));

-- PAYMENTS & REFUNDS
CREATE POLICY "payments_select_own_or_accounts" ON public.payments
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.orders o WHERE o.id = payments.order_id AND (o.customer_id = auth.uid() OR public.has_permission('payments.read') OR public.has_permission('orders.read')))
  );
CREATE POLICY "payments_admin_write" ON public.payments
  FOR ALL USING (public.has_permission('payments.manage'))
  WITH CHECK (public.has_permission('payments.manage'));

CREATE POLICY "refunds_select_own_or_accounts" ON public.refunds
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.orders o WHERE o.id = refunds.order_id AND (o.customer_id = auth.uid() OR public.has_permission('payments.read')))
  );
CREATE POLICY "refunds_admin_write" ON public.refunds
  FOR ALL USING (public.has_permission('payments.refund'))
  WITH CHECK (public.has_permission('payments.refund'));

-- Server-only payment webhook events (no direct client access; service role bypasses RLS)
CREATE POLICY "payment_events_admin_read" ON public.payment_events
  FOR SELECT USING (public.has_permission('payments.read'));

-- WHATSAPP, DELIVERY, AUDIT LOGS & STORE SETTINGS
CREATE POLICY "notification_templates_admin" ON public.notification_templates
  FOR ALL USING (public.has_permission('whatsapp.manage'))
  WITH CHECK (public.has_permission('whatsapp.manage'));

CREATE POLICY "whatsapp_logs_admin" ON public.whatsapp_logs
  FOR ALL USING (public.has_permission('whatsapp.send') OR public.has_permission('orders.read'))
  WITH CHECK (public.has_permission('whatsapp.send'));

CREATE POLICY "delivery_records_select" ON public.delivery_records
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.orders o WHERE o.id = delivery_records.order_id AND (o.customer_id = auth.uid() OR public.has_permission('orders.read')))
  );
CREATE POLICY "delivery_records_admin_write" ON public.delivery_records
  FOR ALL USING (public.has_permission('orders.update') OR public.has_permission('production.update'))
  WITH CHECK (public.has_permission('orders.update') OR public.has_permission('production.update'));

CREATE POLICY "admin_activity_logs_read" ON public.admin_activity_logs
  FOR SELECT USING (public.has_permission('reports.view') OR public.has_permission('admins.manage'));

CREATE POLICY "store_settings_public_read" ON public.store_settings
  FOR SELECT USING (TRUE);
CREATE POLICY "store_settings_super_write" ON public.store_settings
  FOR UPDATE USING (public.has_permission('settings.manage'));

-- ----------------------------------------------------------------------------
-- STORAGE BUCKETS
-- ----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('product-images', 'product-images', TRUE, 5242880, ARRAY['image/jpeg','image/png','image/webp']),
  ('customer-designs', 'customer-designs', FALSE, 10485760, ARRAY['image/jpeg','image/png','application/pdf']),
  ('order-media', 'order-media', FALSE, 26214400, ARRAY['image/jpeg','image/png','image/webp','video/mp4']),
  ('invoices', 'invoices', FALSE, 5242880, ARRAY['application/pdf']),
  ('profile-images', 'profile-images', FALSE, 3145728, ARRAY['image/jpeg','image/png','image/webp'])
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "product_images_bucket_public_read" ON storage.objects
  FOR SELECT USING (bucket_id = 'product-images');
CREATE POLICY "product_images_bucket_admin_write" ON storage.objects
  FOR ALL USING (bucket_id = 'product-images' AND public.has_permission('products.manage'))
  WITH CHECK (bucket_id = 'product-images' AND public.has_permission('products.manage'));

CREATE POLICY "customer_designs_bucket_access" ON storage.objects
  FOR ALL USING (
    bucket_id = 'customer-designs'
    AND (auth.uid()::TEXT = (storage.foldername(name))[1] OR public.is_active_admin())
  )
  WITH CHECK (
    bucket_id = 'customer-designs'
    AND (auth.uid()::TEXT = (storage.foldername(name))[1] OR public.is_active_admin())
  );

CREATE POLICY "order_media_bucket_admin_write" ON storage.objects
  FOR ALL USING (bucket_id = 'order-media' AND public.is_active_admin())
  WITH CHECK (bucket_id = 'order-media' AND (public.has_permission('production.media') OR public.has_permission('orders.update')));

CREATE POLICY "invoices_bucket_admin_access" ON storage.objects
  FOR ALL USING (bucket_id = 'invoices' AND public.is_active_admin())
  WITH CHECK (bucket_id = 'invoices' AND (public.has_permission('invoices.generate') OR public.has_permission('payments.manage')));

CREATE POLICY "profile_images_own_access" ON storage.objects
  FOR ALL USING (
    bucket_id = 'profile-images'
    AND (auth.uid()::TEXT = (storage.foldername(name))[1] OR public.is_active_admin())
  )
  WITH CHECK (
    bucket_id = 'profile-images'
    AND (auth.uid()::TEXT = (storage.foldername(name))[1] OR public.is_active_admin())
  );


-- === 0003_seed_defaults.sql ===
-- ============================================================================
-- GLOBAL CREATIONS â€“ Migration 0003: Roles, Permissions, Templates & Seed Data
-- ============================================================================

INSERT INTO public.store_settings (id, logo_url) VALUES (1, '/images/logo.png')
ON CONFLICT (id) DO UPDATE SET logo_url = COALESCE(public.store_settings.logo_url, EXCLUDED.logo_url);

-- 1. Admin Roles
INSERT INTO public.admin_roles (slug, name, description) VALUES
  ('super_admin', 'Super Admin', 'Full unrestricted platform access, admin management, and settings'),
  ('order_manager', 'Order Manager', 'Manage online/offline orders, customer details, and communication'),
  ('production_manager', 'Production Manager', 'Manage production pipeline, upload ready media, and completion dates'),
  ('accounts_manager', 'Accounts Manager', 'Manage payments, refunds, invoices, and financial reports'),
  ('product_manager', 'Product Manager', 'Manage catalog products, categories, pricing, and stock'),
  ('support_staff', 'Support Staff', 'View orders, tracking timelines, and assist customers')
ON CONFLICT (slug) DO NOTHING;

-- 2. Granular Permissions
INSERT INTO public.permissions (code, module, description) VALUES
  ('orders.read', 'orders', 'View customer and offline orders'),
  ('orders.create_offline', 'orders', 'Create offline orders from admin'),
  ('orders.update', 'orders', 'Update order metadata, pricing, quotations, and fulfillment'),
  ('production.update', 'production', 'Advance production workflow status and completion dates'),
  ('production.media', 'production', 'Upload completed product photos and videos'),
  ('products.manage', 'products', 'Create, edit, archive products and manage categories/stock'),
  ('payments.read', 'payments', 'View payments, transaction IDs, and refunds'),
  ('payments.manage', 'payments', 'Record offline payments and verify receipts'),
  ('payments.refund', 'payments', 'Issue and record payment refunds'),
  ('invoices.generate', 'invoices', 'Generate and download PDF invoices'),
  ('whatsapp.send', 'whatsapp', 'Send and retry WhatsApp notifications'),
  ('whatsapp.manage', 'whatsapp', 'Edit WhatsApp templates and integration settings'),
  ('reports.view', 'reports', 'View sales, order, and production reports'),
  ('reports.export', 'reports', 'Export CSV reports'),
  ('admins.manage', 'admins', 'Create admin memberships and assign roles'),
  ('settings.manage', 'settings', 'Update store settings and integrations')
ON CONFLICT (code) DO NOTHING;

-- 3. Role -> Permission Mappings
WITH role_map(role_slug, perm_code) AS (
  VALUES
    ('order_manager', 'orders.read'),
    ('order_manager', 'orders.create_offline'),
    ('order_manager', 'orders.update'),
    ('order_manager', 'whatsapp.send'),
    ('order_manager', 'invoices.generate'),

    ('production_manager', 'orders.read'),
    ('production_manager', 'production.update'),
    ('production_manager', 'production.media'),

    ('accounts_manager', 'orders.read'),
    ('accounts_manager', 'payments.read'),
    ('accounts_manager', 'payments.manage'),
    ('accounts_manager', 'payments.refund'),
    ('accounts_manager', 'invoices.generate'),
    ('accounts_manager', 'reports.view'),
    ('accounts_manager', 'reports.export'),

    ('product_manager', 'products.manage'),

    ('support_staff', 'orders.read'),
    ('support_staff', 'whatsapp.send')
)
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM role_map rm
JOIN public.admin_roles r ON r.slug = rm.role_slug
JOIN public.permissions p ON p.code = rm.perm_code
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- 4. WhatsApp Notification Templates (All 10 Lifecycle Events)
INSERT INTO public.notification_templates (event_key, template_name, body_preview, variables_schema) VALUES
  ('order_confirmed', 'gc_order_confirmed', 'Hello {{1}}, your Global Creations order {{2}} is confirmed. Track anytime at {{3}}.', '["customer_name","order_number","tracking_url"]'),
  ('design_received', 'gc_design_received', 'Hello {{1}}, we have received your artwork files for order {{2}}. Our design team will review shortly.', '["customer_name","order_number"]'),
  ('design_approval_required', 'gc_design_approval', 'Hello {{1}}, your design proof for order {{2}} is ready for approval. Please review at {{3}}.', '["customer_name","order_number","tracking_url"]'),
  ('advance_payment_received', 'gc_advance_received', 'Hello {{1}}, we received your advance payment of {{2}} for order {{3}}. Thank you!', '["customer_name","amount","order_number"]'),
  ('production_started', 'gc_production_started', 'Good news {{1}}! Production has started for order {{2}}. Estimated completion: {{3}}.', '["customer_name","order_number","eta_date"]'),
  ('product_ready', 'gc_product_ready', 'Hello {{1}}, your order {{2}} is ready! View finished product photos at {{3}}.', '["customer_name","order_number","tracking_url"]'),
  ('balance_payment_reminder', 'gc_balance_reminder', 'Hello {{1}}, order {{2}} is ready with a pending balance of {{3}}. Please settle to schedule dispatch.', '["customer_name","order_number","balance_due"]'),
  ('order_shipped', 'gc_order_shipped', 'Hello {{1}}, order {{2}} has been shipped via {{3}}. Tracking ref: {{4}}.', '["customer_name","order_number","carrier","tracking_no"]'),
  ('order_delivered', 'gc_order_delivered', 'Hello {{1}}, order {{2}} has been delivered. Thank you for choosing Global Creations!', '["customer_name","order_number"]'),
  ('refund_confirmation', 'gc_refund_confirmed', 'Hello {{1}}, a refund of {{2}} has been initiated for order {{3}}. Ref: {{4}}.', '["customer_name","amount","order_number","refund_ref"]')
ON CONFLICT (event_key) DO NOTHING;

-- 5. Initial Catalog Categories & Products
INSERT INTO public.categories (name, slug, description, display_order) VALUES
  ('Customized Acrylic Keychains', 'acrylic-keychains', 'Die-cut custom shaped acrylic keychains with high-definition UV print', 1),
  ('Lanyard Keychains', 'lanyard-keychains', 'Custom printed satin & woven lanyards with brushed metal keychain clasps', 2),
  ('Engraved Metal Keychains', 'metal-keychains', 'Laser-engraved stainless steel and brushed gold executive keychains', 3),
  ('3D Soft PVC Keychains', 'pvc-keychains', 'Custom molded flexible rubber PVC keychains in brand shapes', 4),
  ('Ready-Made Keychain Designs', 'ready-made-keychains', 'Pre-designed signature geometric & gift keychains ready to ship', 5)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.products (
  category_id, sku, name, slug, short_description, description, product_type,
  base_price, requires_quotation, min_quantity, max_quantity, stock_quantity,
  track_inventory, available_shapes, available_colors, is_featured
)
SELECT
  c.id, 'GC-ACR-CUST-01', 'Custom Die-Cut Acrylic Keychain', 'custom-die-cut-acrylic-keychain',
  'Precision laser-cut acrylic keychain tailored to your business logo silhouette.',
  'Full-color UV flatbed printing on 4mm premium cast acrylic. Supports single-sided or double-sided branding with custom business shapes and heavy-duty split rings.',
  'customized', 45.00, FALSE, 25, 10000, 5000, FALSE,
  '["Custom Logo Silhouette","Hexagon","Circle","Rounded Rectangle","Shield"]'::jsonb,
  '["Obsidian Black","Crystal Clear","Matte White","Brushed Gold Accent"]'::jsonb,
  TRUE
FROM public.categories c WHERE c.slug = 'acrylic-keychains'
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.products (
  category_id, sku, name, slug, short_description, description, product_type,
  base_price, requires_quotation, min_quantity, max_quantity, stock_quantity,
  track_inventory, available_shapes, available_colors, is_featured
)
SELECT
  c.id, 'GC-LAN-CUST-01', 'Corporate Sublimation Lanyard Keychain', 'corporate-sublimation-lanyard-keychain',
  'Woven & satin promotional lanyard fitted with brushed gold lobster clasp and keyring.',
  'High-density satin or ribbed polyester lanyards customized edge-to-edge with your organization branding, event name, and metal hardware.',
  'customized', 55.00, FALSE, 25, 10000, 5000, FALSE,
  '["20mm Standard Strap","25mm Executive Strap","Short Wristlet Keychain"]'::jsonb,
  '["Black & Gold","Crisp White","Charcoal","Custom Brand Pantone"]'::jsonb,
  TRUE
FROM public.categories c WHERE c.slug = 'lanyard-keychains'
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.products (
  category_id, sku, name, slug, short_description, description, product_type,
  base_price, requires_quotation, min_quantity, max_quantity, stock_quantity,
  track_inventory, available_shapes, available_colors, is_featured
)
SELECT
  c.id, 'GC-MET-CUST-01', 'Laser-Engraved Executive Metal Keychain', 'laser-engraved-executive-metal-keychain',
  'Brushed gold & matte black zinc-alloy keychain with permanent fiber-laser engraving.',
  'Ideal for automotive dealers, real estate agencies, and corporate gifting. Supports bespoke mold quoting for custom 3D cast shapes.',
  'customized', 120.00, TRUE, 20, 5000, 1000, FALSE,
  '["Hexagon Medallion","Rectangular Bar","Custom 3D Cast (Quote)"]'::jsonb,
  '["Brushed Gold","Matte Black","Gunmetal Steel"]'::jsonb,
  TRUE
FROM public.categories c WHERE c.slug = 'metal-keychains'
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.products (
  category_id, sku, name, slug, short_description, description, product_type,
  base_price, requires_quotation, min_quantity, max_quantity, stock_quantity,
  track_inventory, available_shapes, available_colors, is_featured
)
SELECT
  c.id, 'GC-RDY-HEX-01', 'Signature Gold Hex Keychain (Ready-Made)', 'signature-gold-hex-keychain',
  'Ready-to-ship brushed gold geometric hex keychain with split keyring.',
  'Precision-machined geometric brass-finish keychain ready for immediate dispatch without custom setup wait time.',
  'ready_made', 149.00, FALSE, 1, 500, 250, TRUE,
  '["Hexagon"]'::jsonb,
  '["Brushed Gold"]'::jsonb,
  TRUE
FROM public.categories c WHERE c.slug = 'ready-made-keychains'
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.products (
  category_id, sku, name, slug, short_description, description, product_type,
  base_price, requires_quotation, min_quantity, max_quantity, stock_quantity,
  track_inventory, available_shapes, available_colors, is_featured
)
SELECT
  c.id, 'GC-RDY-BLK-02', 'Matte Architectural Silhouette Keychain (Ready-Made)', 'matte-architectural-keychain',
  'Ready-to-ship matte black cast acrylic geometric keychain.',
  'Sleek minimalist matte black acrylic design with matching black coated split ring.',
  'ready_made', 99.00, FALSE, 1, 500, 300, TRUE,
  '["Architectural Tower"]'::jsonb,
  '["Matte Black"]'::jsonb,
  TRUE
FROM public.categories c WHERE c.slug = 'ready-made-keychains'
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.products (
  category_id, sku, name, slug, short_description, description, product_type,
  base_price, requires_quotation, min_quantity, max_quantity, stock_quantity,
  track_inventory, available_shapes, available_colors, is_featured
)
SELECT
  c.id, 'GC-PVC-CUST-01', '3D Molded Soft PVC Business Keychain', '3d-molded-pvc-keychain',
  'Weatherproof layered rubber PVC keychain molded into your custom mascot or emblem.',
  'Durable multi-color injected soft PVC ideal for retail promotions, schools, and outdoor brands.',
  'customized', 65.00, TRUE, 50, 10000, 5000, FALSE,
  '["Custom 2D/3D Mold"]'::jsonb,
  '["Multi-Color Custom"]'::jsonb,
  FALSE
FROM public.categories c WHERE c.slug = 'pvc-keychains'
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.product_images (product_id, storage_path, alt_text, is_primary, sort_order)
SELECT id, '/images/keychains-hero.jpg', name, TRUE, 0 FROM public.products WHERE slug IN ('custom-die-cut-acrylic-keychain','signature-gold-hex-keychain','matte-architectural-keychain','laser-engraved-executive-metal-keychain','3d-molded-pvc-keychain')
ON CONFLICT DO NOTHING;

INSERT INTO public.product_images (product_id, storage_path, alt_text, is_primary, sort_order)
SELECT id, '/images/lanyards-product.jpg', name, TRUE, 0 FROM public.products WHERE slug = 'corporate-sublimation-lanyard-keychain'
ON CONFLICT DO NOTHING;


-- === 0004_product_permissions.sql ===
-- ============================================================================
-- GLOBAL CREATIONS â€“ Migration 0004: Granular Product Permissions & Delete RLS
-- ============================================================================

INSERT INTO public.permissions (code, module, description) VALUES
  ('products.read', 'products', 'View admin product catalog and stock levels'),
  ('products.delete_permanent', 'products', 'Permanently delete products with no historical orders')
ON CONFLICT (code) DO NOTHING;

WITH role_map(role_slug, perm_code) AS (
  VALUES
    ('order_manager', 'products.read'),
    ('production_manager', 'products.read'),
    ('accounts_manager', 'products.read'),
    ('product_manager', 'products.read'),
    ('support_staff', 'products.read')
)
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM role_map rm
JOIN public.admin_roles r ON r.slug = rm.role_slug
JOIN public.permissions p ON p.code = rm.perm_code
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- Tighten hard DELETE RLS on products so only Super Admin (or explicit products.delete_permanent) can delete directly
DROP POLICY IF EXISTS "products_admin_write" ON public.products;

CREATE POLICY "products_admin_insert" ON public.products
  FOR INSERT WITH CHECK (public.has_permission('products.manage'));

CREATE POLICY "products_admin_update" ON public.products
  FOR UPDATE USING (public.has_permission('products.manage'))
  WITH CHECK (public.has_permission('products.manage'));

CREATE POLICY "products_admin_delete" ON public.products
  FOR DELETE USING (public.has_permission('products.delete_permanent'));


-- === 0005_table_grants.sql ===
-- ============================================================================
-- GLOBAL CREATIONS - Migration 0005: Schema & Role Table Privileges (GRANTs)
-- ============================================================================

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

-- Backend service_role grants
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL ROUTINES IN SCHEMA public TO service_role;

-- Public (anon) read-only access strictly to catalog & store settings
GRANT SELECT ON public.categories, public.products, public.product_images, public.store_settings TO anon;

-- Authenticated users & admins (row access strictly governed by RLS policies)
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_active_admin(), public.has_permission(TEXT) TO authenticated;


-- === 0006_enable_realtime.sql ===
-- ============================================================================
-- GLOBAL CREATIONS - Migration 0006: Enable Supabase Realtime Cross-Device Sync
-- ============================================================================

DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'orders',
    'order_items',
    'order_status_history',
    'order_media',
    'payments',
    'refunds',
    'products',
    'product_images',
    'categories',
    'store_settings',
    'whatsapp_logs'
  ]
  LOOP
    BEGIN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I;', t);
    EXCEPTION
      WHEN duplicate_object THEN
        -- Table already added to supabase_realtime publication
        NULL;
    END;
  END LOOP;
END;
$$;


-- === 0007_users_table_and_sync.sql ===
-- ============================================================================
-- GLOBAL CREATIONS - Migration 0007: Users Table, Auth Sync Triggers & RLS
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT UNIQUE,
  full_name TEXT NOT NULL DEFAULT 'User',
  business_name TEXT,
  phone TEXT,
  avatar_url TEXT,
  role TEXT NOT NULL DEFAULT 'customer',
  auth_provider TEXT NOT NULL DEFAULT 'email',
  email_verified BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  last_sign_in_at TIMESTAMPTZ,
  last_login_ip TEXT,
  login_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_email ON public.users(email);
CREATE INDEX IF NOT EXISTS idx_users_phone ON public.users(phone);
CREATE INDEX IF NOT EXISTS idx_users_last_sign_in ON public.users(last_sign_in_at DESC);

DROP TRIGGER IF EXISTS trg_touch_users ON public.users;
CREATE TRIGGER trg_touch_users
  BEFORE UPDATE ON public.users
  FOR EACH ROW
  EXECUTE FUNCTION public.touch_updated_at();

-- Enable RLS & Grants
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

CREATE POLICY "users_select_own_or_admin" ON public.users
  FOR SELECT USING (auth.uid() = id OR public.is_active_admin());

CREATE POLICY "users_update_own_or_admin" ON public.users
  FOR UPDATE USING (auth.uid() = id OR public.has_permission('admins.manage'))
  WITH CHECK (auth.uid() = id OR public.has_permission('admins.manage'));

CREATE POLICY "users_insert_own" ON public.users
  FOR INSERT WITH CHECK (auth.uid() = id OR public.is_active_admin());

GRANT ALL PRIVILEGES ON TABLE public.users TO service_role;
GRANT SELECT, INSERT, UPDATE ON TABLE public.users TO authenticated;

-- Sync trigger: automatically mirror auth.users sign-ups & sign-ins into public.users & public.profiles
CREATE OR REPLACE FUNCTION public.sync_auth_user_to_public()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_name TEXT;
  v_biz TEXT;
  v_phone TEXT;
  v_provider TEXT;
  v_role TEXT;
BEGIN
  v_name := COALESCE(
    NULLIF(BTRIM(NEW.raw_user_meta_data->>'full_name'), ''),
    SPLIT_PART(COALESCE(NEW.email, 'user'), '@', 1)
  );
  v_biz := NULLIF(BTRIM(NEW.raw_user_meta_data->>'business_name'), '');
  v_phone := COALESCE(NULLIF(BTRIM(NEW.phone), ''), NULLIF(BTRIM(NEW.raw_user_meta_data->>'phone'), ''));
  v_provider := COALESCE(NULLIF(BTRIM(NEW.raw_app_meta_data->>'provider'), ''), 'email');

  SELECT COALESCE(ar.slug, 'customer') INTO v_role
  FROM public.admin_memberships am
  JOIN public.admin_roles ar ON ar.id = am.role_id
  WHERE am.user_id = NEW.id AND am.is_active = TRUE
  LIMIT 1;
  v_role := COALESCE(v_role, 'customer');

  INSERT INTO public.profiles (id, full_name, business_name, email, phone)
  VALUES (NEW.id, v_name, v_biz, NEW.email, v_phone)
  ON CONFLICT (id) DO UPDATE SET
    email = COALESCE(EXCLUDED.email, public.profiles.email),
    full_name = COALESCE(NULLIF(EXCLUDED.full_name, ''), public.profiles.full_name),
    business_name = COALESCE(EXCLUDED.business_name, public.profiles.business_name),
    phone = COALESCE(EXCLUDED.phone, public.profiles.phone);

  INSERT INTO public.users (
    id, email, full_name, business_name, phone, role, auth_provider,
    email_verified, last_sign_in_at, login_count
  )
  VALUES (
    NEW.id,
    NEW.email,
    v_name,
    v_biz,
    v_phone,
    v_role,
    v_provider,
    (NEW.email_confirmed_at IS NOT NULL),
    NEW.last_sign_in_at,
    CASE WHEN NEW.last_sign_in_at IS NOT NULL THEN 1 ELSE 0 END
  )
  ON CONFLICT (id) DO UPDATE SET
    email = COALESCE(EXCLUDED.email, public.users.email),
    full_name = COALESCE(NULLIF(EXCLUDED.full_name, ''), public.users.full_name),
    business_name = COALESCE(EXCLUDED.business_name, public.users.business_name),
    phone = COALESCE(EXCLUDED.phone, public.users.phone),
    role = EXCLUDED.role,
    email_verified = EXCLUDED.email_verified,
    last_sign_in_at = COALESCE(EXCLUDED.last_sign_in_at, public.users.last_sign_in_at),
    login_count = CASE
      WHEN NEW.last_sign_in_at IS DISTINCT FROM OLD.last_sign_in_at AND NEW.last_sign_in_at IS NOT NULL
      THEN public.users.login_count + 1
      ELSE public.users.login_count
    END;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_auth_user_insert ON auth.users;
CREATE TRIGGER trg_sync_auth_user_insert
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_auth_user_to_public();

DROP TRIGGER IF EXISTS trg_sync_auth_user_login ON auth.users;
CREATE TRIGGER trg_sync_auth_user_login
  AFTER UPDATE OF last_sign_in_at, email_confirmed_at, email, phone, raw_user_meta_data ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_auth_user_to_public();

-- Backfill any existing auth.users into public.users & public.profiles
INSERT INTO public.profiles (id, full_name, business_name, email, phone)
SELECT
  au.id,
  COALESCE(NULLIF(BTRIM(au.raw_user_meta_data->>'full_name'), ''), SPLIT_PART(COALESCE(au.email, 'user'), '@', 1)),
  NULLIF(BTRIM(au.raw_user_meta_data->>'business_name'), ''),
  au.email,
  COALESCE(NULLIF(BTRIM(au.phone), ''), NULLIF(BTRIM(au.raw_user_meta_data->>'phone'), ''))
FROM auth.users au
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.users (
  id, email, full_name, business_name, phone, role, auth_provider,
  email_verified, last_sign_in_at, login_count
)
SELECT
  au.id,
  au.email,
  COALESCE(p.full_name, NULLIF(BTRIM(au.raw_user_meta_data->>'full_name'), ''), SPLIT_PART(COALESCE(au.email, 'user'), '@', 1)),
  COALESCE(p.business_name, NULLIF(BTRIM(au.raw_user_meta_data->>'business_name'), '')),
  COALESCE(p.phone, NULLIF(BTRIM(au.phone), ''), NULLIF(BTRIM(au.raw_user_meta_data->>'phone'), '')),
  COALESCE(ar.slug, 'customer'),
  COALESCE(NULLIF(BTRIM(au.raw_app_meta_data->>'provider'), ''), 'email'),
  (au.email_confirmed_at IS NOT NULL),
  au.last_sign_in_at,
  CASE WHEN au.last_sign_in_at IS NOT NULL THEN 1 ELSE 0 END
FROM auth.users au
LEFT JOIN public.profiles p ON p.id = au.id
LEFT JOIN public.admin_memberships am ON am.user_id = au.id AND am.is_active = TRUE
LEFT JOIN public.admin_roles ar ON ar.id = am.role_id
ON CONFLICT (id) DO UPDATE SET
  email = EXCLUDED.email,
  role = EXCLUDED.role,
  email_verified = EXCLUDED.email_verified,
  last_sign_in_at = COALESCE(EXCLUDED.last_sign_in_at, public.users.last_sign_in_at);

-- Add public.users to Supabase Realtime publication
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.users;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END;
$$;


-- === 0008_update_categories.sql ===
-- ============================================================================
-- GLOBAL CREATIONS - Migration 0008: Update Product Categories & Images
-- ============================================================================

DELETE FROM public.categories
WHERE slug IN ('metal-keychains', 'pvc-keychains', 'ready-made-keychains');

INSERT INTO public.categories (name, slug, description, image_url, display_order, is_active) VALUES
  (
    'Customized Acrylic Keychains',
    'acrylic-keychains',
    'Die-cut custom shaped acrylic keychains with high-definition UV print',
    '/images/categories/acrylic-keychains.jpg',
    1,
    TRUE
  ),
  (
    'Lanyard Keychains',
    'lanyard-keychains',
    'Custom printed satin & woven lanyards with brushed metal keychain clasps',
    '/images/categories/lanyard-keychains.jpg',
    2,
    TRUE
  ),
  (
    'Magnetic Badge',
    'magnetic-badge',
    'Custom printed magnetic name badges and corporate identity pins',
    '/images/categories/magnetic-badge.jpg',
    3,
    TRUE
  ),
  (
    'Mobile Stand',
    'mobile-stand',
    'Custom branded desktop acrylic and promotional mobile phone stands',
    '/images/categories/mobile-stand.jpg',
    4,
    TRUE
  ),
  (
    'Customised T-Shirts',
    'customised-t-shirts',
    'Custom logo printed corporate, event, and promotional t-shirts',
    '/images/categories/customised-t-shirts.jpg',
    5,
    TRUE
  )
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  image_url = EXCLUDED.image_url,
  display_order = EXCLUDED.display_order,
  is_active = TRUE;

