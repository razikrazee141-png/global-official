import { NextResponse } from "next/server";
import { requireAdminPermission } from "@/lib/auth/permissions";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { offlineOrderSchema } from "@/lib/validators/schemas";
import { logAdminActivity } from "@/services/orders.service";
import { roundMoney } from "@/services/pricing.service";
import { dispatchWhatsAppNotification } from "@/services/whatsapp.service";
import { getPublicEnv } from "@/lib/env";

export async function GET(request: Request) {
  const auth = await requireAdminPermission("orders.read");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  if (auth.context.roleSlug === "order_status_staff") {
    return NextResponse.json(
      { error: "Access restricted to order status endpoint only." },
      { status: 403 }
    );
  }

  const db = createServiceRoleClient();
  if (!db) {
    return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
  }

  const { searchParams } = new URL(request.url);
  const source = searchParams.get("source");
  const status = searchParams.get("status");
  const payment = searchParams.get("payment");
  const q = searchParams.get("q")?.trim();

  let query = db
    .from("orders")
    .select("*, order_items(*)")
    .order("created_at", { ascending: false })
    .limit(200);

  if (source === "online" || source === "offline") {
    query = query.eq("order_source", source);
  }
  if (status) {
    query = query.eq("order_status", status);
  }
  if (payment) {
    query = query.eq("payment_status", payment);
  }
  if (q) {
    query = query.or(
      `order_number.ilike.%${q}%,customer_name.ilike.%${q}%,customer_phone.ilike.%${q}%`
    );
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ orders: data || [] });
}

export async function POST(request: Request) {
  const auth = await requireAdminPermission("orders.create_offline");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await request.json().catch(() => null);
  const parsed = offlineOrderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid offline order details." },
      { status: 400 }
    );
  }

  const db = createServiceRoleClient();
  if (!db) {
    return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
  }

  const d = parsed.data;
  const subtotal = roundMoney(
    d.items.reduce((sum, item) => sum + roundMoney(item.unitPrice * item.quantity), 0)
  );
  const totalAmount = roundMoney(
    Math.max(0, subtotal - d.discountAmount + d.deliveryCharge + d.taxAmount)
  );
  const advancePaid = roundMoney(Math.min(totalAmount, d.advancePaid));
  const balanceDue = roundMoney(Math.max(0, totalAmount - advancePaid));

  const paymentStatus =
    advancePaid >= totalAmount && totalAmount > 0
      ? "paid"
      : advancePaid > 0
      ? "processing"
      : "pending";

  const { data: order, error: orderErr } = await db
    .from("orders")
    .insert({
      customer_id: d.customerId || null,
      order_source: "offline",
      customer_name: d.customerName,
      customer_email: d.customerEmail || null,
      customer_phone: d.customerPhone,
      business_name: d.businessName || null,
      shipping_address: d.shippingAddress || {},
      order_status: "confirmed",
      fulfillment_status: "pending",
      payment_status: paymentStatus,
      quotation_required: false,
      quotation_status: "not_required",
      subtotal_amount: subtotal,
      discount_amount: roundMoney(d.discountAmount),
      delivery_charge: roundMoney(d.deliveryCharge),
      tax_amount: roundMoney(d.taxAmount),
      total_amount: totalAmount,
      advance_paid: advancePaid,
      balance_due: balanceDue,
      estimated_completion_date: d.estimatedCompletionDate || null,
      customer_notes: d.customerNotes || null,
      internal_notes: d.internalNotes || null,
      created_by_admin_id: auth.context.userId,
    })
    .select("*")
    .single();

  if (orderErr || !order) {
    return NextResponse.json(
      { error: orderErr?.message || "Failed to create offline order." },
      { status: 500 }
    );
  }

  await db.from("order_items").insert(
    d.items.map((item) => ({
      order_id: order.id,
      product_id: item.productId || null,
      product_name: item.productName,
      sku: item.sku || null,
      product_type: item.productType,
      quantity: item.quantity,
      unit_price: roundMoney(item.unitPrice),
      line_total: roundMoney(item.unitPrice * item.quantity),
      customization_data: item.customization || {},
    }))
  );

  if (advancePaid > 0) {
    await db.from("payments").insert({
      order_id: order.id,
      payment_source: "offline_manual",
      payment_method: d.paymentMethod,
      payment_stage: advancePaid >= totalAmount ? "full" : "advance",
      amount: advancePaid,
      status: "captured",
      transaction_reference: d.transactionReference || null,
      recorded_by: auth.context.userId,
      paid_at: new Date().toISOString(),
    });
  }

  await db.from("order_status_history").insert({
    order_id: order.id,
    status_category: "order",
    previous_status: null,
    new_status: "confirmed",
    note: "Offline order created via Admin Order Desk.",
    is_customer_visible: true,
    changed_by: auth.context.userId,
  });

  await logAdminActivity({
    adminUserId: auth.context.userId,
    action: "order.create_offline",
    entityType: "order",
    entityId: order.id,
    details: { orderNumber: order.order_number, totalAmount, advancePaid },
  });

  await dispatchWhatsAppNotification({
    orderId: order.id,
    recipientPhone: order.customer_phone,
    eventKey: "order_confirmed",
    variables: [order.customer_name, order.order_number, `${getPublicEnv().appUrl}/track-order`],
    triggeredBy: auth.context.userId,
  });

  return NextResponse.json({ order }, { status: 201 });
}
