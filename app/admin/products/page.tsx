import React from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AdminShell } from "@/components/admin/AdminShell";
import { AdminProductsClient } from "@/components/admin/AdminProductsClient";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getAdminSessionContext } from "@/lib/auth/permissions";
import { getIntegrationStatus } from "@/lib/env";
import { createServiceRoleClient } from "@/lib/supabase/server";
import type { Category, Product } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function AdminProductsPage() {
  const status = getIntegrationStatus();

  if (!status.supabaseAdmin) {
    return (
      <AdminShell adminContext={null} integrationStatus={status}>
        <Card className="border-brand-gold p-8">
          <Badge variant="warning">Awaiting Supabase Credentials</Badge>
          <h1 className="mt-3 text-2xl font-bold text-brand-black">Product Management</h1>
          <p className="mt-2 max-w-2xl text-sm text-neutral-600">
            Configure <code>NEXT_PUBLIC_SUPABASE_URL</code>,{" "}
            <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code>, and{" "}
            <code>SUPABASE_SERVICE_ROLE_KEY</code> in <code>.env.local</code> and run migrations{" "}
            <code>0001</code>–<code>0004</code> in <code>supabase/migrations/</code> to manage live products, images, and inventory in Supabase.
          </p>
          <Button asChild className="mt-5">
            <Link href="/admin">Back to Admin Setup</Link>
          </Button>
        </Card>
      </AdminShell>
    );
  }

  const adminCtx = await getAdminSessionContext();
  if (!adminCtx) {
    redirect("/admin/login?next=/admin/products");
  }

  const db = createServiceRoleClient()!;
  const [{ data: products }, { data: categories }, { data: orderItemLinks }] = await Promise.all([
    db
      .from("products")
      .select("*, category:categories(*), product_images(*)")
      .order("created_at", { ascending: false }),
    db.from("categories").select("*").order("display_order", { ascending: true }),
    db.from("order_items").select("product_id").not("product_id", "is", null),
  ]);

  const orderCounts = new Map<string, number>();
  for (const row of orderItemLinks || []) {
    if (row.product_id) {
      orderCounts.set(row.product_id, (orderCounts.get(row.product_id) || 0) + 1);
    }
  }

  const enrichedProducts = ((products || []) as Product[]).map((p) => ({
    ...p,
    product_images: Array.isArray(p.product_images)
      ? [...p.product_images].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
      : [],
    historical_order_count: orderCounts.get(p.id) || 0,
  }));

  const canManage =
    adminCtx.roleSlug === "super_admin" || adminCtx.permissions.includes("products.manage");
  const canPermanentDelete =
    adminCtx.roleSlug === "super_admin" ||
    adminCtx.permissions.includes("products.delete_permanent");

  return (
    <AdminShell adminContext={adminCtx} integrationStatus={status}>
      <AdminProductsClient
        initialProducts={enrichedProducts}
        categories={(categories || []) as Category[]}
        permissions={{
          canManage,
          canPermanentDelete,
          roleSlug: adminCtx.roleSlug,
          roleName: adminCtx.roleName,
        }}
      />
    </AdminShell>
  );
}
