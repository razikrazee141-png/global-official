"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, MessageCircle, Minus, Plus, ShoppingBag, Sparkles, Trash2 } from "lucide-react";
import { Navbar } from "@/components/storefront/Navbar";
import { Footer } from "@/components/storefront/Footer";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useCart } from "@/hooks/use-cart";
import { formatCurrency } from "@/lib/utils";
import { buildWhatsAppOrderMessage, buildWhatsAppRedirectUrl } from "@/lib/whatsapp/order-link";

export default function CartPage() {
  const router = useRouter();
  const { items, estimatedSubtotal, updateQuantity, removeItem, hydrated } = useCart();
  const [storeConfig, setStoreConfig] = useState<{ whatsapp_number?: string; business_name?: string }>({});
  const [whatsappUrl, setWhatsappUrl] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/store-settings")
      .then((r) => (r.ok ? r.json() : {}))
      .then((d: { whatsapp_number?: string; business_name?: string }) => setStoreConfig(d))
      .catch(() => {});
  }, []);

  const hasQuotationItem = items.some((i) => i.requiresQuotation);

  const handleConfirmViaWhatsApp = () => {
    const msg = buildWhatsAppOrderMessage({
      businessName: storeConfig.business_name,
      items: items.map((i) => ({
        productName: i.productName,
        sku: i.sku,
        productType: i.productType,
        quantity: i.quantity,
        unitPrice: i.unitPrice,
        customization: i.customization,
      })),
    });
    const url = buildWhatsAppRedirectUrl(storeConfig.whatsapp_number, msg);
    setWhatsappUrl(url);
    window.location.assign(url);
  };

  const handleProceedCheckout = () => {
    router.push("/checkout");
  };

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <Navbar />
      <main className="flex-1 bg-brand-light-grey py-10">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <h1 className="text-3xl font-bold text-brand-black">Shopping Cart</h1>
          <p className="mt-1 text-sm text-neutral-600">
            Final taxes, delivery charges, and pricing are verified server-side at checkout.
          </p>

          {!hydrated ? (
            <Card className="mt-6 p-10 text-center text-sm text-neutral-500">Loading cart...</Card>
          ) : items.length === 0 ? (
            <Card className="mt-6 p-12 text-center">
              <ShoppingBag className="mx-auto h-10 w-10 text-neutral-400" />
              <h2 className="mt-3 text-lg font-bold text-brand-black">Your cart is empty</h2>
              <p className="mt-1 text-sm text-neutral-500">
                Browse ready-made keychains or configure a customized batch for your business.
              </p>
              <Button asChild className="mt-6">
                <Link href="/products">Explore Products</Link>
              </Button>
            </Card>
          ) : (
            <div className="mt-6 grid gap-8 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-8">
                {items.map((item) => (
                  <Card key={item.id} className="p-5">
                    <div className="flex flex-col gap-4 sm:flex-row">
                      <img
                        src={item.imageUrl}
                        alt={item.productName}
                        className="h-24 w-28 rounded-lg object-cover"
                      />
                      <div className="flex-1">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <Link
                                href={`/products/${item.productSlug}`}
                                className="text-base font-bold text-brand-black hover:underline"
                              >
                                {item.productName}
                              </Link>
                              <Badge variant={item.productType === "customized" ? "dark" : "default"}>
                                {item.productType === "customized" ? "Customized" : "Ready-Made"}
                              </Badge>
                              {item.requiresQuotation && (
                                <Badge variant="warning">Quotation</Badge>
                              )}
                            </div>
                            <p className="text-xs text-neutral-500">SKU: {item.sku}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeItem(item.id)}
                            aria-label="Remove item"
                            className="text-neutral-400 hover:text-red-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>

                        {item.customization && (
                          <div className="mt-3 rounded-lg bg-brand-light-grey p-3 text-xs text-neutral-700">
                            <p className="font-semibold text-brand-black">
                              <Sparkles className="mr-1 inline h-3.5 w-3.5 text-brand-gold-hover" />
                              Custom Specs: {item.customization.businessName} • Shape:{" "}
                              {item.customization.shape || "Standard"}
                            </p>
                            {item.customization.selectedColors?.length ? (
                              <p className="mt-0.5">
                                Colors: {item.customization.selectedColors.join(", ")}
                              </p>
                            ) : null}
                            {item.customization.uploadedFiles?.length ? (
                              <p className="mt-0.5">
                                Files attached: {item.customization.uploadedFiles.map((f) => f.fileName).join(", ")}
                              </p>
                            ) : null}
                          </div>
                        )}

                        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                          <div className="inline-flex items-center rounded-md border border-neutral-300 bg-white">
                            <button
                              type="button"
                              onClick={() => updateQuantity(item.id, item.quantity - 1)}
                              className="p-2 text-neutral-600 hover:bg-neutral-100"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <input
                              type="number"
                              min={item.minQuantity}
                              max={item.maxQuantity}
                              value={item.quantity}
                              onChange={(e) =>
                                updateQuantity(item.id, Number(e.target.value) || item.minQuantity)
                              }
                              className="w-16 text-center text-sm font-semibold focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => updateQuantity(item.id, item.quantity + 1)}
                              className="p-2 text-neutral-600 hover:bg-neutral-100"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          <div className="text-right">
                            <p className="text-xs text-neutral-500">
                              {formatCurrency(item.unitPrice)} × {item.quantity}
                            </p>
                            <p className="text-base font-bold text-brand-black">
                              {formatCurrency(item.unitPrice * item.quantity)}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>

              <div className="lg:col-span-4">
                <Card className="sticky top-24 p-6">
                  <h2 className="text-lg font-bold text-brand-black">Order Estimate</h2>
                  <div className="mt-4 space-y-2.5 text-sm">
                    <div className="flex justify-between">
                      <span className="text-neutral-600">Estimated Subtotal</span>
                      <span className="font-semibold">{formatCurrency(estimatedSubtotal)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-neutral-600">Delivery &amp; Tax</span>
                      <span className="text-xs text-neutral-500">Calculated at checkout</span>
                    </div>
                  </div>

                  {hasQuotationItem && (
                    <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                      Cart includes item(s) requiring custom quotation. Checkout will submit your quotation request for admin approval before payment.
                    </div>
                  )}

                  {whatsappUrl && (
                    <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
                      Redirecting to WhatsApp for payment &amp; confirmation.{" "}
                      <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="font-bold underline">
                        Open WhatsApp
                      </a>
                    </div>
                  )}

                  <Button
                    type="button"
                    size="lg"
                    className="mt-6 w-full"
                    onClick={handleConfirmViaWhatsApp}
                  >
                    <MessageCircle className="h-4 w-4" />
                    Confirm &amp; Pay on WhatsApp
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="mt-2.5 w-full"
                    onClick={handleProceedCheckout}
                  >
                    Add Delivery Details &amp; Confirm
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Card>
              </div>
            </div>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}
