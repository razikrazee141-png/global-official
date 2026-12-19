import { NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { trackOrderRequestOtpSchema } from "@/lib/validators/schemas";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { normalizePhone } from "@/lib/utils";

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const limit = checkRateLimit(`track-order:${ip}`, 20, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many tracking requests. Please wait a minute and try again." },
      { status: 429 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = trackOrderRequestOtpSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid Order ID or mobile number." },
      { status: 400 }
    );
  }

  const db = createServiceRoleClient();
  if (!db) {
    return NextResponse.json(
      { error: "Supabase database credentials are awaiting configuration in .env.local." },
      { status: 503 }
    );
  }

  // Strictly select ONLY public customer-safe columns (NEVER expose internal_notes!)
  const { data: order } = await db
    .from("orders")
    .select(
      "id, order_number, created_at, order_status, fulfillment_status, payment_status, total_amount, advance_paid, balance_due, estimated_completion_date, shipping_address, customer_phone"
    )
    .eq("order_number", parsed.data.orderNumber.toUpperCase())
    .maybeSingle();

  if (!order || normalizePhone(order.customer_phone) !== normalizePhone(parsed.data.phone)) {
    return NextResponse.json(
      { error: "No matching order found for that Order ID and mobile number." },
      { status: 404 }
    );
  }

  const [{ data: items }, { data: history }, { data: media }, { data: delivery }] = await Promise.all([
    db.from("order_items").select("id, product_name, quantity, product_type").eq("order_id", order.id),
    db
      .from("order_status_history")
      .select("id, new_status, note, created_at")
      .eq("order_id", order.id)
      .eq("is_customer_visible", true)
      .order("created_at", { ascending: false }),
    db
      .from("order_media")
      .select("id, media_type, caption, storage_bucket, storage_path")
      .eq("order_id", order.id)
      .eq("is_customer_visible", true),
    db
      .from("delivery_records")
      .select("carrier_name, tracking_number, tracking_url")
      .eq("order_id", order.id)
      .maybeSingle(),
  ]);

  const signedMedia = await Promise.all(
    (media || []).map(async (m) => {
      const { data } = await db.storage.from(m.storage_bucket).createSignedUrl(m.storage_path, 3600);
      return {
        id: m.id,
        media_type: m.media_type,
        caption: m.caption,
        signedUrl: data?.signedUrl || "",
      };
    })
  );

  return NextResponse.json({
    order: {
      order_number: order.order_number,
      created_at: order.created_at,
      order_status: order.order_status,
      fulfillment_status: order.fulfillment_status,
      payment_status: order.payment_status,
      total_amount: order.total_amount,
      advance_paid: order.advance_paid,
      balance_due: order.balance_due,
      estimated_completion_date: order.estimated_completion_date,
      shipping_address: order.shipping_address,
    },
    items: items || [],
    history: history || [],
    media: signedMedia.filter((m) => Boolean(m.signedUrl)),
    delivery: delivery || null,
  });
}
