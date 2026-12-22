import React from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { startOfDay } from "date-fns";
import { AdminShell } from "@/components/admin/AdminShell";
import { AdminCharts } from "@/components/admin/AdminCharts";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getAdminSessionContext } from "@/lib/auth/permissions";
import { getIntegrationStatus } from "@/lib/env";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { buildSalesReport } from "@/services/reports.service";
import { formatCurrency, formatStatusLabel } from "@/lib/utils";
import type { OrderItemRecord, OrderRecord } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function AdminOverviewPage() {
  const status = getIntegrationStatus();

  if (!status.supabaseAdmin) {
    return (
      <AdminShell adminContext={null} integrationStatus={status}>
        <Card className="border-brand-gold p-8">
          <Badge variant="warning">Awaiting Environment Credentials</Badge>
          <h1 className="mt-3 text-2xl font-bold">Global Creations Admin Setup</h1>
          <p className="mt-2 max-w-2xl text-sm text-neutral-600">
            Configure <code>NEXT_PUBLIC_SUPABASE_URL</code>,{" "}
            <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code>, and{" "}
            <code>SUPABASE_SERVICE_ROLE_KEY</code> in <code>.env.local</code>, run the SQL migrations in{" "}
            <code>supabase/migrations/</code>, and assign a <code>super_admin</code> membership to access live orders, metrics, and operations.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button asChild>
              <Link href="/">Return to Storefront</Link>
            </Button>
          </div>
        </Card>
      </AdminShell>
    );
  }

  const adminCtx = await getAdminSessionContext();
  if (!adminCtx) {
    redirect("/admin/login");
  }
  if (adminCtx.roleSlug === "order_status_staff") {
    redirect("/admin/order-status");
  }

  const db = createServiceRoleClient()!;
  const [{ data: orders }, { data: items }, { data: payments }, { data: refunds }, { data: customers }] =
    await Promise.all([
      db.from("orders").select("*").order("created_at", { ascending: false }),
      db.from("order_items").select("*"),
      db.from("payments").select("*, order:orders(order_number, customer_name)").order("created_at", { ascending: false }).limit(8),
      db.from("refunds").select("amount, status"),
      db.from("profiles").select("id, full_name, business_name, phone, created_at").order("created_at", { ascending: false }).limit(6),
    ]);

  const orderList = (orders || []) as OrderRecord[];
  const todayStart = startOfDay(new Date());

  const kpis = {
    totalOrders: orderList.length,
    todaysOrders: orderList.filter((o) => new Date(o.created_at) >= todayStart).length,
    pendingOrders: orderList.filter((o) => o.order_status === "pending_confirmation").length,
    confirmedOrders: orderList.filter((o) => o.order_status === "confirmed").length,
    inProduction: orderList.filter((o) => o.order_status === "production").length,
    readyOrders: orderList.filter((o) => o.order_status === "ready").length,
    deliveredOrders: orderList.filter((o) => o.fulfillment_status === "delivered" || o.order_status === "completed").length,
    totalRevenue: orderList
      .filter((o) => o.order_status !== "cancelled")
      .reduce((acc, o) => acc + Number(o.total_amount || 0), 0),
    pendingOfflineBalances: orderList
      .filter((o) => o.order_source === "offline" && o.order_status !== "cancelled")
      .reduce((acc, o) => acc + Number(o.balance_due || 0), 0),
  };

  const report = buildSalesReport({
    orders: orderList,
    items: (items || []) as OrderItemRecord[],
    payments: (payments || []) as Array<{ payment_method: string; amount: number; status: string }>,
    refunds: (refunds || []) as Array<{ amount: number; status: string }>,
  });

  const kpiCards = [
    { label: "Total Orders", value: String(kpis.totalOrders) },
    { label: "Today's Orders", value: String(kpis.todaysOrders) },
    { label: "Pending Orders", value: String(kpis.pendingOrders) },
    { label: "Confirmed Orders", value: String(kpis.confirmedOrders) },
    { label: "In Production", value: String(kpis.inProduction) },
    { label: "Ready Orders", value: String(kpis.readyOrders) },
    { label: "Delivered Orders", value: String(kpis.deliveredOrders) },
    { label: "Total Revenue", value: formatCurrency(kpis.totalRevenue), gold: true },
    { label: "Pending Offline Balances", value: formatCurrency(kpis.pendingOfflineBalances), gold: true },
  ];

  return (
    <AdminShell adminContext={adminCtx} integrationStatus={status}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-brand-black">Operations Overview</h1>
          <p className="text-sm text-neutral-600">
            Signed in as <strong>{adminCtx.fullName}</strong> ({adminCtx.roleName})
          </p>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline">
            <Link href="/admin/orders">Manage Orders</Link>
          </Button>
          <Button asChild>
            <Link href="/admin/orders/offline/new">+ New Offline Order</Link>
          </Button>
        </div>
      </div>

      {/* 9 KPI Cards */}
      <div className="mt-6 grid gap-4 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5">
        {kpiCards.map((c) => (
          <Card
            key={c.label}
            className={c.gold ? "border-brand-gold bg-brand-black p-4 text-white" : "p-4"}
          >
            <p className={c.gold ? "text-xs text-neutral-300" : "text-xs text-neutral-500"}>
              {c.label}
            </p>
            <p className={c.gold ? "mt-1 text-xl font-bold text-brand-gold" : "mt-1 text-2xl font-bold"}>
              {c.value}
            </p>
          </Card>
        ))}
      </div>

      {/* Charts */}
      <div className="mt-6">
        <AdminCharts
          monthlySeries={report.monthlySeries}
          statusBreakdown={report.statusBreakdown}
        />
      </div>

      {/* Recent Orders, Customers & Payments */}
      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        <Card className="p-6 lg:col-span-6">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold">Recent Orders</h2>
            <Link href="/admin/orders" className="text-xs font-semibold text-brand-gold-hover">
              View All
            </Link>
          </div>
          <div className="mt-4 space-y-3">
            {orderList.slice(0, 6).map((o) => (
              <div
                key={o.id}
                className="flex items-center justify-between border-b border-neutral-100 pb-2 text-sm"
              >
                <div>
                  <p className="font-mono font-bold text-brand-black">{o.order_number}</p>
                  <p className="text-xs text-neutral-500">
                    {o.customer_name} • {o.order_source.toUpperCase()}
                  </p>
                </div>
                <div className="text-right">
                  <Badge variant="default">{formatStatusLabel(o.order_status)}</Badge>
                  <p className="mt-1 text-xs font-semibold">{formatCurrency(Number(o.total_amount))}</p>
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-6 lg:col-span-3">
          <h2 className="text-base font-bold">Recent Customers</h2>
          <div className="mt-4 space-y-3 text-sm">
            {(customers || []).map((c) => (
              <div key={c.id} className="border-b border-neutral-100 pb-2">
                <p className="font-semibold text-brand-black">{c.full_name}</p>
                <p className="text-xs text-neutral-500">{c.business_name || c.phone || "Registered Customer"}</p>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-6 lg:col-span-3">
          <h2 className="text-base font-bold">Recent Payments</h2>
          <div className="mt-4 space-y-3 text-sm">
            {(payments || []).map((p) => {
              const ord = Array.isArray(p.order) ? p.order[0] : p.order;
              return (
                <div key={p.id} className="flex items-center justify-between border-b border-neutral-100 pb-2">
                  <div>
                    <p className="font-mono text-xs font-bold">{ord?.order_number || "Order"}</p>
                    <p className="text-[11px] uppercase text-neutral-500">{p.payment_method}</p>
                  </div>
                  <span className="font-bold text-emerald-700">
                    {formatCurrency(Number(p.amount))}
                  </span>
                </div>
              );
            })}
          </div>
        </Card>
      </div>
    </AdminShell>
  );
}
