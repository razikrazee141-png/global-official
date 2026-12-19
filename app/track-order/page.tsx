"use client";

import React, { useState } from "react";
import { CheckCircle2, PackageCheck, Search } from "lucide-react";
import { Navbar } from "@/components/storefront/Navbar";
import { Footer } from "@/components/storefront/Footer";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { formatCurrency, formatStatusLabel } from "@/lib/utils";

interface TrackedOrderResponse {
  order: {
    order_number: string;
    created_at: string;
    order_status: string;
    fulfillment_status: string;
    payment_status: string;
    total_amount: number;
    advance_paid: number;
    balance_due: number;
    estimated_completion_date: string | null;
    shipping_address: { city?: string; state?: string; pin_code?: string };
  };
  items: Array<{
    id: string;
    product_name: string;
    quantity: number;
    product_type: string;
  }>;
  history: Array<{
    id: string;
    new_status: string;
    note: string | null;
    created_at: string;
  }>;
  media: Array<{
    id: string;
    media_type: "image" | "video";
    caption: string | null;
    signedUrl: string;
  }>;
  delivery: {
    carrier_name: string | null;
    tracking_number: string | null;
    tracking_url: string | null;
  } | null;
}

export default function TrackOrderPage() {
  const [orderNumber, setOrderNumber] = useState("");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tracked, setTracked] = useState<TrackedOrderResponse | null>(null);

  const handleTrackOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/track-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderNumber, phone }),
      });
      const data = (await res.json()) as TrackedOrderResponse & { error?: string };
      if (!res.ok || !data.order) {
        setError(data.error || "No matching order found for that Order ID and mobile number.");
        return;
      }
      setTracked(data);
    } catch {
      setError("Network error looking up order.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <Navbar />
      <main className="flex-1 bg-brand-light-grey">
        <section className="bg-brand-black py-12 text-white">
          <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
            <p className="text-xs font-bold uppercase tracking-widest text-brand-gold">
              Live Order Lookup
            </p>
            <h1 className="mt-2 text-3xl font-bold sm:text-4xl">Track Your Order</h1>
            <p className="mt-2 text-sm text-neutral-300">
              Track both online website orders and offline orders instantly using your unique Order ID (e.g., GC-2026-00001) and registered mobile number.
            </p>
          </div>
        </section>

        <section className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
          {!tracked ? (
            <Card className="mx-auto max-w-lg p-7">
              <form onSubmit={handleTrackOrder} className="space-y-4">
                <div className="flex items-center gap-2">
                  <Search className="h-5 w-5 text-brand-gold-hover" />
                  <h2 className="text-lg font-bold">Enter Order &amp; Mobile Details</h2>
                </div>
                <div>
                  <Label htmlFor="oid">Unique Order ID *</Label>
                  <Input
                    id="oid"
                    required
                    value={orderNumber}
                    onChange={(e) => setOrderNumber(e.target.value.toUpperCase())}
                    placeholder="GC-2026-00001"
                    className="mt-1 font-mono"
                  />
                </div>
                <div>
                  <Label htmlFor="mob">Registered Mobile Number *</Label>
                  <Input
                    id="mob"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="mt-1"
                  />
                </div>

                {error && (
                  <p className="rounded-md bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                    {error}
                  </p>
                )}

                <Button type="submit" disabled={loading} className="w-full" size="lg">
                  <Search className="h-4 w-4" />
                  {loading ? "Checking Order..." : "Track Order"}
                </Button>
              </form>
            </Card>
          ) : (
            <div className="space-y-6">
              <Card className="p-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-brand-gold-hover">
                      Order Status
                    </p>
                    <h2 className="font-mono text-2xl font-bold text-brand-black">
                      {tracked.order.order_number}
                    </h2>
                    <p className="text-xs text-neutral-500">
                      Order Date: {new Date(tracked.order.created_at).toLocaleDateString("en-IN")}
                      {tracked.order.estimated_completion_date &&
                        ` • Est. Completion: ${tracked.order.estimated_completion_date}`}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Badge variant="default">
                      {formatStatusLabel(tracked.order.order_status)}
                    </Badge>
                    <Badge variant="dark">
                      Fulfillment: {formatStatusLabel(tracked.order.fulfillment_status)}
                    </Badge>
                    <Badge variant={tracked.order.payment_status === "paid" ? "success" : "warning"}>
                      {formatStatusLabel(tracked.order.payment_status)}
                    </Badge>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setTracked(null);
                        setError(null);
                      }}
                    >
                      Track Another Order
                    </Button>
                  </div>
                </div>
              </Card>

              <div className="grid gap-6 md:grid-cols-2">
                <Card className="p-6">
                  <h3 className="text-base font-bold">Product Details</h3>
                  <div className="mt-3 space-y-2 text-sm">
                    {tracked.items.map((it) => (
                      <div key={it.id} className="flex justify-between border-b border-neutral-100 pb-2">
                        <span>{it.product_name}</span>
                        <strong>Qty: {it.quantity}</strong>
                      </div>
                    ))}
                  </div>
                </Card>

                <Card className="p-6">
                  <h3 className="text-base font-bold">Payment &amp; Delivery Summary</h3>
                  <div className="mt-3 space-y-1.5 text-sm">
                    <div className="flex justify-between">
                      <span className="text-neutral-600">Total Amount</span>
                      <strong>{formatCurrency(Number(tracked.order.total_amount))}</strong>
                    </div>
                    <div className="flex justify-between text-emerald-700">
                      <span>Amount Paid</span>
                      <strong>{formatCurrency(Number(tracked.order.advance_paid))}</strong>
                    </div>
                    <div className="flex justify-between text-amber-700">
                      <span>Pending Balance</span>
                      <strong>{formatCurrency(Number(tracked.order.balance_due))}</strong>
                    </div>
                    {tracked.delivery?.carrier_name && (
                      <p className="pt-2 text-xs text-neutral-600">
                        Courier: {tracked.delivery.carrier_name} ({tracked.delivery.tracking_number})
                      </p>
                    )}
                  </div>
                </Card>
              </div>

              <Card className="p-6">
                <h3 className="text-base font-bold">Status Timeline</h3>
                <div className="mt-4 space-y-3">
                  {tracked.history.map((h) => (
                    <div key={h.id} className="flex items-start gap-3">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 text-brand-gold-hover" />
                      <div>
                        <p className="text-sm font-bold text-brand-black">
                          {formatStatusLabel(h.new_status)}
                        </p>
                        {h.note && <p className="text-xs text-neutral-600">{h.note}</p>}
                        <p className="text-[11px] text-neutral-400">
                          {new Date(h.created_at).toLocaleString("en-IN")}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>

              {tracked.media.length > 0 && (
                <Card className="p-6">
                  <h3 className="flex items-center gap-2 text-base font-bold">
                    <PackageCheck className="h-5 w-5 text-brand-gold-hover" />
                    Product-Ready Images &amp; Videos
                  </h3>
                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    {tracked.media.map((m) => (
                      <div key={m.id} className="overflow-hidden rounded-lg border border-neutral-200">
                        {m.media_type === "video" ? (
                          <video src={m.signedUrl} controls className="w-full" />
                        ) : (
                          <img src={m.signedUrl} alt={m.caption || "Product ready"} className="w-full object-cover" />
                        )}
                      </div>
                    ))}
                  </div>
                </Card>
              )}
            </div>
          )}
        </section>
      </main>
      <Footer />
    </div>
  );
}
