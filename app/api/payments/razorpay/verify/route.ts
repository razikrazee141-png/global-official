import { NextResponse } from "next/server";
import { z } from "zod";
import { createServerSupabaseClient, createServiceRoleClient } from "@/lib/supabase/server";
import { verifyRazorpayPaymentSignature } from "@/services/payments.service";
import { dispatchWhatsAppNotification } from "@/services/whatsapp.service";
import { getPublicEnv } from "@/lib/env";

const verifySchema = z.object({
  orderId: z.string().uuid(),
  razorpayOrderId: z.string().min(5),
  razorpayPaymentId: z.string().min(5),
  razorpaySignature: z.string().min(10),
});

export async function POST(request: Request) {
  const supabase = await createServerSupabaseClient();
  const { data: authData } = (await supabase?.auth.getUser()) ?? { data: { user: null } };
  if (!authData.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = verifySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payment verification payload" }, { status: 400 });
  }

  const db = createServiceRoleClient();
  if (!db) {
    return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
  }

  const { data: order } = await db
    .from("orders")
    .select("*")
    .eq("id", parsed.data.orderId)
    .eq("customer_id", authData.user.id)
    .maybeSingle();

  if (!order) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  if (order.razorpay_order_id !== parsed.data.razorpayOrderId) {
    return NextResponse.json({ error: "Razorpay order ID mismatch" }, { status: 400 });
  }

  if (order.quotation_required && order.quotation_status !== "approved") {
    return NextResponse.json(
      { error: "Cannot record payment against an unapproved quotation." },
      { status: 400 }
    );
  }

  const valid = verifyRazorpayPaymentSignature({
    razorpayOrderId: parsed.data.razorpayOrderId,
    razorpayPaymentId: parsed.data.razorpayPaymentId,
    razorpaySignature: parsed.data.razorpaySignature,
  });

  if (!valid) {
    await db.from("payments").insert({
      order_id: order.id,
      payment_source: "online_razorpay",
      payment_method: "razorpay",
      payment_stage: "full",
      amount: order.total_amount,
      status: "failed",
      gateway_order_id: parsed.data.razorpayOrderId,
      gateway_payment_id: parsed.data.razorpayPaymentId,
      notes: "Razorpay signature verification failed",
    });
    return NextResponse.json({ verified: false, error: "Invalid payment signature" }, { status: 400 });
  }

  // Idempotent payment record save
  await db.from("payments").upsert(
    {
      order_id: order.id,
      payment_source: "online_razorpay",
      payment_method: "razorpay",
      payment_stage: "full",
      amount: order.total_amount,
      status: "captured",
      gateway_order_id: parsed.data.razorpayOrderId,
      gateway_payment_id: parsed.data.razorpayPaymentId,
      gateway_signature: parsed.data.razorpaySignature,
      transaction_reference: parsed.data.razorpayPaymentId,
      paid_at: new Date().toISOString(),
    },
    { onConflict: "gateway_payment_id" }
  );

  await db
    .from("orders")
    .update({
      payment_status: "paid",
      order_status: "confirmed",
      advance_paid: order.total_amount,
      balance_due: 0,
    })
    .eq("id", order.id);

  await db.from("order_status_history").insert({
    order_id: order.id,
    status_category: "order",
    previous_status: order.order_status,
    new_status: "confirmed",
    note: `Online payment captured (${parsed.data.razorpayPaymentId}).`,
    is_customer_visible: true,
    changed_by: authData.user.id,
  });

  const trackingUrl = `${getPublicEnv().appUrl}/track-order`;
  await dispatchWhatsAppNotification({
    orderId: order.id,
    recipientPhone: order.customer_phone,
    eventKey: "order_confirmed",
    variables: [order.customer_name, order.order_number, trackingUrl],
    triggeredBy: authData.user.id,
  });

  return NextResponse.json({
    verified: true,
    orderNumber: order.order_number,
  });
}
