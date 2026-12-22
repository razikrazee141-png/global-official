import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminPermission } from "@/lib/auth/permissions";
import { createServiceRoleClient } from "@/lib/supabase/server";
import {
  getStaffStateDbPatch,
  STAFF_STATE_LABEL_MAP,
  toStaffOrderView,
} from "@/lib/orders/staff-state";
import { logAdminActivity } from "@/services/orders.service";

const updateStaffStateSchema = z.object({
  state: z.enum([
    "order_confirmed",
    "printed",
    "payment_pending",
    "dispatched",
    "delivered",
  ]),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminPermission("orders.status_only");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await request.json().catch(() => null);
  const parsed = updateStaffStateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid order state. Choose one of the allowed statuses." },
      { status: 400 }
    );
  }

  const { id } = await context.params;
  const db = createServiceRoleClient();
  if (!db) {
    return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
  }

  const { data: existing } = await db
    .from("orders")
    .select("id, order_number, order_status, fulfillment_status, payment_status")
    .eq("id", id)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  const patch = getStaffStateDbPatch(parsed.data.state);
  const label = STAFF_STATE_LABEL_MAP[parsed.data.state];

  const { data: updated, error } = await db
    .from("orders")
    .update(patch)
    .eq("id", id)
    .select("id, order_number, order_status, fulfillment_status, payment_status, updated_at")
    .single();

  if (error || !updated) {
    return NextResponse.json(
      { error: error?.message || "Failed to update order status" },
      { status: 500 }
    );
  }

  if (patch.order_status && patch.order_status !== existing.order_status) {
    await db.from("order_status_history").insert({
      order_id: id,
      status_category: "order",
      previous_status: existing.order_status,
      new_status: patch.order_status,
      note: `Status updated to ${label}`,
      is_customer_visible: true,
      changed_by: auth.context.userId,
    });
  }

  if (patch.fulfillment_status && patch.fulfillment_status !== existing.fulfillment_status) {
    await db.from("order_status_history").insert({
      order_id: id,
      status_category: "fulfillment",
      previous_status: existing.fulfillment_status,
      new_status: patch.fulfillment_status,
      note: `Status updated to ${label}`,
      is_customer_visible: true,
      changed_by: auth.context.userId,
    });
  }

  if (patch.payment_status && patch.payment_status !== existing.payment_status) {
    await db.from("order_status_history").insert({
      order_id: id,
      status_category: "payment",
      previous_status: existing.payment_status,
      new_status: patch.payment_status,
      note: `Status updated to ${label}`,
      is_customer_visible: true,
      changed_by: auth.context.userId,
    });
  }

  await logAdminActivity({
    adminUserId: auth.context.userId,
    action: "order.staff_status_update",
    entityType: "order",
    entityId: id,
    details: { staff_state: parsed.data.state, label, patch },
  });

  return NextResponse.json({ order: toStaffOrderView(updated) });
}
