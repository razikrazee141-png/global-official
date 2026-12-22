import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { requireAdminPermission } from "@/lib/auth/permissions";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { categoryUpsertSchema } from "@/lib/validators/schemas";
import { resolveUniqueSlug } from "@/lib/catalog/slug";
import { logAdminActivity } from "@/services/orders.service";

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

  const { data: categories, error } = await db
    .from("categories")
    .select("*")
    .order("display_order", { ascending: true })
    .order("name", { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ categories: categories || [] });
}

export async function POST(request: Request) {
  const auth = await requireAdminPermission("products.manage");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await request.json().catch(() => null);
  const parsed = categoryUpsertSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid category payload" },
      { status: 400 }
    );
  }

  const db = createServiceRoleClient();
  if (!db) {
    return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
  }

  const { data: existingRows } = await db
    .from("categories")
    .select("slug, display_order");

  const existingSlugs = new Set((existingRows || []).map((r) => r.slug));
  const slug = resolveUniqueSlug(parsed.data.slug || parsed.data.name, existingSlugs);
  const nextOrder =
    (existingRows || []).reduce((max, r) => Math.max(max, r.display_order || 0), 0) + 1;

  const { data: category, error } = await db
    .from("categories")
    .insert({
      name: parsed.data.name,
      slug,
      description: parsed.data.description || null,
      image_url: parsed.data.image_url || null,
      display_order: nextOrder,
      is_active: true,
    })
    .select("*")
    .single();

  if (error || !category) {
    return NextResponse.json(
      { error: error?.message || "Failed to create category" },
      { status: 500 }
    );
  }

  await logAdminActivity({
    adminUserId: auth.context.userId,
    action: "category.create",
    entityType: "category",
    entityId: category.id,
    details: { name: category.name, slug: category.slug },
  });

  revalidatePath("/");
  revalidatePath("/categories");
  revalidatePath("/products");
  revalidatePath("/admin/products");

  return NextResponse.json({ category }, { status: 201 });
}

export async function DELETE(request: Request) {
  const auth = await requireAdminPermission("products.manage");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Category id is required" }, { status: 400 });
  }

  const db = createServiceRoleClient();
  if (!db) {
    return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
  }

  const { error } = await db.from("categories").delete().eq("id", id);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  await logAdminActivity({
    adminUserId: auth.context.userId,
    action: "category.delete",
    entityType: "category",
    entityId: id,
  });

  revalidatePath("/");
  revalidatePath("/categories");
  revalidatePath("/products");
  revalidatePath("/admin/products");

  return NextResponse.json({ deleted: true });
}
