import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { requireAdminPermission } from "@/lib/auth/permissions";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { productUpsertSchema } from "@/lib/validators/schemas";
import { logAdminActivity } from "@/services/orders.service";
import { resolveUniqueSlug, slugifyProductName } from "@/lib/catalog/slug";

export async function GET() {
  const authRead = await requireAdminPermission("products.read");
  const auth = authRead.ok ? authRead : await requireAdminPermission("products.manage");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const db = createServiceRoleClient();
  if (!db) {
    return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
  }

  const [{ data: products, error: prodErr }, { data: categories }, { data: orderItemLinks }] =
    await Promise.all([
      db
        .from("products")
        .select("*, category:categories(*), product_images(*)")
        .order("created_at", { ascending: false }),
      db.from("categories").select("*").order("display_order", { ascending: true }),
      db.from("order_items").select("product_id").not("product_id", "is", null),
    ]);

  if (prodErr) {
    return NextResponse.json({ error: prodErr.message }, { status: 500 });
  }

  const orderCounts = new Map<string, number>();
  for (const row of orderItemLinks || []) {
    if (row.product_id) {
      orderCounts.set(row.product_id, (orderCounts.get(row.product_id) || 0) + 1);
    }
  }

  const enrichedProducts = (products || []).map((p) => ({
    ...p,
    product_images: Array.isArray(p.product_images)
      ? [...p.product_images].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
      : [],
    historical_order_count: orderCounts.get(p.id) || 0,
  }));

  return NextResponse.json({
    products: enrichedProducts,
    categories: categories || [],
    permissions: {
      canManage:
        auth.context.roleSlug === "super_admin" ||
        auth.context.permissions.includes("products.manage"),
      canPermanentDelete:
        auth.context.roleSlug === "super_admin" ||
        auth.context.permissions.includes("products.delete_permanent"),
      roleSlug: auth.context.roleSlug,
      roleName: auth.context.roleName,
    },
  });
}

export async function POST(request: Request) {
  const auth = await requireAdminPermission("products.manage");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await request.json().catch(() => null);
  const parsed = productUpsertSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid product payload." },
      { status: 400 }
    );
  }

  const db = createServiceRoleClient();
  if (!db) {
    return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
  }

  const { image_paths, specifications, customization_schema, slug: rawSlug, ...rest } =
    parsed.data;

  const baseSlug = slugifyProductName(rawSlug?.trim() ? rawSlug : rest.name);
  const { data: existingSlugs } = await db
    .from("products")
    .select("slug")
    .ilike("slug", `${baseSlug}%`);

  const slugSet = new Set((existingSlugs || []).map((r) => r.slug));
  const uniqueSlug = resolveUniqueSlug(baseSlug, slugSet);

  const mergedSchema = {
    ...(customization_schema || {}),
    specifications,
  };

  const { data: created, error } = await db
    .from("products")
    .insert({
      ...rest,
      slug: uniqueSlug,
      customization_schema: mergedSchema,
    })
    .select("*, category:categories(*)")
    .single();

  if (error || !created) {
    return NextResponse.json(
      { error: error?.message || "Failed to create product" },
      { status: 500 }
    );
  }

  let insertedImages: unknown[] = [];
  if (image_paths && image_paths.length > 0) {
    const { data: imgs } = await db
      .from("product_images")
      .insert(
        image_paths.map((p, idx) => ({
          product_id: created.id,
          storage_path: p,
          alt_text: created.name,
          is_primary: idx === 0,
          sort_order: idx,
        }))
      )
      .select("*");
    insertedImages = imgs || [];
  }

  await logAdminActivity({
    adminUserId: auth.context.userId,
    action: "product.create",
    entityType: "product",
    entityId: created.id,
    details: { sku: created.sku, name: created.name, slug: created.slug },
  });

  revalidatePath("/");
  revalidatePath("/products");
  revalidatePath("/categories");
  revalidatePath(`/products/${created.slug}`);

  return NextResponse.json(
    {
      product: {
        ...created,
        product_images: insertedImages,
        historical_order_count: 0,
      },
    },
    { status: 201 }
  );
}
