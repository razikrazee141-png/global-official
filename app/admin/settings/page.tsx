"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Settings } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/input";
import { DEFAULT_STORE_SETTINGS } from "@/lib/catalog/fallback-catalog";
import type { StoreSettings } from "@/types/database";

export default function AdminSettingsPage() {
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_STORE_SETTINGS);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/admin/settings")
      .then((r) => r.json())
      .then((d: { settings?: StoreSettings; error?: string }) => {
        if (d.settings) setSettings(d.settings);
        else if (d.error) setFeedback(d.error);
      })
      .catch(() => {});
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const res = await fetch("/api/admin/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(settings),
    });
    const data = (await res.json()) as { error?: string };
    setFeedback(res.ok ? "Store settings updated." : data.error || "Failed to update settings.");
  };

  return (
    <div className="min-h-screen bg-brand-light-grey px-4 py-8 sm:px-8">
      <div className="mx-auto max-w-4xl space-y-6">
        <div>
          <Link href="/admin" className="text-xs font-semibold text-brand-gold-hover hover:underline">
            ← Back to Admin Dashboard
          </Link>
          <h1 className="mt-1 flex items-center gap-2 text-2xl font-bold text-brand-black">
            <Settings className="h-6 w-6 text-brand-gold-hover" /> Super Admin Store &amp; Integration Settings
          </h1>
          <p className="text-sm text-neutral-600">
            API secrets (Supabase service role, Razorpay secret, Meta access token) are strictly managed in server environment variables.
          </p>
        </div>

        {feedback && <Card className="border-brand-gold bg-brand-gold-soft p-3 text-xs font-semibold">{feedback}</Card>}

        <Card className="p-6">
          <form onSubmit={handleSave} className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label>Business Name</Label>
              <Input value={settings.business_name} onChange={(e) => setSettings({ ...settings, business_name: e.target.value })} className="mt-1" />
            </div>
            <div>
              <Label>Tagline</Label>
              <Input value={settings.tagline} onChange={(e) => setSettings({ ...settings, tagline: e.target.value })} className="mt-1" />
            </div>
            <div>
              <Label>Contact Number</Label>
              <Input value={settings.contact_phone} onChange={(e) => setSettings({ ...settings, contact_phone: e.target.value })} className="mt-1" />
            </div>
            <div>
              <Label>WhatsApp Number</Label>
              <Input value={settings.whatsapp_number} onChange={(e) => setSettings({ ...settings, whatsapp_number: e.target.value })} className="mt-1" />
            </div>
            <div>
              <Label>Business Email</Label>
              <Input value={settings.business_email} onChange={(e) => setSettings({ ...settings, business_email: e.target.value })} className="mt-1" />
            </div>
            <div>
              <Label>Tax Percentage (%)</Label>
              <Input type="number" step="0.1" value={settings.tax_percentage} onChange={(e) => setSettings({ ...settings, tax_percentage: Number(e.target.value) })} className="mt-1" />
            </div>
            <div>
              <Label>Default Delivery Charge (INR)</Label>
              <Input type="number" value={settings.default_delivery_charge} onChange={(e) => setSettings({ ...settings, default_delivery_charge: Number(e.target.value) })} className="mt-1" />
            </div>
            <div>
              <Label>Free Delivery Threshold (INR)</Label>
              <Input type="number" value={settings.free_delivery_threshold} onChange={(e) => setSettings({ ...settings, free_delivery_threshold: Number(e.target.value) })} className="mt-1" />
            </div>
            <div className="sm:col-span-2">
              <Label>Business Address</Label>
              <Textarea value={settings.address} onChange={(e) => setSettings({ ...settings, address: e.target.value })} className="mt-1" />
            </div>
            <div className="sm:col-span-2">
              <Button type="submit" size="lg">Save Configuration</Button>
            </div>
          </form>
        </Card>
      </div>
    </div>
  );
}
