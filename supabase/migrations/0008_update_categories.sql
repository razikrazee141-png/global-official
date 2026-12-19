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
