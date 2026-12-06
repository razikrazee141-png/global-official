import React from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { FileText, PackageCheck } from "lucide-react";
import { StorefrontShell } from "@/components/storefront/StorefrontShell";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { createServerSupabaseClient, createServiceRoleClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import { formatCurrency, formatStatusLabel } from "@/lib/utils";
import type { OrderItemRecord, OrderRecord, OrderStatusHistoryRecord } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function OrderDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  if (!isSupabaseConfigured()) {
    notFound();
  }

  const supabase = await createServerSupabaseClient();
  const { data: userRes } = (await supabase?.auth.getUser()) ?? { data: { user: null } };
  if (!userRes.user) {
    redirect(`/login?next=/orders/${id}`);
  }

  const { data: order } = await supabase!
    .from("orders")
    .select("*")
    .eq("id", id)
    .eq("customer_id", userRes.user.id)
    .maybeSingle();

  if (!order) {
    notFound();
  }

  const typedOrder = order as OrderRecord;

  const [{ data: items }, { data: history }, { data: media }] = await Promise.all([
    supabase!.from("order_items").select("*").eq("order_id", id),
    supabase!
      .from("order_status_history")
      .select("*")
      .eq("order_id", id)
      .eq("is_customer_visible", true)
      .order("created_at", { ascending: false }),
    supabase!
      .from("order_media")
      .select("*")
      .eq("order_id", id)
      .eq("is_customer_visible", true),
  ]);

  // Generate signed URLs for ready-product media
  const serviceClient = createServiceRoleClient();
  const signedMedia = await Promise.all(
    (media || []).map(async (m) => {
      let url = "";
      if (serviceClient) {
        const { data } = await serviceClient.storage
          .from(m.storage_bucket)
          .createSignedUrl(m.storage_path, 3600);
        url = data?.signedUrl || "";
      }
      return { ...m, signedUrl: url };
    })
  );

  return (
    <StorefrontShell>
      <section className="bg-brand-black py-10 text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div>
            <Link href="/orders" className="text-xs text-brand-gold hover:underline">
              ← Back to My Orders
            </Link>
            <h1 className="mt-2 font-mono text-3xl font-bold">{typedOrder.order_number}</h1>
            <p className="mt-1 text-xs text-neutral-300">
              Invoice: {typedOrder.invoice_number} • Placed{" "}
              {new Date(typedOrder.created_at).toLocaleString("en-IN")}
            </p>
          </div>
          <Button asChild>
            <a href={`/api/invoices/${typedOrder.id}`} target="_blank" rel="noopener noreferrer">
              <FileText className="h-4 w-4" />
              Download PDF Invoice
            </a>
          </Button>
        </div>
      </section>

      <section className="bg-brand-light-grey py-10">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="space-y-6 lg:col-span-8">
            <Card className="p-6">
              <div className="flex flex-wrap gap-2">
                <Badge variant="default">Order: {formatStatusLabel(typedOrder.order_status)}</Badge>
                <Badge variant="neutral">
                  Fulfillment: {formatStatusLabel(typedOrder.fulfillment_status)}
                </Badge>
                <Badge variant={typedOrder.payment_status === "paid" ? "success" : "warning"}>
                  Payment: {formatStatusLabel(typedOrder.payment_status)}
                </Badge>
              </div>

              <h2 className="mt-5 text-lg font-bold">Ordered Products</h2>
              <div className="mt-3 divide-y divide-neutral-100">
                {((items || []) as OrderItemRecord[]).map((item) => (
                  <div key={item.id} className="flex items-start justify-between py-3 text-sm">
                    <div>
                      <p className="font-bold text-brand-black">{item.product_name}</p>
                      <p className="text-xs text-neutral-500">
                        Qty: {item.quantity} × {formatCurrency(Number(item.unit_price))} ({item.product_type})
                      </p>
                      {item.customization_data?.shape && (
                        <p className="mt-1 text-xs text-neutral-600">
                          Shape: {item.customization_data.shape}
                        </p>
                      )}
                    </div>
                    <p className="font-bold">{formatCurrency(Number(item.line_total))}</p>
                  </div>
                ))}
              </div>
            </Card>

            <Card className="p-6">
              <h2 className="text-lg font-bold">Status Timeline</h2>
              <div className="mt-4 space-y-3">
                {((history || []) as OrderStatusHistoryRecord[]).map((h) => (
                  <div key={h.id} className="flex items-start gap-3 border-l-2 border-brand-gold pl-4">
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

            {signedMedia.length > 0 && (
              <Card className="p-6">
                <h2 className="flex items-center gap-2 text-lg font-bold">
                  <PackageCheck className="h-5 w-5 text-brand-gold-hover" />
                  Ready-Product Images &amp; Videos
                </h2>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  {signedMedia.map((m) =>
                    m.signedUrl ? (
                      <div key={m.id} className="overflow-hidden rounded-lg border border-neutral-200">
                        {m.media_type === "video" ? (
                          <video src={m.signedUrl} controls className="w-full" />
                        ) : (
                          <img
                            src={m.signedUrl}
                            alt={m.caption || "Finished Product"}
                            className="aspect-[4/3] w-full object-cover"
                          />
                        )}
                        {m.caption && (
                          <p className="p-2 text-xs text-neutral-600">{m.caption}</p>
                        )}
                      </div>
                    ) : null
                  )}
                </div>
              </Card>
            )}
          </div>

          <div className="space-y-6 lg:col-span-4">
            <Card className="p-6">
              <h2 className="text-lg font-bold">Payment Summary</h2>
              <div className="mt-4 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-neutral-600">Subtotal</span>
                  <span>{formatCurrency(Number(typedOrder.subtotal_amount))}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-600">Discount</span>
                  <span>-{formatCurrency(Number(typedOrder.discount_amount))}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-600">Delivery</span>
                  <span>{formatCurrency(Number(typedOrder.delivery_charge))}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-600">Tax</span>
                  <span>{formatCurrency(Number(typedOrder.tax_amount))}</span>
                </div>
                <div className="flex justify-between border-t border-neutral-200 pt-2 font-bold">
                  <span>Total</span>
                  <span>{formatCurrency(Number(typedOrder.total_amount))}</span>
                </div>
                <div className="flex justify-between text-emerald-700">
                  <span>Paid</span>
                  <span>{formatCurrency(Number(typedOrder.advance_paid))}</span>
                </div>
                <div className="flex justify-between font-bold text-amber-700">
                  <span>Balance Due</span>
                  <span>{formatCurrency(Number(typedOrder.balance_due))}</span>
                </div>
              </div>
            </Card>
          </div>
        </div>
      </section>
    </StorefrontShell>
  );
}
