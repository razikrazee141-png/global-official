import React from "react";
import { notFound } from "next/navigation";
import { StorefrontShell } from "@/components/storefront/StorefrontShell";
import { ProductDetailClient } from "@/components/storefront/ProductDetailClient";
import { getPublicProductBySlug, getStoreSettings } from "@/services/catalog.service";

export const dynamic = "force-dynamic";

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [{ product }, { settings }] = await Promise.all([
    getPublicProductBySlug(slug),
    getStoreSettings(),
  ]);

  if (!product) {
    notFound();
  }

  return (
    <StorefrontShell>
      <ProductDetailClient
        product={product}
        whatsappNumber={settings.whatsapp_number}
        businessName={settings.business_name}
      />
    </StorefrontShell>
  );
}
