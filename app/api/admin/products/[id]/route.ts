import { NextResponse } from "next/server";
import { requireAdminPermission } from "@/lib/auth/permissions";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { productUpsertSchema } from "@/lib/validators/schemas";
import { logAdminActivity } from "@/services/orders.service";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminPermission("products.manage");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = productUpsertSchema.partial().safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid payload" }, { status: 400 });
  }

  const db = createServiceRoleClient();
  if (!db) {
    return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
  }

  const { image_paths, ...fields } = parsed.data;
  const { data: updated, error } = await db
    .from("products")
    .update(fields)
    .eq("id", id)
    .select("*")
    .single();

  if (error || !updated) {
    return NextResponse.json({ error: error?.message || "Update failed" }, { status: 500 });
  }

  if (image_paths) {
    await db.from("product_images").delete().eq("product_id", id);
    if (image_paths.length > 0) {
      await db.from("product_images").insert(
        image_paths.map((p, idx) => ({
          product_id: id,
          storage_path: p,
          alt_text: updated.name,
          is_primary: idx === 0,
          sort_order: idx,
        }))
      );
    }
  }

  await logAdminActivity({
    adminUserId: auth.context.userId,
    action: "product.update",
    entityType: "product",
    entityId: id,
    details: { fields: Object.keys(fields) },
  });

  return NextResponse.json({ product: updated });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminPermission("products.manage");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id } = await context.params;
  const db = createServiceRoleClient();
  if (!db) {
    return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
  }

  // Products with historical orders MUST be archived instead of permanently deleted
  const { count } = await db
    .from("order_items")
    .select("id", { count: "exact", head: true })
    .eq("product_id", id);

  if ((count ?? 0) > 0) {
    await db
      .from("products")
      .update({ is_archived: true, is_active: false })
      .eq("id", id);

    await logAdminActivity({
      adminUserId: auth.context.userId,
      action: "product.archive",
      entityType: "product",
      entityId: id,
      details: { reason: "Historical order items present" },
    });

    return NextResponse.json({ archived: true, deleted: false });
  }

  await db.from("products").delete().eq("id", id);
  await logAdminActivity({
    adminUserId: auth.context.userId,
    action: "product.delete",
    entityType: "product",
    entityId: id,
  });

  return NextResponse.json({ archived: false, deleted: true });
}
