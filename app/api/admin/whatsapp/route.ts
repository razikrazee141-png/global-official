import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminPermission } from "@/lib/auth/permissions";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { dispatchWhatsAppNotification, type WhatsAppEventKey } from "@/services/whatsapp.service";
import { logAdminActivity } from "@/services/orders.service";

const manualSendSchema = z.object({
  orderId: z.string().uuid().optional(),
  recipientPhone: z.string().min(10),
  eventKey: z.enum([
    "order_confirmed",
    "design_received",
    "design_approval_required",
    "advance_payment_received",
    "production_started",
    "product_ready",
    "balance_payment_reminder",
    "order_shipped",
    "order_delivered",
    "refund_confirmation",
  ]),
  variables: z.array(z.string()).default([]),
  retryLogId: z.string().uuid().optional(),
});

const templateUpdateSchema = z.object({
  id: z.string().uuid(),
  template_name: z.string().min(2),
  body_preview: z.string().min(5),
  is_enabled: z.boolean(),
});

export async function GET() {
  const auth = await requireAdminPermission("whatsapp.send");
  const fallback = auth.ok ? auth : await requireAdminPermission("orders.read");
  if (!fallback.ok) {
    return NextResponse.json({ error: fallback.error }, { status: fallback.status });
  }

  const db = createServiceRoleClient();
  if (!db) {
    return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
  }

  const [{ data: logs }, { data: templates }] = await Promise.all([
    db.from("whatsapp_logs").select("*").order("created_at", { ascending: false }).limit(100),
    db.from("notification_templates").select("*").order("event_key", { ascending: true }),
  ]);

  return NextResponse.json({ logs: logs || [], templates: templates || [] });
}

export async function POST(request: Request) {
  const auth = await requireAdminPermission("whatsapp.send");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await request.json().catch(() => null);
  const parsed = manualSendSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid WhatsApp request" }, { status: 400 });
  }

  let retryCount = 0;
  if (parsed.data.retryLogId) {
    const db = createServiceRoleClient();
    const { data: prev } = (await db
      ?.from("whatsapp_logs")
      .select("retry_count")
      .eq("id", parsed.data.retryLogId)
      .maybeSingle()) ?? { data: null };
    retryCount = (prev?.retry_count ?? 0) + 1;
  }

  const result = await dispatchWhatsAppNotification({
    orderId: parsed.data.orderId,
    recipientPhone: parsed.data.recipientPhone,
    eventKey: parsed.data.eventKey as WhatsAppEventKey,
    variables: parsed.data.variables,
    triggeredBy: auth.context.userId,
    retryCount,
  });

  await logAdminActivity({
    adminUserId: auth.context.userId,
    action: "whatsapp.dispatch",
    entityType: "whatsapp",
    entityId: parsed.data.orderId ?? null,
    details: { eventKey: parsed.data.eventKey, status: result.status },
  });

  return NextResponse.json(result);
}

export async function PATCH(request: Request) {
  const auth = await requireAdminPermission("whatsapp.manage");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await request.json().catch(() => null);
  const parsed = templateUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid template update payload" }, { status: 400 });
  }

  const db = createServiceRoleClient();
  if (!db) {
    return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
  }

  const { data, error } = await db
    .from("notification_templates")
    .update({
      template_name: parsed.data.template_name,
      body_preview: parsed.data.body_preview,
      is_enabled: parsed.data.is_enabled,
    })
    .eq("id", parsed.data.id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ template: data });
}
