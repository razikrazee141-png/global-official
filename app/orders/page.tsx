import React from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, FileText, Package } from "lucide-react";
import { StorefrontShell } from "@/components/storefront/StorefrontShell";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import { formatCurrency, formatStatusLabel } from "@/lib/utils";
import type { OrderRecord } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function MyOrdersPage() {
  if (!isSupabaseConfigured()) {
    return (
      <StorefrontShell>
        <div className="mx-auto max-w-4xl px-4 py-12">
          <Card className="p-8 text-center">
            <h1 className="text-2xl font-bold">My Orders</h1>
            <p className="mt-2 text-sm text-neutral-600">
              Supabase is awaiting credentials in <code>.env.local</code>. Once connected, your online order history appears here.
            </p>
          </Card>
        </div>
      </StorefrontShell>
    );
  }

  const supabase = await createServerSupabaseClient();
  const { data: userRes } = (await supabase?.auth.getUser()) ?? { data: { user: null } };
  if (!userRes.user) {
    redirect("/login?next=/orders");
  }

  const { data: orders } = await supabase!
    .from("orders")
    .select("*")
    .eq("customer_id", userRes.user.id)
    .order("created_at", { ascending: false });

  const orderList = (orders || []) as OrderRecord[];

  return (
    <StorefrontShell>
      <section className="bg-brand-black py-10 text-white">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <h1 className="text-3xl font-bold">My Orders</h1>
          <p className="mt-1 text-sm text-neutral-300">
            Track live production progress, review approved quotations, and download PDF invoices.
          </p>
        </div>
      </section>

      <section className="bg-brand-light-grey py-10">
        <div className="mx-auto max-w-6xl space-y-4 px-4 sm:px-6 lg:px-8">
          {orderList.length === 0 ? (
            <Card className="p-12 text-center">
              <Package className="mx-auto h-10 w-10 text-neutral-400" />
              <h2 className="mt-3 text-lg font-bold">No orders placed yet</h2>
              <Button asChild className="mt-5">
                <Link href="/products">Explore Products</Link>
              </Button>
            </Card>
          ) : (
            orderList.map((order) => (
              <Card key={order.id} className="p-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-lg font-bold text-brand-black">
                        {order.order_number}
                      </span>
                      <Badge variant="default">{formatStatusLabel(order.order_status)}</Badge>
                      <Badge variant={order.payment_status === "paid" ? "success" : "warning"}>
                        Payment: {formatStatusLabel(order.payment_status)}
                      </Badge>
                      {order.quotation_required && (
                        <Badge variant="dark">
                          Quote: {formatStatusLabel(order.quotation_status)}
                        </Badge>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-neutral-500">
                      Placed on {new Date(order.created_at).toLocaleDateString("en-IN")} •{" "}
                      Fulfillment: {formatStatusLabel(order.fulfillment_status)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <div className="text-right">
                      <p className="text-xs text-neutral-500">Total Amount</p>
                      <p className="text-lg font-bold text-brand-black">
                        {formatCurrency(Number(order.total_amount))}
                      </p>
                    </div>
                    <Button asChild size="sm" variant="outline">
                      <a href={`/api/invoices/${order.id}`} target="_blank" rel="noopener noreferrer">
                        <FileText className="h-3.5 w-3.5" />
                        Invoice
                      </a>
                    </Button>
                    <Button asChild size="sm" variant="dark">
                      <Link href={`/orders/${order.id}`}>
                        Details <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </Button>
                  </div>
                </div>
              </Card>
            ))
          )}
        </div>
      </section>
    </StorefrontShell>
  );
}
