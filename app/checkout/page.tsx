"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Lock, ShieldCheck } from "lucide-react";
import { Navbar } from "@/components/storefront/Navbar";
import { Footer } from "@/components/storefront/Footer";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/input";
import { useCart } from "@/hooks/use-cart";
import { formatCurrency } from "@/lib/utils";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
    };
  }
}

export default function CheckoutPage() {
  const router = useRouter();
  const { items, clearCart, hydrated } = useCart();

  const [recipientName, setRecipientName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [addressLine, setAddressLine] = useState("");
  const [city, setCity] = useState("");
  const [district, setDistrict] = useState("");
  const [stateName, setStateName] = useState("");
  const [pinCode, setPinCode] = useState("");
  const [country, setCountry] = useState("India");
  const [orderNotes, setOrderNotes] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultOrder, setResultOrder] = useState<{
    orderNumber: string;
    quotationRequired: boolean;
    message: string;
  } | null>(null);

  useEffect(() => {
    const supabase = createBrowserSupabaseClient();
    if (!supabase) return;
    supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) {
        router.replace("/login?next=/checkout");
        return;
      }
      setEmail(data.user.email || "");
      const { data: profile } = await supabase
        .from("profiles")
        .select("full_name, phone")
        .eq("id", data.user.id)
        .maybeSingle();
      if (profile) {
        setRecipientName((prev) => prev || profile.full_name || "");
        setPhone((prev) => prev || profile.phone || "");
      }
      const { data: addr } = await supabase
        .from("addresses")
        .select("*")
        .eq("user_id", data.user.id)
        .order("is_default", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (addr) {
        setAddressLine((prev) => prev || addr.address_line || "");
        setCity((prev) => prev || addr.city || "");
        setDistrict((prev) => prev || addr.district || "");
        setStateName((prev) => prev || addr.state || "");
        setPinCode((prev) => prev || addr.pin_code || "");
        setCountry((prev) => prev || addr.country || "India");
      }
    });
  }, [router]);

  const loadRazorpayScript = () =>
    new Promise<boolean>((resolve) => {
      if (typeof window !== "undefined" && window.Razorpay) {
        resolve(true);
        return;
      }
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: items.map((i) => ({
            productId: i.productId,
            quantity: i.quantity,
            customization: i.customization,
          })),
          shippingAddress: {
            recipient_name: recipientName,
            email,
            phone,
            address_line: addressLine,
            city,
            district,
            state: stateName,
            pin_code: pinCode,
            country,
          },
          orderNotes,
        }),
      });

      const data = (await res.json()) as {
        error?: string;
        orderId?: string;
        orderNumber?: string;
        quotationRequired?: boolean;
        razorpayOrderId?: string;
        razorpayKeyId?: string;
        amountInPaise?: number;
        totalAmount?: number;
        awaitingCredentials?: boolean;
      };

      if (!res.ok) {
        setError(data.error || "Unable to initiate checkout.");
        setSubmitting(false);
        return;
      }

      if (data.quotationRequired) {
        clearCart();
        setResultOrder({
          orderNumber: data.orderNumber || "Pending",
          quotationRequired: true,
          message:
            "Quotation request submitted. Payment will unlock once an admin reviews and approves your custom pricing.",
        });
        setSubmitting(false);
        return;
      }

      if (data.awaitingCredentials || !data.razorpayOrderId || !data.razorpayKeyId) {
        setError(
          data.error ||
            "Order created in pending state, but Razorpay credentials are awaiting configuration in .env.local."
        );
        setSubmitting(false);
        return;
      }

      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        setError("Failed to load Razorpay Checkout script.");
        setSubmitting(false);
        return;
      }

      const rzp = new window.Razorpay({
        key: data.razorpayKeyId,
        amount: data.amountInPaise,
        currency: "INR",
        name: "GLOBAL CREATIONS",
        description: `Order ${data.orderNumber}`,
        order_id: data.razorpayOrderId,
        prefill: { name: recipientName, email, contact: phone },
        theme: { color: "#D4AF37" },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          const verifyRes = await fetch("/api/payments/razorpay/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              orderId: data.orderId,
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
            }),
          });
          const verifyData = (await verifyRes.json()) as {
            verified?: boolean;
            orderNumber?: string;
            error?: string;
          };
          if (!verifyRes.ok || !verifyData.verified) {
            setError(verifyData.error || "Payment signature verification failed.");
            setSubmitting(false);
            return;
          }
          clearCart();
          setResultOrder({
            orderNumber: verifyData.orderNumber || data.orderNumber || "",
            quotationRequired: false,
            message: "Payment verified and order confirmed!",
          });
          setSubmitting(false);
        },
        modal: {
          ondismiss: () => {
            setError("Payment modal closed. If payment was debited, webhook reconciliation will update your order.");
            setSubmitting(false);
          },
        },
      });
      rzp.open();
    } catch {
      setError("Unexpected network error during checkout.");
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <Navbar />
      <main className="flex-1 bg-brand-light-grey py-10">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <h1 className="text-3xl font-bold text-brand-black">Secure Checkout</h1>

          {resultOrder ? (
            <Card className="mt-6 max-w-2xl border-brand-gold p-8">
              <CheckCircle2 className="h-10 w-10 text-emerald-600" />
              <h2 className="mt-3 text-2xl font-bold text-brand-black">
                {resultOrder.quotationRequired ? "Quotation Request Submitted" : "Order Confirmed"}
              </h2>
              <p className="mt-2 text-sm text-neutral-600">{resultOrder.message}</p>
              <div className="mt-4 rounded-lg bg-brand-black p-4 text-white">
                <p className="text-xs uppercase tracking-wider text-brand-gold">Unique Order ID</p>
                <p className="mt-1 font-mono text-2xl font-bold">{resultOrder.orderNumber}</p>
              </div>
              <div className="mt-6 flex flex-wrap gap-3">
                <Button asChild>
                  <Link href="/orders">View My Orders</Link>
                </Button>
                <Button asChild variant="outline">
                  <Link href="/track-order">Track Order</Link>
                </Button>
              </div>
            </Card>
          ) : !hydrated ? (
            <Card className="mt-6 p-8 text-sm">Loading checkout...</Card>
          ) : items.length === 0 ? (
            <Card className="mt-6 p-8 text-center">
              <p className="text-base font-semibold">Your cart is empty.</p>
              <Button asChild className="mt-4">
                <Link href="/products">Browse Products</Link>
              </Button>
            </Card>
          ) : (
            <form onSubmit={handleCheckoutSubmit} className="mt-6 grid gap-8 lg:grid-cols-12">
              <Card className="space-y-4 p-6 lg:col-span-7">
                <h2 className="text-lg font-bold text-brand-black">Delivery &amp; Contact Information</h2>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="name">Customer Name *</Label>
                    <Input id="name" required value={recipientName} onChange={(e) => setRecipientName(e.target.value)} className="mt-1" />
                  </div>
                  <div>
                    <Label htmlFor="email">Email *</Label>
                    <Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1" />
                  </div>
                  <div>
                    <Label htmlFor="phone">Phone (WhatsApp) *</Label>
                    <Input id="phone" required value={phone} onChange={(e) => setPhone(e.target.value)} className="mt-1" />
                  </div>
                  <div>
                    <Label htmlFor="pin">PIN Code *</Label>
                    <Input id="pin" required value={pinCode} onChange={(e) => setPinCode(e.target.value)} className="mt-1" />
                  </div>
                </div>

                <div>
                  <Label htmlFor="addr">Delivery Address *</Label>
                  <Input id="addr" required value={addressLine} onChange={(e) => setAddressLine(e.target.value)} className="mt-1" />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="city">City *</Label>
                    <Input id="city" required value={city} onChange={(e) => setCity(e.target.value)} className="mt-1" />
                  </div>
                  <div>
                    <Label htmlFor="district">District *</Label>
                    <Input id="district" required value={district} onChange={(e) => setDistrict(e.target.value)} className="mt-1" />
                  </div>
                  <div>
                    <Label htmlFor="state">State *</Label>
                    <Input id="state" required value={stateName} onChange={(e) => setStateName(e.target.value)} className="mt-1" />
                  </div>
                  <div>
                    <Label htmlFor="country">Country *</Label>
                    <Input id="country" required value={country} onChange={(e) => setCountry(e.target.value)} className="mt-1" />
                  </div>
                </div>

                <div>
                  <Label htmlFor="notes">Order Notes</Label>
                  <Textarea id="notes" value={orderNotes} onChange={(e) => setOrderNotes(e.target.value)} className="mt-1" />
                </div>
              </Card>

              <div className="lg:col-span-5">
                <Card className="p-6">
                  <h2 className="text-lg font-bold text-brand-black">Order Summary</h2>
                  <div className="mt-4 divide-y divide-neutral-100">
                    {items.map((item) => (
                      <div key={item.id} className="flex justify-between py-2.5 text-sm">
                        <div>
                          <p className="font-semibold text-brand-black">{item.productName}</p>
                          <p className="text-xs text-neutral-500">
                            Qty: {item.quantity} ({item.productType})
                          </p>
                        </div>
                        <span className="font-semibold">
                          {formatCurrency(item.unitPrice * item.quantity)}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="mt-4 rounded-lg bg-brand-light-grey p-3 text-xs text-neutral-600">
                    <ShieldCheck className="mr-1 inline h-4 w-4 text-brand-gold-hover" />
                    Prices, delivery charges, and taxes are re-validated from the database on the server before payment.
                  </div>

                  {error && (
                    <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                      {error}
                    </p>
                  )}

                  <Button type="submit" size="lg" disabled={submitting} className="mt-6 w-full">
                    <Lock className="h-4 w-4" />
                    {submitting
                      ? "Processing..."
                      : items.some((i) => i.requiresQuotation)
                      ? "Submit Quotation Request"
                      : "Pay Securely with Razorpay"}
                  </Button>
                </Card>
              </div>
            </form>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}
