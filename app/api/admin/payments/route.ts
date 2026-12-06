import { NextResponse } from "next/server";
import { requireAdminPermission } from "@/lib/auth/permissions";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { recordPaymentSchema } from "@/lib/validators/schemas";
import { logAdminActivity } from "@/services/orders.service";
import { roundMoney } from "@/services/pricing.service";
import { dispatchWhatsAppNotification } from "@/services/whatsapp.service";
import { formatCurrency } from "@/lib/utils";

export async function GET() {
  const auth = await requireAdminPermission("payments.read");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const db = createServiceRoleClient();
  if (!db) {
    return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
  }

  const [{ data: payments }, { data: refunds }] = await Promise.all([
    db
      .from("payments")
      .select("*, order:orders(order_number, customer_name, order_source, total_amount, balance_due)")
      .order("created_at", { ascending: false })
      .limit(150),
    db
      .from("refunds")
      .select("*, order:orders(order_number, customer_name)")
      .order("created_at", { ascending: false })
      .limit(100),
  ]);

  return NextResponse.json({ payments: payments || [], refunds: refunds || [] });
}

export async function POST(request: Request) {
  const auth = await requireAdminPermission("payments.manage");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await request.json().catch(() => null);
  const parsed = recordPaymentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid payment entry" },
      { status: 400 }
    );
  }

  const db = createServiceRoleClient();
  if (!db) {
    return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
  }

  const { data: order } = await db
    .from("orders")
    .select("*")
    .eq("id", parsed.data.orderId)
    .maybeSingle();

  if (!order) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  const amount = roundMoney(parsed.data.amount);
  const { data: payment, error: payErr } = await db
    .from("payments")
    .insert({
      order_id: order.id,
      payment_source: "offline_manual",
      payment_method: parsed.data.paymentMethod,
      payment_stage: parsed.data.paymentStage,
      amount,
      status: "captured",
      transaction_reference: parsed.data.transactionReference || null,
      recorded_by: auth.context.userId,
      notes: parsed.data.notes || null,
      paid_at: new Date().toISOString(),
    })
    .select("*")
    .single();

  if (payErr || !payment) {
    return NextResponse.json({ error: payErr?.message || "Failed to record payment" }, { status: 500 });
  }

  const newAdvancePaid = roundMoney(Number(order.advance_paid || 0) + amount);
  const newBalanceDue = roundMoney(Math.max(0, Number(order.total_amount || 0) - newAdvancePaid));
  const nextPaymentStatus = newBalanceDue <= 0 ? "paid" : "processing";

  await db
    .from("orders")
    .update({
      advance_paid: newAdvancePaid,
      balance_due: newBalanceDue,
      payment_status: nextPaymentStatus,
    })
    .eq("id", order.id);

  await db.from("order_status_history").insert({
    order_id: order.id,
    status_category: "payment",
    previous_status: order.payment_status,
    new_status: nextPaymentStatus,
    note: `Recorded ${parsed.data.paymentMethod.toUpperCase()} payment of ${formatCurrency(amount)}.`,
    is_customer_visible: true,
    changed_by: auth.context.userId,
  });

  await logAdminActivity({
    adminUserId: auth.context.userId,
    action: "payment.record_manual",
    entityType: "payment",
    entityId: payment.id,
    details: { orderId: order.id, orderNumber: order.order_number, amount, method: parsed.data.paymentMethod },
  });

  if (parsed.data.paymentStage === "advance") {
    await dispatchWhatsAppNotification({
      orderId: order.id,
      recipientPhone: order.customer_phone,
      eventKey: "advance_payment_received",
      variables: [order.customer_name, formatCurrency(amount), order.order_number],
      triggeredBy: auth.context.userId,
    });
  }

  return NextResponse.json({ payment, newAdvancePaid, newBalanceDue }, { status: 201 });
}
