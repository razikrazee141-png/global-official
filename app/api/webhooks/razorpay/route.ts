import { NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { verifyRazorpayWebhookSignature } from "@/services/payments.service";
import { dispatchWhatsAppNotification } from "@/services/whatsapp.service";
import { getPublicEnv } from "@/lib/env";

export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-razorpay-signature");

  const valid = verifyRazorpayWebhookSignature({ rawBody, signatureHeader: signature });
  if (!valid) {
    return NextResponse.json({ error: "Invalid webhook signature" }, { status: 401 });
  }

  const event = JSON.parse(rawBody) as {
    event: string;
    payload?: {
      payment?: {
        entity?: {
          id: string;
          order_id: string;
          amount: number;
          status: string;
        };
      };
    };
  };

  const eventId =
    request.headers.get("x-razorpay-event-id") ||
    `${event.event}_${event.payload?.payment?.entity?.id || Date.now()}`;

  const db = createServiceRoleClient();
  if (!db) {
    return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
  }

  // Idempotency protection via unique event_id
  const { data: existingEvent } = await db
    .from("payment_events")
    .select("id, processed")
    .eq("event_id", eventId)
    .maybeSingle();

  if (existingEvent) {
    return NextResponse.json({ received: true, duplicate: true });
  }

  await db.from("payment_events").insert({
    provider: "razorpay",
    event_id: eventId,
    event_type: event.event,
    payload: event,
    processed: false,
  });

  const paymentEntity = event.payload?.payment?.entity;
  if (paymentEntity?.order_id) {
    const { data: order } = await db
      .from("orders")
      .select("*")
      .eq("razorpay_order_id", paymentEntity.order_id)
      .maybeSingle();

    if (order) {
      if (event.event === "payment.captured") {
        await db.from("payments").upsert(
          {
            order_id: order.id,
            payment_source: "online_razorpay",
            payment_method: "razorpay",
            payment_stage: "full",
            amount: paymentEntity.amount / 100,
            status: "captured",
            gateway_order_id: paymentEntity.order_id,
            gateway_payment_id: paymentEntity.id,
            transaction_reference: paymentEntity.id,
            paid_at: new Date().toISOString(),
          },
          { onConflict: "gateway_payment_id" }
        );

        if (order.payment_status !== "paid") {
          await db
            .from("orders")
            .update({
              payment_status: "paid",
              order_status: order.order_status === "pending_confirmation" ? "confirmed" : order.order_status,
              advance_paid: order.total_amount,
              balance_due: 0,
            })
            .eq("id", order.id);

          await db.from("order_status_history").insert({
            order_id: order.id,
            status_category: "payment",
            previous_status: order.payment_status,
            new_status: "paid",
            note: `Reconciled via Razorpay webhook (${paymentEntity.id}).`,
            is_customer_visible: true,
          });

          await dispatchWhatsAppNotification({
            orderId: order.id,
            recipientPhone: order.customer_phone,
            eventKey: "order_confirmed",
            variables: [order.customer_name, order.order_number, `${getPublicEnv().appUrl}/track-order`],
          });
        }
      } else if (event.event === "payment.failed") {
        await db
          .from("orders")
          .update({ payment_status: "failed" })
          .eq("id", order.id);
      }
    }
  }

  await db.from("payment_events").update({ processed: true }).eq("event_id", eventId);
  return NextResponse.json({ received: true });
}
