import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { requireAdminPermission } from "@/lib/auth/permissions";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { productPatchSchema } from "@/lib/validators/schemas";
import { logAdminActivity } from "@/services/orders.service";
import { resolveUniqueSlug, slugifyProductName } from "@/lib/catalog/slug";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const authRead = await requireAdminPermission("products.read");
  const auth = authRead.ok ? authRead : await requireAdminPermission("products.manage");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id } = await context.params;
  const db = createServiceRoleClient();
  if (!db) {
    return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
  }

  const [{ data: product, error }, { count }] = await Promise.all([
    db
      .from("products")
      .select("*, category:categories(*), product_images(*)")
      .eq("id", id)
      .maybeSingle(),
    db
      .from("order_items")
      .select("id", { count: "exact", head: true })
      .eq("product_id", id),
  ]);

  if (error || !product) {
    return NextResponse.json({ error: "Product not found" }, { status: 404 });
  }

  return NextResponse.json({
    product: {
      ...product,
      historical_order_count: count ?? 0,
    },
  });
}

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
  const parsed = productPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid payload" },
      { status: 400 }
    );
  }

  const db = createServiceRoleClient();
  if (!db) {
    return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
  }

  const { data: existing } = await db
    .from("products")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: "Product not found" }, { status: 404 });
  }

  const { image_paths, specifications, customization_schema, slug: rawSlug, ...fields } =
    parsed.data;

  const updatePayload: Record<string, unknown> = { ...fields };

  // Validate min/max quantity consistency against existing DB row
  const nextMin =
    fields.min_quantity !== undefined ? fields.min_quantity : existing.min_quantity;
  const nextMax =
    fields.max_quantity !== undefined ? fields.max_quantity : existing.max_quantity;
  if (nextMax < nextMin) {
    return NextResponse.json(
      { error: "Maximum order quantity cannot be less than minimum order quantity." },
      { status: 400 }
    );
  }

  if (rawSlug !== undefined) {
    const baseSlug = slugifyProductName(rawSlug);
    if (baseSlug !== existing.slug) {
      const { data: collisions } = await db
        .from("products")
        .select("slug")
        .ilike("slug", `${baseSlug}%`)
        .neq("id", id);
      updatePayload.slug = resolveUniqueSlug(
        baseSlug,
        new Set((collisions || []).map((r) => r.slug))
      );
    }
  }

  if (specifications !== undefined || customization_schema !== undefined) {
    updatePayload.customization_schema = {
      ...(existing.customization_schema || {}),
      ...(customization_schema || {}),
      ...(specifications !== undefined ? { specifications } : {}),
    };
  }

  const { data: updated, error } = await db
    .from("products")
    .update(updatePayload)
    .eq("id", id)
    .select("*, category:categories(*)")
    .single();

  if (error || !updated) {
    return NextResponse.json(
      { error: error?.message || "Update failed" },
      { status: 500 }
    );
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

  const [{ data: imgs }, { count }] = await Promise.all([
    db
      .from("product_images")
      .select("*")
      .eq("product_id", id)
      .order("sort_order", { ascending: true }),
    db
      .from("order_items")
      .select("id", { count: "exact", head: true })
      .eq("product_id", id),
  ]);

  await logAdminActivity({
    adminUserId: auth.context.userId,
    action: "product.update",
    entityType: "product",
    entityId: id,
    details: { fields: Object.keys(updatePayload) },
  });

  revalidatePath("/");
  revalidatePath("/products");
  revalidatePath("/categories");
  revalidatePath(`/products/${existing.slug}`);
  revalidatePath(`/products/${updated.slug}`);

  return NextResponse.json({
    product: {
      ...updated,
      product_images: imgs || [],
      historical_order_count: count ?? 0,
    },
  });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminPermission("products.manage");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id } = await context.params;
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get("mode") || "auto";

  const db = createServiceRoleClient();
  if (!db) {
    return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
  }

  const { data: existing } = await db
    .from("products")
    .select("id, sku, name, slug")
    .eq("id", id)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: "Product not found" }, { status: 404 });
  }

  const { count } = await db
    .from("order_items")
    .select("id", { count: "exact", head: true })
    .eq("product_id", id);

  const hasHistoricalOrders = (count ?? 0) > 0;

  // Products with historical orders MUST be archived to preserve orders, invoices & payments
  if (hasHistoricalOrders) {
    if (mode === "permanent") {
      return NextResponse.json(
        {
          error:
            "This product has historical orders and cannot be permanently deleted. Archive it instead to preserve order, invoice, and payment history.",
          hasHistoricalOrders: true,
        },
        { status: 409 }
      );
    }

    await db
      .from("products")
      .update({ is_archived: true, is_active: false })
      .eq("id", id);

    await logAdminActivity({
      adminUserId: auth.context.userId,
      action: "product.archive",
      entityType: "product",
      entityId: id,
      details: { reason: "Historical order items present", historicalOrderCount: count },
    });

    revalidatePath("/");
    revalidatePath("/products");
    revalidatePath(`/products/${existing.slug}`);

    return NextResponse.json({
      archived: true,
      deleted: false,
      hasHistoricalOrders: true,
      message:
        "Product has existing orders and was archived to preserve historical orders, invoices, and payments.",
    });
  }

  // Permanent deletion requires Super Admin / products.delete_permanent
  if (mode === "permanent") {
    const permCheck = await requireAdminPermission("products.delete_permanent");
    if (!permCheck.ok) {
      return NextResponse.json(
        { error: "Only Super Admin can permanently delete products." },
        { status: 403 }
      );
    }

    await db.from("product_images").delete().eq("product_id", id);
    await db.from("products").delete().eq("id", id);

    await logAdminActivity({
      adminUserId: auth.context.userId,
      action: "product.delete_permanent",
      entityType: "product",
      entityId: id,
      details: { sku: existing.sku, name: existing.name },
    });

    revalidatePath("/");
    revalidatePath("/products");
    revalidatePath(`/products/${existing.slug}`);

    return NextResponse.json({
      archived: false,
      deleted: true,
      hasHistoricalOrders: false,
      message: "Product permanently deleted.",
    });
  }

  // Default soft archive when Product Manager or auto-archive triggers
  await db
    .from("products")
    .update({ is_archived: true, is_active: false })
    .eq("id", id);

  await logAdminActivity({
    adminUserId: auth.context.userId,
    action: "product.archive",
    entityType: "product",
    entityId: id,
    details: { sku: existing.sku },
  });

  revalidatePath("/");
  revalidatePath("/products");
  revalidatePath(`/products/${existing.slug}`);

  return NextResponse.json({
    archived: true,
    deleted: false,
    hasHistoricalOrders: false,
    message: "Product archived and removed from active storefront catalogue.",
  });
}
