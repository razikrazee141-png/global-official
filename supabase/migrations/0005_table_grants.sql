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
