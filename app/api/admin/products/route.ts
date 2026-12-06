import { NextResponse } from "next/server";
import { requireAdminPermission } from "@/lib/auth/permissions";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { productUpsertSchema } from "@/lib/validators/schemas";
import { logAdminActivity } from "@/services/orders.service";

export async function GET() {
  const auth = await requireAdminPermission("products.manage");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const db = createServiceRoleClient();
  if (!db) {
    return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
  }

  const [{ data: products }, { data: categories }] = await Promise.all([
    db
      .from("products")
      .select("*, category:categories(*), product_images(*)")
      .order("created_at", { ascending: false }),
    db.from("categories").select("*").order("display_order", { ascending: true }),
  ]);

  return NextResponse.json({ products: products || [], categories: categories || [] });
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

  const { image_paths, ...productFields } = parsed.data;
  const { data: created, error } = await db
    .from("products")
    .insert(productFields)
    .select("*")
    .single();

  if (error || !created) {
    return NextResponse.json({ error: error?.message || "Failed to create product" }, { status: 500 });
  }

  if (image_paths && image_paths.length > 0) {
    await db.from("product_images").insert(
      image_paths.map((p, idx) => ({
        product_id: created.id,
        storage_path: p,
        alt_text: created.name,
        is_primary: idx === 0,
        sort_order: idx,
      }))
    );
  }

  await logAdminActivity({
    adminUserId: auth.context.userId,
    action: "product.create",
    entityType: "product",
    entityId: created.id,
    details: { sku: created.sku, name: created.name },
  });

  return NextResponse.json({ product: created }, { status: 201 });
}
