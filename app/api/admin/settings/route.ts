import { NextResponse } from "next/server";
import { requireAdminPermission } from "@/lib/auth/permissions";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { getStoreSettings } from "@/services/catalog.service";
import { logAdminActivity } from "@/services/orders.service";

export async function GET() {
  const auth = await requireAdminPermission("settings.manage");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const res = await getStoreSettings();
  return NextResponse.json(res);
}

export async function PUT(request: Request) {
  const auth = await requireAdminPermission("settings.manage");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) {
    return NextResponse.json({ error: "Invalid settings payload" }, { status: 400 });
  }

  const db = createServiceRoleClient();
  if (!db) {
    return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
  }

  // Only allow explicit non-secret configuration fields (secrets belong strictly in env vars!)
  const allowedFields = {
    business_name: body.business_name,
    tagline: body.tagline,
    contact_phone: body.contact_phone,
    whatsapp_number: body.whatsapp_number,
    business_email: body.business_email,
    address: body.address,
    social_links: body.social_links,
    default_delivery_charge: body.default_delivery_charge,
    free_delivery_threshold: body.free_delivery_threshold,
    tax_percentage: body.tax_percentage,
    default_min_order_qty: body.default_min_order_qty,
    max_upload_size_mb: body.max_upload_size_mb,
    order_processing_config: body.order_processing_config,
    whatsapp_config: body.whatsapp_config,
    payment_config: body.payment_config,
  };

  const { data, error } = await db
    .from("store_settings")
    .update(allowedFields)
    .eq("id", 1)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  await logAdminActivity({
    adminUserId: auth.context.userId,
    action: "settings.update",
    entityType: "store_settings",
    entityId: "1",
  });

  return NextResponse.json({ settings: data });
}
