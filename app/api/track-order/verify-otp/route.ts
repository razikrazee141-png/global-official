import { NextResponse } from "next/server";
import { z } from "zod";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { trackOrderVerifyOtpSchema } from "@/lib/validators/schemas";
import { verifyTrackingOtpChallenge } from "@/services/orders.service";
import { normalizePhone } from "@/lib/utils";

const schema = trackOrderVerifyOtpSchema.extend({
  challengeToken: z.string().min(10),
});

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid verification input." },
      { status: 400 }
    );
  }

  const valid = verifyTrackingOtpChallenge({
    orderNumber: parsed.data.orderNumber,
    phone: parsed.data.phone,
    otp: parsed.data.otp,
    challengeToken: parsed.data.challengeToken,
  });

  if (!valid) {
    return NextResponse.json({ error: "Invalid or expired OTP." }, { status: 401 });
  }

  const db = createServiceRoleClient();
  if (!db) {
    return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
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
    return NextResponse.json({ error: "Order mismatch." }, { status: 404 });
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
