import { createServerSupabaseClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import {
  DEFAULT_STORE_SETTINGS,
  STARTER_CATEGORIES,
  STARTER_PRODUCTS,
} from "@/lib/catalog/fallback-catalog";
import type { Category, Product, ProductType, StoreSettings } from "@/types/database";

export interface CatalogQueryOptions {
  search?: string;
  categorySlug?: string;
  productType?: ProductType | "all";
  featuredOnly?: boolean;
  sort?: "featured" | "price_asc" | "price_desc" | "newest";
  page?: number;
  pageSize?: number;
}

export interface CatalogResult {
  products: Product[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  isLiveDatabase: boolean;
}

export async function getStoreSettings(): Promise<{ settings: StoreSettings; isLiveDatabase: boolean }> {
  if (!isSupabaseConfigured()) {
    return { settings: DEFAULT_STORE_SETTINGS, isLiveDatabase: false };
  }
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { settings: DEFAULT_STORE_SETTINGS, isLiveDatabase: false };
  }

  const { data, error } = await supabase
    .from("store_settings")
    .select("*")
    .eq("id", 1)
    .maybeSingle();

  if (error || !data) {
    return { settings: DEFAULT_STORE_SETTINGS, isLiveDatabase: false };
  }

  return { settings: data as StoreSettings, isLiveDatabase: true };
}

export async function getPublicCategories(): Promise<{ categories: Category[]; isLiveDatabase: boolean }> {
  if (!isSupabaseConfigured()) {
    return { categories: STARTER_CATEGORIES, isLiveDatabase: false };
  }
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { categories: STARTER_CATEGORIES, isLiveDatabase: false };
  }

  const { data, error } = await supabase
    .from("categories")
    .select("*")
    .eq("is_active", true)
    .order("display_order", { ascending: true });

  if (error || !data || data.length === 0) {
    return { categories: STARTER_CATEGORIES, isLiveDatabase: false };
  }

  return { categories: data as Category[], isLiveDatabase: true };
}

export async function getPublicProducts(options: CatalogQueryOptions = {}): Promise<CatalogResult> {
  const {
    search = "",
    categorySlug = "",
    productType = "all",
    featuredOnly = false,
    sort = "featured",
    page = 1,
    pageSize = 9,
  } = options;

  let allProducts: Product[] = [];
  let isLiveDatabase = false;

  if (isSupabaseConfigured()) {
    const supabase = await createServerSupabaseClient();
    if (supabase) {
      const { data, error } = await supabase
        .from("products")
        .select(
          `
          *,
          category:categories(*),
          product_images(*)
        `
        )
        .eq("is_active", true)
        .eq("is_archived", false);

      if (!error && data && data.length > 0) {
        allProducts = data as Product[];
        isLiveDatabase = true;
      }
    }
  }

  if (!isLiveDatabase) {
    allProducts = STARTER_PRODUCTS;
  }

  let filtered = allProducts.filter((p) => {
    if (featuredOnly && !p.is_featured) return false;
    if (productType !== "all" && p.product_type !== productType) return false;
    if (categorySlug && p.category?.slug !== categorySlug) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const haystack = `${p.name} ${p.sku} ${p.short_description ?? ""} ${p.category?.name ?? ""}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });

  if (sort === "price_asc") {
    filtered = [...filtered].sort((a, b) => a.base_price - b.base_price);
  } else if (sort === "price_desc") {
    filtered = [...filtered].sort((a, b) => b.base_price - a.base_price);
  } else if (sort === "featured") {
    filtered = [...filtered].sort((a, b) => Number(b.is_featured) - Number(a.is_featured));
  }

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.max(1, Math.min(page, totalPages));
  const start = (safePage - 1) * pageSize;

  return {
    products: filtered.slice(start, start + pageSize),
    total,
    page: safePage,
    pageSize,
    totalPages,
    isLiveDatabase,
  };
}

export async function getPublicProductBySlug(
  slug: string
): Promise<{ product: Product | null; isLiveDatabase: boolean }> {
  if (isSupabaseConfigured()) {
    const supabase = await createServerSupabaseClient();
    if (supabase) {
      const { data, error } = await supabase
        .from("products")
        .select("*, category:categories(*), product_images(*)")
        .eq("slug", slug)
        .eq("is_active", true)
        .eq("is_archived", false)
        .maybeSingle();

      if (!error && data) {
        return { product: data as Product, isLiveDatabase: true };
      }
    }
  }

  const starter = STARTER_PRODUCTS.find((p) => p.slug === slug) ?? null;
  return { product: starter, isLiveDatabase: false };
}
