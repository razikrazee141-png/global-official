"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CreditCard, RotateCcw } from "lucide-react";
import { RealtimeSync } from "@/components/realtime/RealtimeSync";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { formatCurrency } from "@/lib/utils";

interface PaymentRow {
  id: string;
  order_id: string;
  payment_source: string;
  payment_method: string;
  payment_stage: string;
  amount: number;
  status: string;
  transaction_reference: string | null;
  gateway_payment_id: string | null;
  created_at: string;
  order?: { order_number: string; customer_name: string } | null;
}

export default function AdminPaymentsPage() {
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [orderId, setOrderId] = useState("");
  const [amount, setAmount] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState<"cash" | "upi" | "bank_transfer">("upi");
  const [paymentStage, setPaymentStage] = useState<"advance" | "balance" | "full">("balance");
  const [transactionReference, setTransactionReference] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadPayments = useCallback(async () => {
    const res = await fetch("/api/admin/payments");
    const data = (await res.json()) as { payments?: PaymentRow[]; error?: string };
    if (res.ok) setPayments(data.payments || []);
    else setFeedback(data.error || "Unable to fetch payments");
  }, []);

  useEffect(() => {
    loadPayments();
  }, [loadPayments]);

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const res = await fetch("/api/admin/payments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        orderId,
        amount,
        paymentMethod,
        paymentStage,
        transactionReference,
      }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      setFeedback(data.error || "Failed to record payment");
      return;
    }
    setFeedback("Payment recorded and order balance updated.");
    await loadPayments();
  };

  const handleQuickRefund = async (p: PaymentRow) => {
    const reason = prompt(`Refund reason for ${p.order?.order_number || p.order_id}:`);
    if (!reason) return;
    const res = await fetch("/api/admin/refunds", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        orderId: p.order_id,
        paymentId: p.id,
        amount: Number(p.amount),
        reason,
      }),
    });
    const data = (await res.json()) as { error?: string };
    setFeedback(res.ok ? "Refund recorded." : data.error || "Refund failed.");
    await loadPayments();
  };

  return (
    <div className="min-h-screen bg-brand-light-grey px-4 py-8 sm:px-8">
      <RealtimeSync
        tables={["payments", "refunds", "orders"]}
        onSync={loadPayments}
        refreshRouter={false}
        pollIntervalMs={15000}
      />
      <div className="mx-auto max-w-6xl space-y-6">
        <div>
          <Link href="/admin" className="text-xs font-semibold text-brand-gold-hover hover:underline">
            ← Back to Admin Dashboard
          </Link>
          <h1 className="mt-1 text-2xl font-bold text-brand-black">Payment &amp; Refund Management</h1>
        </div>

        {feedback && (
          <Card className="border-brand-gold bg-brand-gold-soft p-3 text-xs font-semibold">
            {feedback}
          </Card>
        )}

        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="p-6 lg:col-span-4">
            <h2 className="flex items-center gap-2 text-base font-bold">
              <CreditCard className="h-4 w-4 text-brand-gold-hover" /> Record Offline Payment
            </h2>
            <form onSubmit={handleRecordPayment} className="mt-4 space-y-3">
              <div>
                <Label>Order UUID *</Label>
                <Input required value={orderId} onChange={(e) => setOrderId(e.target.value)} placeholder="Order UUID" className="mt-1 font-mono text-xs" />
              </div>
              <div>
                <Label>Amount (INR) *</Label>
                <Input type="number" min={1} step="0.01" required value={amount} onChange={(e) => setAmount(Number(e.target.value))} className="mt-1" />
              </div>
              <div>
                <Label>Method</Label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as "cash" | "upi" | "bank_transfer")}
                  className="mt-1 h-10 w-full rounded-md border border-neutral-300 bg-white px-3 text-sm"
                >
                  <option value="upi">UPI</option>
                  <option value="cash">Cash</option>
                  <option value="bank_transfer">Bank Transfer</option>
                </select>
              </div>
              <div>
                <Label>Payment Stage</Label>
                <select
                  value={paymentStage}
                  onChange={(e) => setPaymentStage(e.target.value as "advance" | "balance" | "full")}
                  className="mt-1 h-10 w-full rounded-md border border-neutral-300 bg-white px-3 text-sm"
                >
                  <option value="advance">Advance</option>
                  <option value="balance">Balance</option>
                  <option value="full">Full Payment</option>
                </select>
              </div>
              <div>
                <Label>Transaction Reference / UTR</Label>
                <Input value={transactionReference} onChange={(e) => setTransactionReference(e.target.value)} className="mt-1" />
              </div>
              <Button type="submit" className="w-full">Record Payment</Button>
            </form>
          </Card>

          <Card className="p-6 lg:col-span-8">
            <h2 className="text-base font-bold">Payment Ledger ({payments.length})</h2>
            <div className="mt-4 divide-y divide-neutral-100">
              {payments.map((p) => (
                <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold">{p.order?.order_number || p.order_id.slice(0, 8)}</span>
                      <Badge variant="default">{p.payment_method.toUpperCase()}</Badge>
                      <Badge variant="neutral">{p.payment_stage}</Badge>
                    </div>
                    <p className="text-xs text-neutral-500">
                      Ref: {p.gateway_payment_id || p.transaction_reference || "Manual"} •{" "}
                      {new Date(p.created_at).toLocaleString("en-IN")}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-bold text-emerald-700">{formatCurrency(Number(p.amount))}</span>
                    {p.status === "captured" && (
                      <Button type="button" size="sm" variant="outline" onClick={() => handleQuickRefund(p)}>
                        <RotateCcw className="h-3.5 w-3.5" /> Refund
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
