"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, MessageCircle, ShieldCheck } from "lucide-react";
import { Navbar } from "@/components/storefront/Navbar";
import { Footer } from "@/components/storefront/Footer";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/input";
import { useCart } from "@/hooks/use-cart";
import { formatCurrency } from "@/lib/utils";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { buildWhatsAppOrderMessage, buildWhatsAppRedirectUrl } from "@/lib/whatsapp/order-link";

export default function CheckoutPage() {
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
  const [acceptedPolicies, setAcceptedPolicies] = useState(false);

  const [storeConfig, setStoreConfig] = useState<{ whatsapp_number?: string; business_name?: string }>({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [whatsappRedirectUrl, setWhatsappRedirectUrl] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/store-settings")
      .then((r) => (r.ok ? r.json() : {}))
      .then((d: { whatsapp_number?: string; business_name?: string }) => setStoreConfig(d))
      .catch(() => {});

    const supabase = createBrowserSupabaseClient();
    if (!supabase) return;
    supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) return;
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
  }, []);

  const handleCheckoutSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!acceptedPolicies) {
      setError("Please agree to the Terms & Conditions, Privacy Policy, and Cancellation & Refund Policy.");
      return;
    }

    setSubmitting(true);
    const msg = buildWhatsAppOrderMessage({
      businessName: storeConfig.business_name,
      items: items.map((i) => ({
        productName: i.productName,
        sku: i.sku,
        productType: i.productType,
        quantity: i.quantity,
        unitPrice: i.unitPrice,
        customization: i.customization,
      })),
      customer: {
        name: recipientName,
        phone,
        email,
        addressLine,
        city,
        district,
        state: stateName,
        pinCode,
        country,
        notes: orderNotes,
      },
    });
    const waUrl = buildWhatsAppRedirectUrl(storeConfig.whatsapp_number, msg);
    clearCart();
    setWhatsappRedirectUrl(waUrl);
    setSubmitting(false);
    window.location.assign(waUrl);
  };

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <Navbar />
      <main className="flex-1 bg-brand-light-grey py-10">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <h1 className="text-3xl font-bold text-brand-black">Order Confirmation &amp; Payment</h1>

          {whatsappRedirectUrl ? (
            <Card className="mt-6 max-w-2xl border-brand-gold p-8">
              <CheckCircle2 className="h-10 w-10 text-emerald-600" />
              <h2 className="mt-3 text-2xl font-bold text-brand-black">
                Redirected to WhatsApp for Payment &amp; Confirmation
              </h2>
              <p className="mt-2 text-sm text-neutral-600">
                Complete your payment and confirm your specifications on WhatsApp. Once confirmed, our admin will enter your order in the system and send you your unique <strong>Order ID (GC-YYYY-NNNNN)</strong> so you can track production live.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Button asChild>
                  <a href={whatsappRedirectUrl} target="_blank" rel="noopener noreferrer">
                    <MessageCircle className="h-4 w-4" />
                    Open WhatsApp Chat
                  </a>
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

                  <label className="mt-4 flex items-start gap-2.5 text-xs leading-relaxed text-neutral-600">
                    <input
                      type="checkbox"
                      required
                      checked={acceptedPolicies}
                      onChange={(e) => setAcceptedPolicies(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-neutral-300 text-brand-black focus:ring-brand-gold"
                    />
                    <span>
                      I agree to the{" "}
                      <Link
                        href="/terms-and-conditions"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-semibold text-brand-gold-hover underline-offset-2 hover:underline"
                      >
                        Terms &amp; Conditions
                      </Link>
                      ,{" "}
                      <Link
                        href="/privacy-policy"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-semibold text-brand-gold-hover underline-offset-2 hover:underline"
                      >
                        Privacy Policy
                      </Link>
                      , and{" "}
                      <Link
                        href="/cancellation-and-refund-policy"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-semibold text-brand-gold-hover underline-offset-2 hover:underline"
                      >
                        Cancellation &amp; Refund Policy
                      </Link>
                      .
                    </span>
                  </label>

                  {error && (
                    <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                      {error}
                    </p>
                  )}

                  <Button type="submit" size="lg" disabled={submitting} className="mt-6 w-full">
                    <MessageCircle className="h-4 w-4" />
                    {submitting ? "Opening WhatsApp..." : "Confirm & Pay on WhatsApp"}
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
