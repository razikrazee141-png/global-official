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
