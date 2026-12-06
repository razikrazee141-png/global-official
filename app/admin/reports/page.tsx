"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { formatCurrency } from "@/lib/utils";
import type { ReportSummary } from "@/services/reports.service";

export default function AdminReportsPage() {
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [summary, setSummary] = useState<ReportSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadReports = async () => {
    setError(null);
    const sp = new URLSearchParams();
    if (fromDate) sp.set("from", fromDate);
    if (toDate) sp.set("to", toDate);
    const res = await fetch(`/api/admin/reports?${sp.toString()}`);
    const data = (await res.json()) as { summary?: ReportSummary; error?: string };
    if (!res.ok) setError(data.error || "Unable to load reports.");
    else setSummary(data.summary || null);
  };

  useEffect(() => {
    loadReports();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const csvHref = `/api/admin/reports?format=csv${fromDate ? `&from=${fromDate}` : ""}${
    toDate ? `&to=${toDate}` : ""
  }`;

  return (
    <div className="min-h-screen bg-brand-light-grey px-4 py-8 sm:px-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Link href="/admin" className="text-xs font-semibold text-brand-gold-hover hover:underline">
              ← Back to Admin Dashboard
            </Link>
            <h1 className="mt-1 text-2xl font-bold text-brand-black">Sales &amp; Operations Reports</h1>
          </div>
          <Button asChild>
            <a href={csvHref}>
              <Download className="h-4 w-4" /> Export Orders CSV
            </a>
          </Button>
        </div>

        <Card className="flex flex-wrap items-end gap-4 p-4">
          <div>
            <Label>From Date</Label>
            <Input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="mt-1" />
          </div>
          <div>
            <Label>To Date</Label>
            <Input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="mt-1" />
          </div>
          <Button type="button" variant="dark" onClick={loadReports}>
            Apply Date Filter
          </Button>
        </Card>

        {error && <Card className="border-amber-300 bg-amber-50 p-4 text-xs font-semibold">{error}</Card>}

        {summary && (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card className="p-5">
                <p className="text-xs text-neutral-500">Daily / Weekly / Monthly Sales</p>
                <p className="mt-1 text-lg font-bold">{formatCurrency(summary.dailySales)}</p>
                <p className="text-xs text-neutral-500">
                  Wk: {formatCurrency(summary.weeklySales)} • Mo: {formatCurrency(summary.monthlySales)}
                </p>
              </Card>
              <Card className="p-5">
                <p className="text-xs text-neutral-500">Online vs Offline Orders</p>
                <p className="mt-1 text-2xl font-bold">{summary.totalOrders}</p>
                <p className="text-xs text-neutral-500">
                  Online: {summary.onlineOrders} • Offline: {summary.offlineOrders}
                </p>
              </Card>
              <Card className="p-5">
                <p className="text-xs text-neutral-500">Delivered Orders</p>
                <p className="mt-1 text-2xl font-bold">{summary.deliveredOrders}</p>
                <p className="text-xs text-neutral-500">Refunds: {formatCurrency(summary.refundsTotal)}</p>
              </Card>
              <Card className="border-brand-gold bg-brand-black p-5 text-white">
                <p className="text-xs text-neutral-300">Pending Offline Balances</p>
                <p className="mt-1 text-2xl font-bold text-brand-gold">
                  {formatCurrency(summary.pendingOfflineBalances)}
                </p>
              </Card>
            </div>

            <div className="grid gap-6 md:grid-cols-2">
              <Card className="p-6">
                <h2 className="text-base font-bold">Product-Wise Sales</h2>
                <div className="mt-3 divide-y divide-neutral-100 text-sm">
                  {summary.productSales.map((ps) => (
                    <div key={ps.productName} className="flex justify-between py-2">
                      <span>{ps.productName} ({ps.quantity} pcs)</span>
                      <strong>{formatCurrency(ps.revenue)}</strong>
                    </div>
                  ))}
                </div>
              </Card>

              <Card className="p-6">
                <h2 className="text-base font-bold">Payment Method Breakdown</h2>
                <div className="mt-3 divide-y divide-neutral-100 text-sm">
                  {summary.paymentMethodBreakdown.map((pm) => (
                    <div key={pm.method} className="flex justify-between py-2">
                      <span className="uppercase">{pm.method} ({pm.count})</span>
                      <strong>{formatCurrency(pm.amount)}</strong>
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
