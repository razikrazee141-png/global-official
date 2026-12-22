import React from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AdminShell } from "@/components/admin/AdminShell";
import { AdminOrdersClient } from "@/components/admin/AdminOrdersClient";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getAdminSessionContext } from "@/lib/auth/permissions";
import { getIntegrationStatus } from "@/lib/env";
import { createServiceRoleClient } from "@/lib/supabase/server";
import type { OrderRecord } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function AdminOrdersPage() {
  const status = getIntegrationStatus();
  if (!status.supabaseAdmin) {
    return (
      <AdminShell adminContext={null} integrationStatus={status}>
        <Card className="p-6 text-sm">Configure Supabase credentials in <code>.env.local</code> to manage live orders.</Card>
      </AdminShell>
    );
  }

  const adminCtx = await getAdminSessionContext();
  if (!adminCtx) redirect("/admin/login");
  if (adminCtx.roleSlug === "order_status_staff") redirect("/admin/order-status");

  const db = createServiceRoleClient()!;
  const { data: orders } = await db
    .from("orders")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(200);

  return (
    <AdminShell adminContext={adminCtx} integrationStatus={status}>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-brand-black">Online &amp; Offline Orders</h1>
          <p className="text-sm text-neutral-600">
            Centralized queue sharing the unified GC-YYYY-NNNNN numbering sequence.
          </p>
        </div>
        <Button asChild>
          <Link href="/admin/orders/offline/new">+ Enter Order &amp; Generate ID</Link>
        </Button>
      </div>

      <AdminOrdersClient initialOrders={(orders || []) as OrderRecord[]} />
    </AdminShell>
  );
}
