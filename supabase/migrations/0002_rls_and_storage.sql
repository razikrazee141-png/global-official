-- ============================================================================
-- GLOBAL CREATIONS – Migration 0002: Row Level Security & Storage Buckets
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
