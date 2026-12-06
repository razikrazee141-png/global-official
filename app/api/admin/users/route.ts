import { NextResponse } from "next/server";
import { requireAdminPermission } from "@/lib/auth/permissions";
import { createServiceRoleClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const authPrimary = await requireAdminPermission("admins.manage");
  const auth = authPrimary.ok ? authPrimary : await requireAdminPermission("orders.read");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const db = createServiceRoleClient();
  if (!db) {
    return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
  }

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim();
  const role = searchParams.get("role");

  let query = db
    .from("users")
    .select("*")
    .order("last_sign_in_at", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false })
    .limit(300);

  if (role && role !== "all") {
    query = query.eq("role", role);
  }
  if (q) {
    query = query.or(`full_name.ilike.%${q}%,email.ilike.%${q}%,phone.ilike.%${q}%,business_name.ilike.%${q}%`);
  }

  const [{ data: users, error }, { data: orders }] = await Promise.all([
    query,
    db.from("orders").select("customer_id").not("customer_id", "is", null),
  ]);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const orderCounts = new Map<string, number>();
  for (const o of orders || []) {
    if (o.customer_id) {
      orderCounts.set(o.customer_id, (orderCounts.get(o.customer_id) || 0) + 1);
    }
  }

  const enriched = (users || []).map((u) => ({
    ...u,
    order_count: orderCounts.get(u.id) || 0,
  }));

  return NextResponse.json({ users: enriched });
}
