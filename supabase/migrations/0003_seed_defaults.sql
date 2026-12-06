-- ============================================================================
-- GLOBAL CREATIONS – Migration 0003: Roles, Permissions, Templates & Seed Data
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
