"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Check, ShoppingCart, Sparkles } from "lucide-react";
import type { Product } from "@/types/database";
import { Card } from "@/components/ui/card";
import { formatCurrency } from "@/lib/utils";
import { useCart } from "@/hooks/use-cart";

export function ProductCard({ product }: { product: Product }) {
  const { addItem } = useCart();
  const [added, setAdded] = useState(false);

  const primaryImage =
    product.product_images?.find((img) => img.is_primary)?.storage_path ||
    product.product_images?.[0]?.storage_path ||
    "/images/categories/acrylic-keychains.jpg";

  const inStock = !product.track_inventory || product.stock_quantity >= product.min_quantity;

  const handleQuickAdd = () => {
    addItem({
      productId: product.id,
      productName: product.name,
      productSlug: product.slug,
      sku: product.sku,
      productType: product.product_type,
      unitPrice: Number(product.base_price),
      requiresQuotation: product.requires_quotation,
      minQuantity: product.min_quantity,
      maxQuantity: product.max_quantity,
      quantity: product.min_quantity,
      imageUrl: primaryImage,
    });
    setAdded(true);
    setTimeout(() => setAdded(false), 1800);
  };

  return (
    <Card className="group flex h-full flex-col overflow-hidden rounded-xl border border-neutral-200 border-t-2 border-t-brand-red bg-white shadow-sm transition-all hover:-translate-y-0.5 hover:border-brand-red hover:shadow-md">
      <Link
        href={`/products/${product.slug}`}
        className="relative block aspect-[4/3] w-full overflow-hidden border-b border-neutral-100 bg-neutral-50 p-3"
      >
        <img
          src={primaryImage}
          alt={product.name}
          className="h-full w-full object-contain object-center transition-transform duration-300 group-hover:scale-105"
        />
        <span
          className={`absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
            product.product_type === "customized"
              ? "bg-brand-red text-white"
              : "bg-brand-black text-white"
          }`}
        >
          {product.product_type === "customized" && <Sparkles className="h-2.5 w-2.5 text-white" />}
          {product.product_type === "customized" ? "Custom" : "Ready"}
        </span>
        {!inStock && (
          <span className="absolute right-2.5 top-2.5 rounded bg-brand-red px-2 py-0.5 text-[10px] font-bold uppercase text-white">
            Out of Stock
          </span>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-4">
        <Link href={`/products/${product.slug}`}>
          <h3 className="line-clamp-1 text-sm font-bold text-black transition-colors group-hover:text-brand-red">
            {product.name}
          </h3>
        </Link>
        <p className="mt-0.5 line-clamp-1 text-xs text-neutral-500">
          {product.category?.name || product.short_description || "Custom Promotional Product"}
        </p>

        <div className="mt-3 flex items-center justify-between gap-2">
          <p className="text-base font-extrabold text-black">
            {formatCurrency(Number(product.base_price))}
          </p>
          <span className="rounded border border-red-200 bg-red-50 px-2 py-0.5 text-[10px] font-bold uppercase text-brand-red">
            MOQ {product.min_quantity} pcs
          </span>
        </div>

        <div className="mt-3.5 flex gap-2">
          <Link
            href={
              product.product_type === "customized"
                ? `/products/${product.slug}#customize`
                : `/products/${product.slug}`
            }
            className="inline-flex h-9 flex-1 items-center justify-center rounded-md bg-brand-red px-3 text-xs font-bold uppercase tracking-wide text-white shadow-sm transition hover:bg-[#0D0D0D]"
          >
            Order Now
          </Link>
          <button
            type="button"
            disabled={!inStock}
            onClick={handleQuickAdd}
            aria-label="Add to Cart"
            title="Add to Cart"
            className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border transition disabled:opacity-40 ${
              added
                ? "border-brand-black bg-brand-black text-white"
                : "border-neutral-900 bg-white text-black hover:bg-[#0D0D0D] hover:text-white"
            }`}
          >
            {added ? <Check className="h-4 w-4" /> : <ShoppingCart className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </Card>
  );
}
