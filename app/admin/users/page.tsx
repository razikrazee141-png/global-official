import React from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AdminShell } from "@/components/admin/AdminShell";
import { AdminUsersClient } from "@/components/admin/AdminUsersClient";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { getAdminSessionContext } from "@/lib/auth/permissions";
import { getIntegrationStatus } from "@/lib/env";
import { createServiceRoleClient } from "@/lib/supabase/server";
import type { UserRecord } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  const status = getIntegrationStatus();

  if (!status.supabaseAdmin) {
    return (
      <AdminShell adminContext={null} integrationStatus={status}>
        <Card className="p-6 text-sm">
          Configure Supabase credentials in <code>.env.local</code> to view users.
        </Card>
      </AdminShell>
    );
  }

  const adminCtx = await getAdminSessionContext();
  if (!adminCtx) {
    redirect("/admin/login?next=/admin/users");
  }

  const db = createServiceRoleClient()!;
  const [{ data: users, error }, { data: orders }] = await Promise.all([
    db
      .from("users")
      .select("*")
      .order("last_sign_in_at", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false })
      .limit(300),
    db.from("orders").select("customer_id").not("customer_id", "is", null),
  ]);

  if (error) {
    return (
      <AdminShell adminContext={adminCtx} integrationStatus={status}>
        <Card className="border-amber-300 bg-amber-50 p-6">
          <h1 className="text-lg font-bold text-amber-950">Run Migration 0007 to Enable Users Table</h1>
          <p className="mt-2 text-sm text-amber-900">
            <code>public.users</code> was not found ({error.message}). Run{" "}
            <code>supabase/migrations/0007_users_table_and_sync.sql</code> in Supabase SQL Editor.
          </p>
          <Button asChild className="mt-4" size="sm">
            <Link href="/admin">Back to Overview</Link>
          </Button>
        </Card>
      </AdminShell>
    );
  }

  const orderCounts = new Map<string, number>();
  for (const o of orders || []) {
    if (o.customer_id) {
      orderCounts.set(o.customer_id, (orderCounts.get(o.customer_id) || 0) + 1);
    }
  }

  const enriched = ((users || []) as UserRecord[]).map((u) => ({
    ...u,
    order_count: orderCounts.get(u.id) || 0,
  }));

  return (
    <AdminShell adminContext={adminCtx} integrationStatus={status}>
      <AdminUsersClient initialUsers={enriched} />
    </AdminShell>
  );
}
