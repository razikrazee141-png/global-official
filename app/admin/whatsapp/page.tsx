"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { MessageCircle, RefreshCw, Send } from "lucide-react";
import { RealtimeSync } from "@/components/realtime/RealtimeSync";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import type { WhatsAppEventKey } from "@/services/whatsapp.service";

interface WaLog {
  id: string;
  order_id: string | null;
  recipient_phone: string;
  event_key: WhatsAppEventKey;
  template_name: string;
  status: string;
  error_message: string | null;
  retry_count: number;
  created_at: string;
}

interface WaTemplate {
  id: string;
  event_key: string;
  template_name: string;
  body_preview: string;
  is_enabled: boolean;
}

export default function AdminWhatsAppPage() {
  const [logs, setLogs] = useState<WaLog[]>([]);
  const [templates, setTemplates] = useState<WaTemplate[]>([]);
  const [recipientPhone, setRecipientPhone] = useState("");
  const [eventKey, setEventKey] = useState<WhatsAppEventKey>("order_confirmed");
  const [variablesRaw, setVariablesRaw] = useState("Customer, GC-2026-00001, https://globalcreations.in/track-order");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    const res = await fetch("/api/admin/whatsapp");
    const data = (await res.json()) as { logs?: WaLog[]; templates?: WaTemplate[]; error?: string };
    if (res.ok) {
      setLogs(data.logs || []);
      setTemplates(data.templates || []);
    } else {
      setStatusMsg(data.error || "Unable to load WhatsApp logs.");
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleManualSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    const variables = variablesRaw.split(",").map((s) => s.trim()).filter(Boolean);
    const res = await fetch("/api/admin/whatsapp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ recipientPhone, eventKey, variables }),
    });
    const data = (await res.json()) as { status?: string; errorMessage?: string };
    setStatusMsg(`Dispatch status: ${data.status}${data.errorMessage ? ` — ${data.errorMessage}` : ""}`);
    await loadData();
  };

  const handleRetry = async (log: WaLog) => {
    const res = await fetch("/api/admin/whatsapp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        orderId: log.order_id || undefined,
        recipientPhone: log.recipient_phone,
        eventKey: log.event_key,
        variables: [],
        retryLogId: log.id,
      }),
    });
    const data = (await res.json()) as { status?: string };
    setStatusMsg(`Retry result: ${data.status}`);
    await loadData();
  };

  return (
    <div className="min-h-screen bg-brand-light-grey px-4 py-8 sm:px-8">
      <RealtimeSync
        tables={["whatsapp_logs", "notification_templates"]}
        onSync={loadData}
        refreshRouter={false}
        pollIntervalMs={15000}
      />
      <div className="mx-auto max-w-6xl space-y-6">
        <div>
          <Link href="/admin" className="text-xs font-semibold text-brand-gold-hover hover:underline">
            ← Back to Admin Dashboard
          </Link>
          <h1 className="mt-1 text-2xl font-bold text-brand-black">Meta WhatsApp Business Cloud API</h1>
          <p className="text-sm text-neutral-600">
            Template automation across all 10 order, production, balance, and refund events.
          </p>
        </div>

        {statusMsg && (
          <Card className="border-brand-gold bg-brand-gold-soft p-3 text-xs font-semibold">
            {statusMsg}
          </Card>
        )}

        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="p-6 lg:col-span-4">
            <h2 className="flex items-center gap-2 text-base font-bold">
              <Send className="h-4 w-4 text-brand-gold-hover" /> Manual Template Dispatch
            </h2>
            <form onSubmit={handleManualSend} className="mt-4 space-y-3">
              <div>
                <Label>Recipient Phone *</Label>
                <Input required value={recipientPhone} onChange={(e) => setRecipientPhone(e.target.value)} placeholder="+91 98765 43210" className="mt-1" />
              </div>
              <div>
                <Label>Notification Event</Label>
                <select
                  value={eventKey}
                  onChange={(e) => setEventKey(e.target.value as WhatsAppEventKey)}
                  className="mt-1 h-10 w-full rounded-md border border-neutral-300 bg-white px-2 text-sm"
                >
                  {templates.map((t) => (
                    <option key={t.id} value={t.event_key}>
                      {t.event_key} ({t.template_name})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <Label>Template Variables (comma-separated)</Label>
                <Input value={variablesRaw} onChange={(e) => setVariablesRaw(e.target.value)} className="mt-1 text-xs" />
              </div>
              <Button type="submit" className="w-full">
                <MessageCircle className="h-4 w-4" /> Send WhatsApp Template
              </Button>
            </form>
          </Card>

          <Card className="p-6 lg:col-span-8">
            <h2 className="text-base font-bold">Message Delivery &amp; Failure Logs ({logs.length})</h2>
            <div className="mt-4 divide-y divide-neutral-100">
              {logs.map((l) => (
                <div key={l.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-brand-black">{l.recipient_phone}</span>
                      <Badge variant={l.status === "sent" ? "success" : "warning"}>{l.status}</Badge>
                      <span className="font-mono text-neutral-500">{l.template_name}</span>
                    </div>
                    {l.error_message && <p className="mt-0.5 text-red-600">{l.error_message}</p>}
                  </div>
                  {l.status !== "sent" && (
                    <Button type="button" size="sm" variant="outline" onClick={() => handleRetry(l)}>
                      <RefreshCw className="h-3.5 w-3.5" /> Retry ({l.retry_count})
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
