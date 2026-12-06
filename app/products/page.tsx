import React from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { StorefrontShell } from "@/components/storefront/StorefrontShell";
import { ProductCard } from "@/components/storefront/ProductCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getPublicCategories, getPublicProducts } from "@/services/catalog.service";
import type { ProductType } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    category?: string;
    type?: string;
    sort?: string;
    page?: string;
  }>;
}) {
  const params = await searchParams;
  const search = params.q || "";
  const categorySlug = params.category || "";
  const productType =
    params.type === "ready_made" || params.type === "customized"
      ? (params.type as ProductType)
      : "all";
  const sort =
    params.sort === "price_asc" || params.sort === "price_desc" || params.sort === "newest"
      ? params.sort
      : "featured";
  const page = Math.max(1, Number(params.page || "1"));

  const [{ categories }, catalog] = await Promise.all([
    getPublicCategories(),
    getPublicProducts({ search, categorySlug, productType, sort, page, pageSize: 9 }),
  ]);

  const buildUrl = (overrides: Record<string, string | number | undefined>) => {
    const sp = new URLSearchParams();
    const merged = {
      q: search,
      category: categorySlug,
      type: productType === "all" ? "" : productType,
      sort,
      page,
      ...overrides,
    };
    Object.entries(merged).forEach(([k, v]) => {
      if (v !== undefined && v !== "") sp.set(k, String(v));
    });
    return `/products?${sp.toString()}`;
  };

  return (
    <StorefrontShell>
      <section className="bg-brand-black py-12 text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-bold uppercase tracking-widest text-brand-gold">
            Global Creations Catalogue
          </p>
          <h1 className="mt-2 text-3xl font-bold sm:text-4xl">
            Keychains &amp; Promotional Products
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-neutral-300">
            Browse ready-to-ship keychains or configure custom shape-based orders with your brand logo.
          </p>
        </div>
      </section>

      <section className="py-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          {/* Filters & Search Bar */}
          <form
            action="/products"
            method="get"
            className="grid gap-3 rounded-xl border border-neutral-200 bg-brand-light-grey p-4 md:grid-cols-12"
          >
            <div className="relative md:col-span-4">
              <Search className="absolute left-3 top-3 h-4 w-4 text-neutral-400" />
              <Input
                name="q"
                defaultValue={search}
                placeholder="Search keychains, lanyards, SKU..."
                className="pl-9"
              />
            </div>

            <div className="md:col-span-3">
              <select
                name="category"
                defaultValue={categorySlug}
                className="h-10 w-full rounded-md border border-neutral-300 bg-white px-3 text-sm"
              >
                <option value="">All Categories</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.slug}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <select
                name="type"
                defaultValue={productType}
                className="h-10 w-full rounded-md border border-neutral-300 bg-white px-3 text-sm"
              >
                <option value="all">All Types</option>
                <option value="customized">Customized</option>
                <option value="ready_made">Ready-Made</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <select
                name="sort"
                defaultValue={sort}
                className="h-10 w-full rounded-md border border-neutral-300 bg-white px-3 text-sm"
              >
                <option value="featured">Featured</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
              </select>
            </div>

            <div className="md:col-span-1">
              <Button type="submit" variant="dark" className="w-full">
                Filter
              </Button>
            </div>
          </form>

          {/* Result Count */}
          <div className="mt-6 flex items-center justify-between text-sm text-neutral-600">
            <p>
              Showing <span className="font-semibold text-brand-black">{catalog.products.length}</span> of{" "}
              <span className="font-semibold text-brand-black">{catalog.total}</span> products
            </p>
            {(search || categorySlug || productType !== "all") && (
              <Link href="/products" className="font-semibold text-brand-gold-hover hover:underline">
                Reset Filters
              </Link>
            )}
          </div>

          {/* Grid */}
          {catalog.products.length === 0 ? (
            <div className="mt-10 rounded-xl border border-dashed border-neutral-300 p-12 text-center">
              <p className="text-base font-semibold text-brand-black">No matching products found.</p>
              <p className="mt-1 text-sm text-neutral-500">
                Try clearing filters or contact us for bespoke promotional manufacturing.
              </p>
              <Button asChild className="mt-5" variant="default">
                <Link href="/products">View All Products</Link>
              </Button>
            </div>
          ) : (
            <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {catalog.products.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}

          {/* Pagination */}
          {catalog.totalPages > 1 && (
            <div className="mt-10 flex items-center justify-center gap-2">
              {Array.from({ length: catalog.totalPages }, (_, i) => i + 1).map((p) => (
                <Button
                  key={p}
                  asChild
                  size="sm"
                  variant={p === catalog.page ? "default" : "outline"}
                >
                  <Link href={buildUrl({ page: p })}>{p}</Link>
                </Button>
              ))}
            </div>
          )}
        </div>
      </section>
    </StorefrontShell>
  );
}
