import { NextResponse } from "next/server";
import { requireAdminPermission } from "@/lib/auth/permissions";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { toStaffOrderView } from "@/lib/orders/staff-state";

export async function GET(request: Request) {
  const auth = await requireAdminPermission("orders.status_only");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const db = createServiceRoleClient();
  if (!db) {
    return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
  }

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim();

  let query = db
    .from("orders")
    .select("id, order_number, order_status, fulfillment_status, payment_status, updated_at")
    .order("created_at", { ascending: false })
    .limit(200);

  if (q) {
    query = query.ilike("order_number", `%${q}%`);
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const orders = (data || []).map((row) => toStaffOrderView(row));
  return NextResponse.json({ orders });
}
