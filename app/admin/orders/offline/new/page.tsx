"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/input";
import { formatCurrency } from "@/lib/utils";

interface OfflineItemRow {
  productName: string;
  productType: "ready_made" | "customized";
  quantity: number;
  unitPrice: number;
  shape: string;
  designInstructions: string;
}

export default function NewOfflineOrderPage() {
  const [customerName, setCustomerName] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [addressLine, setAddressLine] = useState("");
  const [city, setCity] = useState("");
  const [items, setItems] = useState<OfflineItemRow[]>([
    {
      productName: "Custom Die-Cut Acrylic Keychain",
      productType: "customized",
      quantity: 100,
      unitPrice: 45,
      shape: "Custom Logo Silhouette",
      designInstructions: "",
    },
  ]);

  const [discountAmount, setDiscountAmount] = useState(0);
  const [deliveryCharge, setDeliveryCharge] = useState(0);
  const [taxAmount, setTaxAmount] = useState(0);
  const [advancePaid, setAdvancePaid] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState<"cash" | "upi" | "bank_transfer">("upi");
  const [transactionReference, setTransactionReference] = useState("");
  const [estimatedCompletionDate, setEstimatedCompletionDate] = useState("");
  const [internalNotes, setInternalNotes] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdOrderNumber, setCreatedOrderNumber] = useState<string | null>(null);

  const subtotal = items.reduce((s, i) => s + i.quantity * i.unitPrice, 0);
  const totalAmount = Math.max(0, subtotal - discountAmount + deliveryCharge + taxAmount);
  const balanceDue = Math.max(0, totalAmount - advancePaid);

  const addLineItem = () => {
    setItems((prev) => [
      ...prev,
      {
        productName: "",
        productType: "customized",
        quantity: 25,
        unitPrice: 50,
        shape: "",
        designInstructions: "",
      },
    ]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName,
          businessName,
          customerPhone,
          customerEmail,
          shippingAddress: { address_line: addressLine, city },
          items: items.map((i) => ({
            productName: i.productName,
            productType: i.productType,
            quantity: i.quantity,
            unitPrice: i.unitPrice,
            customization: {
              shape: i.shape,
              designInstructions: i.designInstructions,
            },
          })),
          discountAmount,
          deliveryCharge,
          taxAmount,
          advancePaid,
          paymentMethod,
          transactionReference,
          estimatedCompletionDate: estimatedCompletionDate || null,
          internalNotes,
        }),
      });
      const data = (await res.json()) as {
        order?: { order_number: string };
        error?: string;
      };
      if (!res.ok || !data.order) {
        setError(data.error || "Failed to create offline order.");
        return;
      }
      setCreatedOrderNumber(data.order.order_number);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-brand-light-grey px-4 py-8 sm:px-8">
      <div className="mx-auto max-w-5xl">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <Link href="/admin/orders" className="text-xs font-semibold text-brand-gold-hover hover:underline">
              ← Back to Admin Orders
            </Link>
            <h1 className="mt-1 text-2xl font-bold text-brand-black">Create Offline Order</h1>
            <p className="text-sm text-neutral-600">
              Walk-in, phone, or WhatsApp orders share the same unique GC-YYYY-NNNNN sequence.
            </p>
          </div>
        </div>

        {createdOrderNumber ? (
          <Card className="border-brand-gold p-8 text-center">
            <p className="text-xs font-bold uppercase tracking-wider text-brand-gold-hover">
              Offline Order Created
            </p>
            <p className="mt-2 font-mono text-3xl font-bold text-brand-black">{createdOrderNumber}</p>
            <div className="mt-6 flex justify-center gap-3">
              <Button asChild>
                <Link href="/admin/orders">View in Order Queue</Link>
              </Button>
              <Button type="button" variant="outline" onClick={() => setCreatedOrderNumber(null)}>
                Create Another
              </Button>
            </div>
          </Card>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6">
            <Card className="p-6">
              <h2 className="text-base font-bold">1. Customer Details</h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <Label>Customer Name *</Label>
                  <Input required value={customerName} onChange={(e) => setCustomerName(e.target.value)} className="mt-1" />
                </div>
                <div>
                  <Label>Business / Organization</Label>
                  <Input value={businessName} onChange={(e) => setBusinessName(e.target.value)} className="mt-1" />
                </div>
                <div>
                  <Label>Phone Number *</Label>
                  <Input required value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} className="mt-1" />
                </div>
                <div>
                  <Label>Email (Optional)</Label>
                  <Input type="email" value={customerEmail} onChange={(e) => setCustomerEmail(e.target.value)} className="mt-1" />
                </div>
                <div>
                  <Label>Delivery Address</Label>
                  <Input value={addressLine} onChange={(e) => setAddressLine(e.target.value)} className="mt-1" />
                </div>
                <div>
                  <Label>City</Label>
                  <Input value={city} onChange={(e) => setCity(e.target.value)} className="mt-1" />
                </div>
              </div>
            </Card>

            <Card className="p-6">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold">2. Products &amp; Customization</h2>
                <Button type="button" size="sm" variant="outline" onClick={addLineItem}>
                  <Plus className="h-3.5 w-3.5" /> Add Product
                </Button>
              </div>
              <div className="mt-4 space-y-4">
                {items.map((item, idx) => (
                  <div key={idx} className="grid gap-3 rounded-lg border border-neutral-200 p-4 sm:grid-cols-12">
                    <div className="sm:col-span-4">
                      <Label>Product Name *</Label>
                      <Input
                        required
                        value={item.productName}
                        onChange={(e) => {
                          const copy = [...items];
                          copy[idx].productName = e.target.value;
                          setItems(copy);
                        }}
                        className="mt-1"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <Label>Type</Label>
                      <select
                        value={item.productType}
                        onChange={(e) => {
                          const copy = [...items];
                          copy[idx].productType = e.target.value as "ready_made" | "customized";
                          setItems(copy);
                        }}
                        className="mt-1 h-10 w-full rounded-md border border-neutral-300 px-2 text-sm"
                      >
                        <option value="customized">Customized</option>
                        <option value="ready_made">Ready-Made</option>
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <Label>Quantity *</Label>
                      <Input
                        type="number"
                        min={1}
                        required
                        value={item.quantity}
                        onChange={(e) => {
                          const copy = [...items];
                          copy[idx].quantity = Number(e.target.value) || 1;
                          setItems(copy);
                        }}
                        className="mt-1"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <Label>Unit Price (INR) *</Label>
                      <Input
                        type="number"
                        min={0}
                        step="0.01"
                        required
                        value={item.unitPrice}
                        onChange={(e) => {
                          const copy = [...items];
                          copy[idx].unitPrice = Number(e.target.value) || 0;
                          setItems(copy);
                        }}
                        className="mt-1"
                      />
                    </div>
                    <div className="flex items-end sm:col-span-1">
                      {items.length > 1 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                        >
                          <Trash2 className="h-4 w-4 text-red-500" />
                        </Button>
                      )}
                    </div>
                    <div className="sm:col-span-4">
                      <Input
                        placeholder="Shape / Dimensions"
                        value={item.shape}
                        onChange={(e) => {
                          const copy = [...items];
                          copy[idx].shape = e.target.value;
                          setItems(copy);
                        }}
                      />
                    </div>
                    <div className="sm:col-span-8">
                      <Input
                        placeholder="Customization / Printing Instructions"
                        value={item.designInstructions}
                        onChange={(e) => {
                          const copy = [...items];
                          copy[idx].designInstructions = e.target.value;
                          setItems(copy);
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            <Card className="p-6">
              <h2 className="text-base font-bold">3. Pricing, Advance Payment &amp; Schedule</h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-3">
                <div>
                  <Label>Discount (INR)</Label>
                  <Input type="number" min={0} value={discountAmount} onChange={(e) => setDiscountAmount(Number(e.target.value) || 0)} className="mt-1" />
                </div>
                <div>
                  <Label>Delivery Charges (INR)</Label>
                  <Input type="number" min={0} value={deliveryCharge} onChange={(e) => setDeliveryCharge(Number(e.target.value) || 0)} className="mt-1" />
                </div>
                <div>
                  <Label>Tax (INR)</Label>
                  <Input type="number" min={0} value={taxAmount} onChange={(e) => setTaxAmount(Number(e.target.value) || 0)} className="mt-1" />
                </div>
                <div>
                  <Label>Advance Payment Received (INR)</Label>
                  <Input type="number" min={0} value={advancePaid} onChange={(e) => setAdvancePaid(Number(e.target.value) || 0)} className="mt-1" />
                </div>
                <div>
                  <Label>Payment Method</Label>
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
                  <Label>Transaction Reference / UTR</Label>
                  <Input value={transactionReference} onChange={(e) => setTransactionReference(e.target.value)} className="mt-1" />
                </div>
                <div>
                  <Label>Estimated Completion Date</Label>
                  <Input type="date" value={estimatedCompletionDate} onChange={(e) => setEstimatedCompletionDate(e.target.value)} className="mt-1" />
                </div>
                <div className="sm:col-span-2">
                  <Label>Internal Admin Notes (Hidden from customer tracking)</Label>
                  <Textarea value={internalNotes} onChange={(e) => setInternalNotes(e.target.value)} className="mt-1" />
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-lg bg-brand-black p-4 text-white">
                <div>
                  <p className="text-xs text-neutral-400">Calculated Total</p>
                  <p className="text-xl font-bold text-brand-gold">{formatCurrency(totalAmount)}</p>
                </div>
                <div>
                  <p className="text-xs text-neutral-400">Balance Due</p>
                  <p className="text-xl font-bold">{formatCurrency(balanceDue)}</p>
                </div>
                <Button type="submit" disabled={submitting} size="lg">
                  {submitting ? "Creating..." : "Create Offline Order"}
                </Button>
              </div>
              {error && (
                <p className="mt-3 rounded-md bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                  {error}
                </p>
              )}
            </Card>
          </form>
        )}
      </div>
    </div>
  );
}
