import React from "react";
import { redirect } from "next/navigation";
import { AdminShell } from "@/components/admin/AdminShell";
import { OrderStatusStaffClient } from "@/components/admin/OrderStatusStaffClient";
import { Card } from "@/components/ui/card";
import { getAdminSessionContext } from "@/lib/auth/permissions";
import { getIntegrationStatus } from "@/lib/env";
import { toStaffOrderView } from "@/lib/orders/staff-state";
import { createServiceRoleClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function AdminOrderStatusPage() {
  const status = getIntegrationStatus();
  if (!status.supabaseAdmin) {
    return (
      <AdminShell adminContext={null} integrationStatus={status}>
        <Card className="p-6 text-sm">
          Configure Supabase credentials in <code>.env.local</code> to view order statuses.
        </Card>
      </AdminShell>
    );
  }

  const adminCtx = await getAdminSessionContext();
  if (!adminCtx) {
    redirect("/admin/login");
  }

  if (
    adminCtx.roleSlug !== "super_admin" &&
    adminCtx.roleSlug !== "order_status_staff" &&
    !adminCtx.permissions.includes("orders.status_only")
  ) {
    redirect("/admin");
  }

  const db = createServiceRoleClient()!;
  const { data: orders } = await db
    .from("orders")
    .select("id, order_number, order_status, fulfillment_status, payment_status, updated_at")
    .order("created_at", { ascending: false })
    .limit(200);

  const staffOrders = (orders || []).map((row) => toStaffOrderView(row));

  return (
    <AdminShell adminContext={adminCtx} integrationStatus={status}>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-brand-black">Order Status Updates</h1>
        <p className="text-sm text-neutral-600">
          Update order progress: Order Confirmed, Printed, Payment Pending, Dispatched, or Delivered.
        </p>
      </div>

      <OrderStatusStaffClient initialOrders={staffOrders} />
    </AdminShell>
  );
}
