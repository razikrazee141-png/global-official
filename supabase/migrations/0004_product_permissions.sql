-- ============================================================================
-- GLOBAL CREATIONS – Migration 0004: Granular Product Permissions & Delete RLS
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
