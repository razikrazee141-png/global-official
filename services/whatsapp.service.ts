import { getServerEnv, isWhatsAppConfigured } from "@/lib/env";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { normalizePhone } from "@/lib/utils";

export type WhatsAppEventKey =
  | "order_confirmed"
  | "design_received"
  | "design_approval_required"
  | "advance_payment_received"
  | "production_started"
  | "product_ready"
  | "balance_payment_reminder"
  | "order_shipped"
  | "order_delivered"
  | "refund_confirmation";

export interface SendWhatsAppParams {
  orderId?: string | null;
  recipientPhone: string;
  eventKey: WhatsAppEventKey;
  templateName?: string;
  variables: string[];
  triggeredBy?: string | null;
  retryCount?: number;
}

export interface WhatsAppDispatchResult {
  success: boolean;
  status: "sent" | "failed" | "awaiting_credentials";
  providerMessageId?: string;
  errorMessage?: string;
}

export function buildMetaWhatsAppTemplatePayload(params: {
  toPhone: string;
  templateName: string;
  languageCode?: string;
  variables: string[];
}) {
  return {
    messaging_product: "whatsapp",
    recipient_type: "individual",
    to: normalizePhone(params.toPhone, getServerEnv().whatsappDefaultCountryCode),
    type: "template",
    template: {
      name: params.templateName,
      language: { code: params.languageCode || "en" },
      components:
        params.variables.length > 0
          ? [
              {
                type: "body",
                parameters: params.variables.map((value) => ({
                  type: "text",
                  text: value,
                })),
              },
            ]
          : [],
    },
  };
}

export async function dispatchWhatsAppNotification(
  params: SendWhatsAppParams
): Promise<WhatsAppDispatchResult> {
  const db = createServiceRoleClient();
  const env = getServerEnv();

  let templateName = params.templateName || `gc_${params.eventKey}`;
  let languageCode = "en";
  let isEnabled = true;

  if (db) {
    const { data: tpl } = await db
      .from("notification_templates")
      .select("template_name, language_code, is_enabled")
      .eq("event_key", params.eventKey)
      .maybeSingle();

    if (tpl) {
      templateName = tpl.template_name;
      languageCode = tpl.language_code;
      isEnabled = tpl.is_enabled;
    }
  }

  if (!isEnabled) {
    return {
      success: false,
      status: "failed",
      errorMessage: `Template for ${params.eventKey} is disabled in settings.`,
    };
  }

  const payload = buildMetaWhatsAppTemplatePayload({
    toPhone: params.recipientPhone,
    templateName,
    languageCode,
    variables: params.variables,
  });

  if (!isWhatsAppConfigured()) {
    if (db) {
      await db.from("whatsapp_logs").insert({
        order_id: params.orderId ?? null,
        recipient_phone: payload.to,
        event_key: params.eventKey,
        template_name: templateName,
        payload,
        status: "awaiting_credentials",
        error_message:
          "Meta WhatsApp Business Cloud API credentials (WHATSAPP_PHONE_NUMBER_ID, WHATSAPP_ACCESS_TOKEN) are not configured.",
        retry_count: params.retryCount ?? 0,
        triggered_by: params.triggeredBy ?? null,
      });
    }
    return {
      success: false,
      status: "awaiting_credentials",
      errorMessage: "Awaiting Meta WhatsApp Business Cloud API credentials.",
    };
  }

  const endpoint = `https://graph.facebook.com/${env.whatsappApiVersion}/${env.whatsappPhoneNumberId}/messages`;

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.whatsappAccessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const data = (await res.json()) as {
      messages?: Array<{ id: string }>;
      error?: { message?: string };
    };

    if (!res.ok) {
      const errMsg = data?.error?.message || `Meta API HTTP ${res.status}`;
      if (db) {
        await db.from("whatsapp_logs").insert({
          order_id: params.orderId ?? null,
          recipient_phone: payload.to,
          event_key: params.eventKey,
          template_name: templateName,
          payload,
          status: "failed",
          error_message: errMsg,
          retry_count: params.retryCount ?? 0,
          triggered_by: params.triggeredBy ?? null,
        });
      }
      return { success: false, status: "failed", errorMessage: errMsg };
    }

    const messageId = data.messages?.[0]?.id;
    if (db) {
      await db.from("whatsapp_logs").insert({
        order_id: params.orderId ?? null,
        recipient_phone: payload.to,
        event_key: params.eventKey,
        template_name: templateName,
        payload,
        status: "sent",
        provider_message_id: messageId ?? null,
        retry_count: params.retryCount ?? 0,
        triggered_by: params.triggeredBy ?? null,
      });
    }

    return {
      success: true,
      status: "sent",
      providerMessageId: messageId,
    };
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : "Network error dispatching WhatsApp";
    if (db) {
      await db.from("whatsapp_logs").insert({
        order_id: params.orderId ?? null,
        recipient_phone: payload.to,
        event_key: params.eventKey,
        template_name: templateName,
        payload,
        status: "failed",
        error_message: errMsg,
        retry_count: params.retryCount ?? 0,
        triggered_by: params.triggeredBy ?? null,
      });
    }
    return { success: false, status: "failed", errorMessage: errMsg };
  }
}
