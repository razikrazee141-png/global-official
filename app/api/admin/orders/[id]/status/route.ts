import { NextResponse } from "next/server";
import { requireAdminPermission } from "@/lib/auth/permissions";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { updateOrderStatusSchema } from "@/lib/validators/schemas";
import { logAdminActivity, mapStatusChangeToWhatsAppEvent } from "@/services/orders.service";
import { dispatchWhatsAppNotification } from "@/services/whatsapp.service";
import { getPublicEnv } from "@/lib/env";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const body = await request.json().catch(() => null);
  const parsed = updateOrderStatusSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid status update payload" },
      { status: 400 }
    );
  }

  const neededPerm =
    parsed.data.quotationStatus || parsed.data.approvedTotalAmount
      ? "orders.update"
      : "production.update";

  // Allow either orders.update or production.update
  const authPrimary = await requireAdminPermission(neededPerm);
  const auth = authPrimary.ok
    ? authPrimary
    : await requireAdminPermission("orders.update");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id } = await context.params;
  const db = createServiceRoleClient();
  if (!db) {
    return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
  }

  const { data: existing } = await db
    .from("orders")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  const patch: Record<string, unknown> = {};
  if (parsed.data.orderStatus) patch.order_status = parsed.data.orderStatus;
  if (parsed.data.fulfillmentStatus) patch.fulfillment_status = parsed.data.fulfillmentStatus;
  if (parsed.data.estimatedCompletionDate !== undefined) {
    patch.estimated_completion_date = parsed.data.estimatedCompletionDate;
  }
  if (parsed.data.quotationStatus) {
    patch.quotation_status = parsed.data.quotationStatus;
  }
  if (parsed.data.approvedTotalAmount !== undefined) {
    patch.total_amount = parsed.data.approvedTotalAmount;
    patch.balance_due = Math.max(0, parsed.data.approvedTotalAmount - Number(existing.advance_paid || 0));
  }

  const { data: updated, error } = await db
    .from("orders")
    .update(patch)
    .eq("id", id)
    .select("*")
    .single();

  if (error || !updated) {
    return NextResponse.json({ error: error?.message || "Failed to update order" }, { status: 500 });
  }

  if (parsed.data.orderStatus) {
    await db.from("order_status_history").insert({
      order_id: id,
      status_category: "order",
      previous_status: existing.order_status,
      new_status: parsed.data.orderStatus,
      note: parsed.data.note || null,
      is_customer_visible: parsed.data.isCustomerVisible,
      changed_by: auth.context.userId,
    });
  }

  if (parsed.data.fulfillmentStatus) {
    await db.from("order_status_history").insert({
      order_id: id,
      status_category: "fulfillment",
      previous_status: existing.fulfillment_status,
      new_status: parsed.data.fulfillmentStatus,
      note: parsed.data.note || null,
      is_customer_visible: parsed.data.isCustomerVisible,
      changed_by: auth.context.userId,
    });
  }

  await logAdminActivity({
    adminUserId: auth.context.userId,
    action: "order.status_update",
    entityType: "order",
    entityId: id,
    details: patch,
  });

  if (parsed.data.sendWhatsApp) {
    const waEvent = mapStatusChangeToWhatsAppEvent(
      parsed.data.orderStatus,
      parsed.data.fulfillmentStatus
    );
    if (waEvent) {
      await dispatchWhatsAppNotification({
        orderId: id,
        recipientPhone: updated.customer_phone,
        eventKey: waEvent,
        variables: [
          updated.customer_name,
          updated.order_number,
          updated.estimated_completion_date || `${getPublicEnv().appUrl}/track-order`,
        ],
        triggeredBy: auth.context.userId,
      });
    }
  }

  return NextResponse.json({ order: updated });
}
