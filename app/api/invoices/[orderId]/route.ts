import { NextResponse } from "next/server";
import { createServerSupabaseClient, createServiceRoleClient } from "@/lib/supabase/server";
import { getAdminSessionContext } from "@/lib/auth/permissions";
import { getStoreSettings } from "@/services/catalog.service";
import { generateInvoicePdf, type InvoicePaymentRow } from "@/services/invoice.service";
import type { OrderItemRecord, OrderRecord } from "@/types/database";

export async function GET(
  _request: Request,
  context: { params: Promise<{ orderId: string }> }
) {
  const { orderId } = await context.params;
  const supabase = await createServerSupabaseClient();
  const { data: authData } = (await supabase?.auth.getUser()) ?? { data: { user: null } };

  if (!authData.user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  const db = createServiceRoleClient();
  if (!db) {
    return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
  }

  const { data: order } = await db
    .from("orders")
    .select("*")
    .eq("id", orderId)
    .maybeSingle();

  if (!order) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  const isOwner = order.customer_id === authData.user.id;
  if (!isOwner) {
    const adminCtx = await getAdminSessionContext();
    const canGenerate =
      adminCtx &&
      (adminCtx.roleSlug === "super_admin" ||
        adminCtx.permissions.includes("invoices.generate") ||
        adminCtx.permissions.includes("orders.read"));
    if (!canGenerate) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  }

  const [{ data: items }, { data: payments }, { settings }] = await Promise.all([
    db.from("order_items").select("*").eq("order_id", orderId),
    db
      .from("payments")
      .select("payment_method, payment_stage, amount, transaction_reference, gateway_payment_id, paid_at")
      .eq("order_id", orderId)
      .eq("status", "captured"),
    getStoreSettings(),
  ]);

  const pdfBytes = await generateInvoicePdf({
    order: order as OrderRecord,
    items: (items || []) as OrderItemRecord[],
    payments: (payments || []) as InvoicePaymentRow[],
    settings,
  });

  return new NextResponse(Buffer.from(pdfBytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${order.invoice_number || order.order_number}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
