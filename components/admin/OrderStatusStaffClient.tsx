"use client";

import React, { useCallback, useEffect, useState } from "react";
import { RefreshCw, Search } from "lucide-react";
import { RealtimeSync } from "@/components/realtime/RealtimeSync";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  STAFF_ORDER_STATES,
  type StaffOrderView,
} from "@/lib/orders/staff-state";
import type { OrderStaffState } from "@/types/database";

function getBadgeVariant(state: OrderStaffState) {
  return (
    STAFF_ORDER_STATES.find((s) => s.value === state)?.badgeVariant ?? "neutral"
  );
}

export function OrderStatusStaffClient({
  initialOrders,
}: {
  initialOrders: StaffOrderView[];
}) {
  const [orders, setOrders] = useState<StaffOrderView[]>(initialOrders);
  const [search, setSearch] = useState("");
  const [stateFilter, setStateFilter] = useState<OrderStaffState | "all">("all");
  const [draftStates, setDraftStates] = useState<Record<string, OrderStaffState>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; message: string } | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    setOrders(initialOrders);
  }, [initialOrders]);

  const refreshOrders = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await fetch("/api/admin/order-status");
      if (!res.ok) return;
      const data = (await res.json()) as { orders?: StaffOrderView[] };
      if (data.orders) {
        setOrders(data.orders);
      }
    } finally {
      setRefreshing(false);
    }
  }, []);

  const handleSave = async (order: StaffOrderView) => {
    const nextState = draftStates[order.id] ?? order.staff_state;
    setSavingId(order.id);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/order-status/${order.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ state: nextState }),
      });
      const data = (await res.json()) as { order?: StaffOrderView; error?: string };
      if (!res.ok || !data.order) {
        setFeedback({ type: "err", message: data.error || "Failed to update status." });
        return;
      }
      setOrders((prev) => prev.map((o) => (o.id === data.order!.id ? data.order! : o)));
      setDraftStates((prev) => {
        const copy = { ...prev };
        delete copy[order.id];
        return copy;
      });
      setFeedback({
        type: "ok",
        message: `${data.order.order_number} updated to ${data.order.staff_state_label}.`,
      });
    } finally {
      setSavingId(null);
    }
  };

  const counts = STAFF_ORDER_STATES.reduce<Record<OrderStaffState, number>>(
    (acc, s) => {
      acc[s.value] = orders.filter((o) => o.staff_state === s.value).length;
      return acc;
    },
    {
      order_confirmed: 0,
      printed: 0,
      payment_pending: 0,
      dispatched: 0,
      delivered: 0,
    }
  );

  const filtered = orders.filter((o) => {
    if (stateFilter !== "all" && o.staff_state !== stateFilter) return false;
    if (search.trim()) {
      return o.order_number.toLowerCase().includes(search.trim().toLowerCase());
    }
    return true;
  });

  return (
    <div className="space-y-6">
      <RealtimeSync
        tables={["orders"]}
        onSync={refreshOrders}
        refreshRouter={false}
        pollIntervalMs={15000}
      />

      {/* Status Summary Cards */}
      <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6">
        <button
          type="button"
          onClick={() => setStateFilter("all")}
          className={`rounded-xl border p-4 text-left transition ${
            stateFilter === "all"
              ? "border-brand-gold bg-brand-black text-white"
              : "border-neutral-200 bg-white hover:border-brand-gold"
          }`}
        >
          <p className={`text-xs ${stateFilter === "all" ? "text-neutral-300" : "text-neutral-500"}`}>
            All Orders
          </p>
          <p className="mt-1 text-2xl font-bold">{orders.length}</p>
        </button>

        {STAFF_ORDER_STATES.map((s) => {
          const active = stateFilter === s.value;
          return (
            <button
              key={s.value}
              type="button"
              onClick={() => setStateFilter(active ? "all" : s.value)}
              className={`rounded-xl border p-4 text-left transition ${
                active
                  ? "border-brand-gold bg-brand-black text-white"
                  : "border-neutral-200 bg-white hover:border-brand-gold"
              }`}
            >
              <p className={`text-xs ${active ? "text-neutral-300" : "text-neutral-500"}`}>
                {s.label}
              </p>
              <p className="mt-1 text-2xl font-bold">{counts[s.value]}</p>
            </button>
          );
        })}
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <Card
          className={`p-3 text-sm font-medium ${
            feedback.type === "ok"
              ? "border-emerald-300 bg-emerald-50 text-emerald-800"
              : "border-red-300 bg-red-50 text-red-800"
          }`}
        >
          {feedback.message}
        </Card>
      )}

      {/* Search & Filter */}
      <Card className="flex flex-wrap items-center gap-3 p-4">
        <div className="relative min-w-[220px] flex-1">
          <Search className="absolute left-3 top-3 h-4 w-4 text-neutral-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Order ID (GC-2026-...)"
            className="pl-9"
          />
        </div>
        <select
          value={stateFilter}
          onChange={(e) => setStateFilter(e.target.value as OrderStaffState | "all")}
          className="h-10 rounded-md border border-neutral-300 bg-white px-3 text-sm"
        >
          <option value="all">All States</option>
          {STAFF_ORDER_STATES.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
        <Button type="button" variant="outline" size="sm" onClick={refreshOrders} disabled={refreshing}>
          <RefreshCw className={`mr-1.5 h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </Card>

      {/* Order Status List — strictly Order ID + Current State + Status Updater */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="border-b border-neutral-200 bg-neutral-50 text-xs uppercase tracking-wider text-neutral-500">
              <tr>
                <th className="px-5 py-3.5">Order ID</th>
                <th className="px-5 py-3.5">Current State</th>
                <th className="px-5 py-3.5">Update State</th>
                <th className="px-5 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-5 py-10 text-center text-neutral-500">
                    No matching orders found.
                  </td>
                </tr>
              ) : (
                filtered.map((order) => {
                  const selectedValue = draftStates[order.id] ?? order.staff_state;
                  const changed = selectedValue !== order.staff_state;
                  return (
                    <tr key={order.id} className="hover:bg-brand-light-grey/60">
                      <td className="px-5 py-4 font-mono text-sm font-bold text-brand-black">
                        {order.order_number}
                      </td>
                      <td className="px-5 py-4">
                        <Badge variant={getBadgeVariant(order.staff_state)}>
                          {order.staff_state_label}
                        </Badge>
                      </td>
                      <td className="px-5 py-4">
                        <select
                          aria-label={`Update state for ${order.order_number}`}
                          value={selectedValue}
                          onChange={(e) =>
                            setDraftStates((prev) => ({
                              ...prev,
                              [order.id]: e.target.value as OrderStaffState,
                            }))
                          }
                          className="h-9 w-full max-w-[210px] rounded-md border border-neutral-300 bg-white px-3 text-sm"
                        >
                          {STAFF_ORDER_STATES.map((s) => (
                            <option key={s.value} value={s.value}>
                              {s.label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-5 py-4 text-right">
                        <Button
                          type="button"
                          size="sm"
                          disabled={savingId === order.id || !changed}
                          onClick={() => handleSave(order)}
                        >
                          {savingId === order.id ? "Updating..." : "Update"}
                        </Button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
