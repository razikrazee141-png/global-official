import { NextResponse } from "next/server";
import { requireAdminPermission } from "@/lib/auth/permissions";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { refundSchema } from "@/lib/validators/schemas";
import { getRazorpayClient } from "@/services/payments.service";
import { dispatchWhatsAppNotification } from "@/services/whatsapp.service";
import { logAdminActivity } from "@/services/orders.service";
import { roundMoney } from "@/services/pricing.service";
import { formatCurrency } from "@/lib/utils";

export async function POST(request: Request) {
  const auth = await requireAdminPermission("payments.refund");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await request.json().catch(() => null);
  const parsed = refundSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid refund payload" }, { status: 400 });
  }

  const db = createServiceRoleClient();
  if (!db) {
    return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
  }

  const [{ data: order }, { data: payment }] = await Promise.all([
    db.from("orders").select("*").eq("id", parsed.data.orderId).maybeSingle(),
    db.from("payments").select("*").eq("id", parsed.data.paymentId).maybeSingle(),
  ]);

  if (!order || !payment) {
    return NextResponse.json({ error: "Order or payment record not found" }, { status: 404 });
  }

  const refundAmount = roundMoney(parsed.data.amount);
  if (refundAmount > Number(payment.amount)) {
    return NextResponse.json({ error: "Refund exceeds payment amount" }, { status: 400 });
  }

  let gatewayRefundId: string | null = null;
  let refundStatus: "initiated" | "processed" = "processed";

  if (payment.payment_source === "online_razorpay" && payment.gateway_payment_id) {
    const rzp = getRazorpayClient();
    if (!rzp) {
      return NextResponse.json(
        { error: "Razorpay credentials are awaiting configuration to issue online refunds." },
        { status: 503 }
      );
    }
    const rzpRefund = await rzp.payments.refund(payment.gateway_payment_id, {
      amount: Math.round(refundAmount * 100),
      notes: { reason: parsed.data.reason, orderNumber: order.order_number },
    });
    gatewayRefundId = rzpRefund.id;
    refundStatus = "initiated";
  }

  const { data: refundRow, error } = await db
    .from("refunds")
    .insert({
      order_id: order.id,
      payment_id: payment.id,
      amount: refundAmount,
      reason: parsed.data.reason,
      status: refundStatus,
      gateway_refund_id: gatewayRefundId,
      processed_by: auth.context.userId,
    })
    .select("*")
    .single();

  if (error || !refundRow) {
    return NextResponse.json({ error: error?.message || "Refund failed" }, { status: 500 });
  }

  const nextPayStatus =
    refundAmount >= Number(order.total_amount) ? "refunded" : "partially_refunded";

  await db
    .from("orders")
    .update({ payment_status: nextPayStatus })
    .eq("id", order.id);

  await logAdminActivity({
    adminUserId: auth.context.userId,
    action: "payment.refund",
    entityType: "refund",
    entityId: refundRow.id,
    details: { orderId: order.id, refundAmount, gatewayRefundId },
  });

  await dispatchWhatsAppNotification({
    orderId: order.id,
    recipientPhone: order.customer_phone,
    eventKey: "refund_confirmation",
    variables: [
      order.customer_name,
      formatCurrency(refundAmount),
      order.order_number,
      gatewayRefundId || refundRow.id.slice(0, 8),
    ],
    triggeredBy: auth.context.userId,
  });

  return NextResponse.json({ refund: refundRow }, { status: 201 });
}
