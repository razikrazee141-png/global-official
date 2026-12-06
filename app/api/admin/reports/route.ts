import { NextResponse } from "next/server";
import { requireAdminPermission } from "@/lib/auth/permissions";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { buildSalesReport, ordersToCsv } from "@/services/reports.service";
import type { OrderItemRecord, OrderRecord } from "@/types/database";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const format = searchParams.get("format");
  const from = searchParams.get("from");
  const to = searchParams.get("to");

  const auth = await requireAdminPermission(
    format === "csv" ? "reports.export" : "reports.view"
  );
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const db = createServiceRoleClient();
  if (!db) {
    return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
  }

  let orderQuery = db.from("orders").select("*").order("created_at", { ascending: false });
  if (from) orderQuery = orderQuery.gte("created_at", `${from}T00:00:00Z`);
  if (to) orderQuery = orderQuery.lte("created_at", `${to}T23:59:59Z`);

  const [{ data: orders }, { data: items }, { data: payments }, { data: refunds }] =
    await Promise.all([
      orderQuery,
      db.from("order_items").select("*"),
      db.from("payments").select("payment_method, amount, status"),
      db.from("refunds").select("amount, status"),
    ]);

  const orderList = (orders || []) as OrderRecord[];

  if (format === "csv") {
    const csv = ordersToCsv(orderList);
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="global-creations-orders-report.csv"`,
      },
    });
  }

  const summary = buildSalesReport({
    orders: orderList,
    items: (items || []) as OrderItemRecord[],
    payments: (payments || []) as Array<{ payment_method: string; amount: number; status: string }>,
    refunds: (refunds || []) as Array<{ amount: number; status: string }>,
  });

  return NextResponse.json({ summary });
}
