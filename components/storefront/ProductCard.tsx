"use client";

import React from "react";
import Link from "next/link";
import { Eye, ShoppingCart, Sparkles } from "lucide-react";
import type { Product } from "@/types/database";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatCurrency } from "@/lib/utils";
import { useCart } from "@/hooks/use-cart";

export function ProductCard({ product }: { product: Product }) {
  const { addItem } = useCart();
  const primaryImage =
    product.product_images?.find((img) => img.is_primary)?.storage_path ||
    product.product_images?.[0]?.storage_path ||
    "/images/keychains-hero.jpg";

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
  };

  return (
    <Card className="group flex flex-col overflow-hidden border-neutral-200 transition-all hover:border-brand-gold hover:shadow-md">
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-brand-light-grey">
        <img
          src={primaryImage}
          alt={product.name}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          <Badge variant={product.product_type === "customized" ? "dark" : "default"}>
            {product.product_type === "customized" ? (
              <span className="inline-flex items-center gap-1">
                <Sparkles className="h-3 w-3" /> Customized
              </span>
            ) : (
              "Ready-Made"
            )}
          </Badge>
          {!inStock && <Badge variant="danger">Out of Stock</Badge>}
        </div>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-brand-gold-hover">
          {product.category?.name || "Promotional Keychains"}
        </p>
        <h3 className="mt-1 line-clamp-1 text-base font-bold text-brand-black">
          {product.name}
        </h3>
        <p className="mt-1.5 line-clamp-2 flex-1 text-sm text-neutral-600">
          {product.short_description}
        </p>

        <div className="mt-4 flex items-baseline justify-between border-t border-neutral-100 pt-3">
          <div>
            <span className="text-xs text-neutral-500">
              {product.product_type === "customized" ? "Starting at" : "Unit Price"}
            </span>
            <p className="text-lg font-bold text-brand-black">
              {formatCurrency(Number(product.base_price))}
            </p>
          </div>
          <span className="text-xs font-medium text-neutral-500">
            MOQ: {product.min_quantity} pcs
          </span>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href={`/products/${product.slug}`}>
              <Eye className="h-3.5 w-3.5" />
              View Details
            </Link>
          </Button>
          {product.product_type === "customized" ? (
            <Button asChild variant="default" size="sm">
              <Link href={`/products/${product.slug}#customize`}>
                <Sparkles className="h-3.5 w-3.5" />
                Customize
              </Link>
            </Button>
          ) : (
            <Button
              type="button"
              variant="dark"
              size="sm"
              disabled={!inStock}
              onClick={handleQuickAdd}
            >
              <ShoppingCart className="h-3.5 w-3.5 text-brand-gold" />
              Add to Cart
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}
