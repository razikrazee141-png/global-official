import { NextResponse } from "next/server";
import { z } from "zod";
import { createServerSupabaseClient, createServiceRoleClient } from "@/lib/supabase/server";
import { isSupabaseAdminConfigured } from "@/lib/env";

const syncCartSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().uuid(),
        quantity: z.number().int().min(1).max(50000),
        customization: z.record(z.unknown()).optional(),
      })
    )
    .max(50),
});

export async function GET() {
  if (!isSupabaseAdminConfigured()) {
    return NextResponse.json({ items: [] });
  }

  const supabase = await createServerSupabaseClient();
  const { data: authData } = (await supabase?.auth.getUser()) ?? { data: { user: null } };
  if (!authData.user) {
    return NextResponse.json({ items: [], unauthenticated: true });
  }

  const db = createServiceRoleClient()!;
  const { data: cart } = await db
    .from("carts")
    .select("id")
    .eq("user_id", authData.user.id)
    .maybeSingle();

  if (!cart) {
    return NextResponse.json({ items: [] });
  }

  const { data: rows } = await db
    .from("cart_items")
    .select(
      "id, product_id, quantity, customization_data, product:products(id, name, slug, sku, product_type, base_price, requires_quotation, min_quantity, max_quantity, is_active, is_archived, product_images(storage_path, is_primary, sort_order))"
    )
    .eq("cart_id", cart.id);

  const items = (rows || [])
    .filter((r) => {
      const p = Array.isArray(r.product) ? r.product[0] : r.product;
      return p && p.is_active && !p.is_archived;
    })
    .map((r) => {
      const p = (Array.isArray(r.product) ? r.product[0] : r.product)!;
      const imgs = Array.isArray(p.product_images)
        ? [...p.product_images].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
        : [];
      const thumb =
        imgs.find((i) => i.is_primary)?.storage_path ||
        imgs[0]?.storage_path ||
        "/images/keychains-hero.jpg";

      return {
        id: r.id,
        productId: p.id,
        productName: p.name,
        productSlug: p.slug,
        sku: p.sku,
        productType: p.product_type,
        unitPrice: Number(p.base_price),
        requiresQuotation: Boolean(p.requires_quotation),
        minQuantity: p.min_quantity,
        maxQuantity: p.max_quantity,
        quantity: r.quantity,
        imageUrl: thumb,
        customization:
          r.customization_data && Object.keys(r.customization_data).length > 0
            ? r.customization_data
            : undefined,
      };
    });

  return NextResponse.json({ items });
}

export async function PUT(request: Request) {
  if (!isSupabaseAdminConfigured()) {
    return NextResponse.json({ ok: false });
  }

  const supabase = await createServerSupabaseClient();
  const { data: authData } = (await supabase?.auth.getUser()) ?? { data: { user: null } };
  if (!authData.user) {
    return NextResponse.json({ ok: false, unauthenticated: true });
  }

  const body = await request.json().catch(() => null);
  const parsed = syncCartSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid cart sync payload" }, { status: 400 });
  }

  const db = createServiceRoleClient()!;

  // Ensure profile exists for FK if user signed in via auth
  await db.from("profiles").upsert(
    {
      id: authData.user.id,
      full_name:
        (authData.user.user_metadata?.full_name as string) ||
        authData.user.email ||
        "Customer",
      email: authData.user.email ?? null,
    },
    { onConflict: "id" }
  );

  let { data: cart } = await db
    .from("carts")
    .select("id")
    .eq("user_id", authData.user.id)
    .maybeSingle();

  if (!cart) {
    const { data: createdCart } = await db
      .from("carts")
      .insert({ user_id: authData.user.id })
      .select("id")
      .single();
    cart = createdCart;
  }

  if (!cart) {
    return NextResponse.json({ error: "Could not initialize cart" }, { status: 500 });
  }

  await db.from("cart_items").delete().eq("cart_id", cart.id);

  if (parsed.data.items.length > 0) {
    await db.from("cart_items").insert(
      parsed.data.items.map((item) => ({
        cart_id: cart!.id,
        product_id: item.productId,
        quantity: item.quantity,
        customization_data: item.customization || {},
      }))
    );
  }

  return NextResponse.json({ ok: true });
}
