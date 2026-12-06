"use client";

import React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card } from "@/components/ui/card";

const GOLD_PALETTE = ["#D4AF37", "#101010", "#4B5563", "#9CA3AF", "#B89524", "#E5E7EB"];

export function AdminCharts({
  monthlySeries,
  statusBreakdown,
}: {
  monthlySeries: Array<{ month: string; revenue: number; orders: number }>;
  statusBreakdown: Array<{ status: string; count: number }>;
}) {
  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <Card className="p-6 lg:col-span-7">
        <h2 className="text-base font-bold text-brand-black">Monthly Revenue Trend</h2>
        <p className="text-xs text-neutral-500">Aggregated from active non-cancelled orders</p>
        <div className="mt-4 h-64 w-full">
          {monthlySeries.length === 0 ? (
            <div className="flex h-full items-center justify-center text-sm text-neutral-400">
              No order revenue data recorded yet.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlySeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                <XAxis dataKey="month" fontSize={12} />
                <YAxis fontSize={12} />
                <Tooltip />
                <Bar dataKey="revenue" fill="#D4AF37" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </Card>

      <Card className="p-6 lg:col-span-5">
        <h2 className="text-base font-bold text-brand-black">Order Status Breakdown</h2>
        <p className="text-xs text-neutral-500">Distribution across production &amp; completion states</p>
        <div className="mt-4 h-64 w-full">
          {statusBreakdown.length === 0 ? (
            <div className="flex h-full items-center justify-center text-sm text-neutral-400">
              No orders recorded yet.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={statusBreakdown}
                  dataKey="count"
                  nameKey="status"
                  cx="50%"
                  cy="50%"
                  outerRadius={80}
                  label
                >
                  {statusBreakdown.map((_, idx) => (
                    <Cell key={idx} fill={GOLD_PALETTE[idx % GOLD_PALETTE.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>
      </Card>
    </div>
  );
}
