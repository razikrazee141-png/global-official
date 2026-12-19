"use client";

import React, { useCallback, useEffect, useState } from "react";
import { FileText, MessageCircle, Search, Upload } from "lucide-react";
import { RealtimeSync } from "@/components/realtime/RealtimeSync";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { formatCurrency, formatStatusLabel } from "@/lib/utils";
import { buildAdminOrderIdWhatsAppUrl } from "@/lib/whatsapp/order-link";
import type { FulfillmentStatus, OrderRecord, OrderStatus } from "@/types/database";

const ORDER_STATUSES: OrderStatus[] = [
  "pending_confirmation",
  "confirmed",
  "design_pending",
  "design_approval",
  "production",
  "quality_check",
  "ready",
  "completed",
  "on_hold",
  "cancelled",
];

const FULFILLMENT_STATUSES: FulfillmentStatus[] = [
  "pending",
  "packed",
  "shipped",
  "out_for_delivery",
  "delivered",
  "returned",
];

export function AdminOrdersClient({ initialOrders }: { initialOrders: OrderRecord[] }) {
  const [orders, setOrders] = useState<OrderRecord[]>(initialOrders);
  const [search, setSearch] = useState("");
  const [sourceFilter, setSourceFilter] = useState<"all" | "online" | "offline">("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [selected, setSelected] = useState<OrderRecord | null>(initialOrders[0] || null);

  // Update form state
  const [nextOrderStatus, setNextOrderStatus] = useState<OrderStatus>(
    initialOrders[0]?.order_status || "confirmed"
  );
  const [nextFulfillmentStatus, setNextFulfillmentStatus] = useState<FulfillmentStatus>(
    initialOrders[0]?.fulfillment_status || "pending"
  );
  const [etaDate, setEtaDate] = useState(initialOrders[0]?.estimated_completion_date || "");
  const [approvedAmount, setApprovedAmount] = useState(
    String(initialOrders[0]?.total_amount || "")
  );
  const [note, setNote] = useState("");
  const [sendWa, setSendWa] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setOrders(initialOrders);
  }, [initialOrders]);

  const refreshOrders = useCallback(async () => {
    const res = await fetch("/api/admin/orders");
    if (!res.ok) return;
    const data = (await res.json()) as { orders?: OrderRecord[] };
    if (data.orders) {
      setOrders(data.orders);
      setSelected((prev) =>
        prev ? data.orders!.find((o) => o.id === prev.id) || data.orders![0] || null : data.orders![0] || null
      );
    }
  }, []);

  const selectOrder = (o: OrderRecord) => {
    setSelected(o);
    setNextOrderStatus(o.order_status);
    setNextFulfillmentStatus(o.fulfillment_status);
    setEtaDate(o.estimated_completion_date || "");
    setApprovedAmount(String(o.total_amount));
    setNote("");
    setFeedback(null);
  };

  const filtered = orders.filter((o) => {
    if (sourceFilter !== "all" && o.order_source !== sourceFilter) return false;
    if (statusFilter !== "all" && o.order_status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const hay = `${o.order_number} ${o.customer_name} ${o.customer_phone}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const handleUpdateStatus = async (approveQuotation = false) => {
    if (!selected) return;
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/orders/${selected.id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderStatus: nextOrderStatus,
          fulfillmentStatus: nextFulfillmentStatus,
          estimatedCompletionDate: etaDate || null,
          quotationStatus: approveQuotation ? "approved" : undefined,
          approvedTotalAmount: approveQuotation ? Number(approvedAmount) : undefined,
          note: note || undefined,
          sendWhatsApp: sendWa,
        }),
      });
      const data = (await res.json()) as { order?: OrderRecord; error?: string };
      if (!res.ok || !data.order) {
        setFeedback(data.error || "Update failed.");
        return;
      }
      setOrders((prev) => prev.map((o) => (o.id === data.order!.id ? data.order! : o)));
      setSelected(data.order);
      setFeedback("Order status updated and logged.");
    } finally {
      setSaving(false);
    }
  };

  const handleUploadMedia = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!selected) return;
    const file = e.target.files?.[0];
    if (!file) return;
    setFeedback(null);

    const fd = new FormData();
    fd.append("file", file);
    fd.append("caption", `Finished product proof for ${selected.order_number}`);

    const res = await fetch(`/api/admin/orders/${selected.id}/media`, {
      method: "POST",
      body: fd,
    });
    const data = (await res.json()) as { error?: string };
    setFeedback(res.ok ? "Ready-product media uploaded to order." : data.error || "Upload failed");
    e.target.value = "";
  };

  return (
    <div className="space-y-6">
      <RealtimeSync
        tables={["orders", "order_items", "order_status_history", "order_media", "payments"]}
        onSync={refreshOrders}
        refreshRouter={false}
        pollIntervalMs={15000}
      />
      {/* Filters */}
      <Card className="grid gap-3 p-4 md:grid-cols-12">
        <div className="relative md:col-span-5">
          <Search className="absolute left-3 top-3 h-4 w-4 text-neutral-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Order ID (GC-2026-...), customer, or phone..."
            className="pl-9"
          />
        </div>
        <div className="md:col-span-3">
          <select
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value as "all" | "online" | "offline")}
            className="h-10 w-full rounded-md border border-neutral-300 bg-white px-3 text-sm"
          >
            <option value="all">All Sources (Online + Offline)</option>
            <option value="online">Online Website Orders</option>
            <option value="offline">Offline Admin Orders</option>
          </select>
        </div>
        <div className="md:col-span-4">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-10 w-full rounded-md border border-neutral-300 bg-white px-3 text-sm"
          >
            <option value="all">All Production Statuses</option>
            {ORDER_STATUSES.map((s) => (
              <option key={s} value={s}>
                {formatStatusLabel(s)}
              </option>
            ))}
          </select>
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Orders List */}
        <Card className="overflow-hidden lg:col-span-7">
          <div className="divide-y divide-neutral-100">
            {filtered.length === 0 ? (
              <p className="p-8 text-center text-sm text-neutral-500">No matching orders found.</p>
            ) : (
              filtered.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => selectOrder(o)}
                  className={`flex w-full items-center justify-between p-4 text-left transition hover:bg-brand-light-grey ${
                    selected?.id === o.id ? "bg-brand-gold-soft/40" : ""
                  }`}
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-bold text-brand-black">
                        {o.order_number}
                      </span>
                      <Badge variant={o.order_source === "online" ? "default" : "dark"}>
                        {o.order_source.toUpperCase()}
                      </Badge>
                      <Badge variant="neutral">{formatStatusLabel(o.order_status)}</Badge>
                    </div>
                    <p className="mt-1 text-xs text-neutral-600">
                      {o.customer_name} • {o.customer_phone}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold">{formatCurrency(Number(o.total_amount))}</p>
                    <p className="text-[11px] text-neutral-500">
                      Bal: {formatCurrency(Number(o.balance_due))} • {formatStatusLabel(o.payment_status)}
                    </p>
                  </div>
                </button>
              ))
            )}
          </div>
        </Card>

        {/* Inspector & Status Updater */}
        <Card className="p-6 lg:col-span-5">
          {!selected ? (
            <p className="text-sm text-neutral-500">Select an order to update workflow &amp; media.</p>
          ) : (
            <div className="space-y-4">
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-mono text-xl font-bold text-brand-black">
                    {selected.order_number}
                  </p>
                  <p className="text-xs text-neutral-500">
                    {selected.customer_name} • {selected.customer_phone}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button asChild size="sm" variant="default">
                    <a
                      href={buildAdminOrderIdWhatsAppUrl({
                        customerPhone: selected.customer_phone,
                        customerName: selected.customer_name,
                        orderNumber: selected.order_number,
                        totalAmount: Number(selected.total_amount),
                        advancePaid: Number(selected.advance_paid),
                        balanceDue: Number(selected.balance_due),
                        trackingUrl:
                          typeof window !== "undefined"
                            ? `${window.location.origin}/track-order`
                            : "/track-order",
                      })}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <MessageCircle className="h-3.5 w-3.5" /> Share ID on WhatsApp
                    </a>
                  </Button>
                  <Button asChild size="sm" variant="outline">
                    <a href={`/api/invoices/${selected.id}`} target="_blank" rel="noopener noreferrer">
                      <FileText className="h-3.5 w-3.5" /> Invoice PDF
                    </a>
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 rounded-lg bg-brand-light-grey p-3 text-xs">
                <div>
                  <p className="text-neutral-500">Total Amount</p>
                  <p className="font-bold">{formatCurrency(Number(selected.total_amount))}</p>
                </div>
                <div>
                  <p className="text-neutral-500">Balance Due</p>
                  <p className="font-bold text-amber-700">
                    {formatCurrency(Number(selected.balance_due))}
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <Label>Order / Production Status</Label>
                  <select
                    value={nextOrderStatus}
                    onChange={(e) => setNextOrderStatus(e.target.value as OrderStatus)}
                    className="mt-1 h-10 w-full rounded-md border border-neutral-300 bg-white px-3 text-sm"
                  >
                    {ORDER_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {formatStatusLabel(s)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <Label>Fulfillment Status</Label>
                  <select
                    value={nextFulfillmentStatus}
                    onChange={(e) => setNextFulfillmentStatus(e.target.value as FulfillmentStatus)}
                    className="mt-1 h-10 w-full rounded-md border border-neutral-300 bg-white px-3 text-sm"
                  >
                    {FULFILLMENT_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {formatStatusLabel(s)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <Label>Estimated Completion Date</Label>
                  <Input
                    type="date"
                    value={etaDate}
                    onChange={(e) => setEtaDate(e.target.value)}
                    className="mt-1"
                  />
                </div>

                {selected.quotation_required && selected.quotation_status !== "approved" && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
                    <Label>Approved Quotation Total (INR)</Label>
                    <Input
                      type="number"
                      value={approvedAmount}
                      onChange={(e) => setApprovedAmount(e.target.value)}
                      className="mt-1"
                    />
                    <Button
                      type="button"
                      size="sm"
                      className="mt-2 w-full"
                      disabled={saving}
                      onClick={() => handleUpdateStatus(true)}
                    >
                      Approve Quotation &amp; Unlock Payment
                    </Button>
                  </div>
                )}

                <div>
                  <Label>Customer-Visible Status Note</Label>
                  <Input
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="e.g., Printed & ready for quality check"
                    className="mt-1"
                  />
                </div>

                <label className="flex items-center gap-2 text-xs text-neutral-700">
                  <input
                    type="checkbox"
                    checked={sendWa}
                    onChange={(e) => setSendWa(e.target.checked)}
                    className="h-4 w-4 accent-brand-gold"
                  />
                  Trigger automated WhatsApp notification on milestone change
                </label>

                <Button
                  type="button"
                  disabled={saving}
                  onClick={() => handleUpdateStatus(false)}
                  className="w-full"
                >
                  {saving ? "Saving..." : "Update Order Status"}
                </Button>
              </div>

              {/* Upload Ready Product Image/Video */}
              <div className="border-t border-neutral-200 pt-4">
                <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-brand-gold bg-brand-light-grey p-3 text-xs font-semibold hover:bg-brand-gold-soft/40">
                  <Upload className="h-4 w-4 text-brand-gold-hover" />
                  Upload Ready-Product Image or Video (MP4/JPG/PNG)
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,video/mp4"
                    className="hidden"
                    onChange={handleUploadMedia}
                  />
                </label>
              </div>

              {feedback && (
                <p className="rounded-md bg-brand-gold-soft px-3 py-2 text-xs font-semibold text-brand-black">
                  {feedback}
                </p>
              )}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
