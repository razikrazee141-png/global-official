import React from "react";
import { notFound } from "next/navigation";
import { StorefrontShell } from "@/components/storefront/StorefrontShell";
import { ProductDetailClient } from "@/components/storefront/ProductDetailClient";
import { getPublicProductBySlug } from "@/services/catalog.service";

export const dynamic = "force-dynamic";

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { product } = await getPublicProductBySlug(slug);

  if (!product) {
    notFound();
  }

  return (
    <StorefrontShell>
      <ProductDetailClient product={product} />
    </StorefrontShell>
  );
}
