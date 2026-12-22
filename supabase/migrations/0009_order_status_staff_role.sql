-- ============================================================================
-- GLOBAL CREATIONS – Migration 0009: Order Status Staff Role (Status-Only Login)
-- ============================================================================

INSERT INTO public.admin_roles (slug, name, description) VALUES
  (
    'order_status_staff',
    'Order Status Staff',
    'Restricted staff login: view order IDs and update only order states (Order Confirmed, Printed, Payment Pending, Dispatched, Delivered)'
  )
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.permissions (code, module, description) VALUES
  (
    'orders.status_only',
    'orders',
    'View minimal order list and update order state only (Order Confirmed, Printed, Payment Pending, Dispatched, Delivered)'
  )
ON CONFLICT (code) DO NOTHING;

WITH role_map(role_slug, perm_code) AS (
  VALUES
    ('order_status_staff', 'orders.read'),
    ('order_status_staff', 'orders.status_only')
)
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM role_map rm
JOIN public.admin_roles r ON r.slug = rm.role_slug
JOIN public.permissions p ON p.code = rm.perm_code
ON CONFLICT (role_id, permission_id) DO NOTHING;
