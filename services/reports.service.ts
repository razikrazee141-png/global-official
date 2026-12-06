import type { OrderItemRecord, OrderRecord } from "@/types/database";
import { format, startOfDay, startOfMonth, startOfWeek } from "date-fns";

export interface ReportSummary {
  totalOrders: number;
  onlineOrders: number;
  offlineOrders: number;
  deliveredOrders: number;
  pendingOfflineBalances: number;
  totalRevenue: number;
  dailySales: number;
  weeklySales: number;
  monthlySales: number;
  monthlySeries: Array<{ month: string; revenue: number; orders: number }>;
  statusBreakdown: Array<{ status: string; count: number }>;
  productSales: Array<{ productName: string; quantity: number; revenue: number }>;
  paymentMethodBreakdown: Array<{ method: string; amount: number; count: number }>;
  refundsTotal: number;
}

export function buildSalesReport(params: {
  orders: OrderRecord[];
  items: OrderItemRecord[];
  payments: Array<{ payment_method: string; amount: number; status: string }>;
  refunds: Array<{ amount: number; status: string }>;
  now?: Date;
}): ReportSummary {
  const { orders, items, payments, refunds, now = new Date() } = params;
  const dayStart = startOfDay(now);
  const weekStart = startOfWeek(now, { weekStartsOn: 1 });
  const monthStart = startOfMonth(now);

  let onlineOrders = 0;
  let offlineOrders = 0;
  let deliveredOrders = 0;
  let pendingOfflineBalances = 0;
  let totalRevenue = 0;
  let dailySales = 0;
  let weeklySales = 0;
  let monthlySales = 0;

  const monthlyMap = new Map<string, { revenue: number; orders: number }>();
  const statusMap = new Map<string, number>();

  for (const o of orders) {
    if (o.order_source === "online") onlineOrders += 1;
    else offlineOrders += 1;

    if (o.fulfillment_status === "delivered" || o.order_status === "completed") {
      deliveredOrders += 1;
    }

    if (o.order_source === "offline" && o.order_status !== "cancelled") {
      pendingOfflineBalances += Number(o.balance_due || 0);
    }

    if (o.order_status !== "cancelled") {
      const amt = Number(o.total_amount || 0);
      totalRevenue += amt;
      const created = new Date(o.created_at);
      if (created >= dayStart) dailySales += amt;
      if (created >= weekStart) weeklySales += amt;
      if (created >= monthStart) monthlySales += amt;

      const mKey = format(created, "MMM yyyy");
      const mCur = monthlyMap.get(mKey) || { revenue: 0, orders: 0 };
      mCur.revenue += amt;
      mCur.orders += 1;
      monthlyMap.set(mKey, mCur);
    }

    statusMap.set(o.order_status, (statusMap.get(o.order_status) || 0) + 1);
  }

  const productMap = new Map<string, { quantity: number; revenue: number }>();
  for (const item of items) {
    const cur = productMap.get(item.product_name) || { quantity: 0, revenue: 0 };
    cur.quantity += Number(item.quantity || 0);
    cur.revenue += Number(item.line_total || 0);
    productMap.set(item.product_name, cur);
  }

  const payMethodMap = new Map<string, { amount: number; count: number }>();
  for (const p of payments) {
    if (p.status !== "captured") continue;
    const cur = payMethodMap.get(p.payment_method) || { amount: 0, count: 0 };
    cur.amount += Number(p.amount || 0);
    cur.count += 1;
    payMethodMap.set(p.payment_method, cur);
  }

  const refundsTotal = refunds
    .filter((r) => r.status !== "failed")
    .reduce((acc, r) => acc + Number(r.amount || 0), 0);

  return {
    totalOrders: orders.length,
    onlineOrders,
    offlineOrders,
    deliveredOrders,
    pendingOfflineBalances,
    totalRevenue,
    dailySales,
    weeklySales,
    monthlySales,
    monthlySeries: Array.from(monthlyMap.entries()).map(([month, v]) => ({
      month,
      revenue: v.revenue,
      orders: v.orders,
    })),
    statusBreakdown: Array.from(statusMap.entries()).map(([status, count]) => ({
      status,
      count,
    })),
    productSales: Array.from(productMap.entries())
      .map(([productName, v]) => ({
        productName,
        quantity: v.quantity,
        revenue: v.revenue,
      }))
      .sort((a, b) => b.revenue - a.revenue),
    paymentMethodBreakdown: Array.from(payMethodMap.entries()).map(([method, v]) => ({
      method,
      amount: v.amount,
      count: v.count,
    })),
    refundsTotal,
  };
}

export function ordersToCsv(orders: OrderRecord[]): string {
  const headers = [
    "Order ID",
    "Invoice #",
    "Source",
    "Customer Name",
    "Phone",
    "Order Status",
    "Fulfillment Status",
    "Payment Status",
    "Total Amount",
    "Advance Paid",
    "Balance Due",
    "Created At",
  ];
  const escapeCsv = (val: unknown) => {
    const s = String(val ?? "").replace(/"/g, '""');
    return `"${s}"`;
  };
  const rows = orders.map((o) =>
    [
      o.order_number,
      o.invoice_number,
      o.order_source,
      o.customer_name,
      o.customer_phone,
      o.order_status,
      o.fulfillment_status,
      o.payment_status,
      o.total_amount,
      o.advance_paid,
      o.balance_due,
      o.created_at,
    ]
      .map(escapeCsv)
      .join(",")
  );
  return [headers.map(escapeCsv).join(","), ...rows].join("\n");
}
