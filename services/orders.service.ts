import crypto from "crypto";
import { getServerEnv } from "@/lib/env";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { normalizePhone } from "@/lib/utils";
import type { OrderStatus, FulfillmentStatus } from "@/types/database";
import type { WhatsAppEventKey } from "@/services/whatsapp.service";

export function formatOrderNumber(year: number, sequenceNumber: number): string {
  if (!Number.isInteger(year) || year < 2000 || year > 9999) {
    throw new Error("Invalid order year");
  }
  if (!Number.isInteger(sequenceNumber) || sequenceNumber < 1) {
    throw new Error("Sequence number must be a positive integer");
  }
  return `GC-${year}-${String(sequenceNumber).padStart(5, "0")}`;
}

export function mapStatusChangeToWhatsAppEvent(
  orderStatus?: OrderStatus,
  fulfillmentStatus?: FulfillmentStatus
): WhatsAppEventKey | null {
  if (fulfillmentStatus === "shipped") return "order_shipped";
  if (fulfillmentStatus === "delivered") return "order_delivered";
  if (orderStatus === "confirmed") return "order_confirmed";
  if (orderStatus === "design_approval") return "design_approval_required";
  if (orderStatus === "production") return "production_started";
  if (orderStatus === "ready") return "product_ready";
  return null;
}

export async function logAdminActivity(params: {
  adminUserId: string;
  action: string;
  entityType: string;
  entityId?: string | null;
  details?: Record<string, unknown>;
  ipAddress?: string | null;
}) {
  const db = createServiceRoleClient();
  if (!db) return;

  await db.from("admin_activity_logs").insert({
    admin_user_id: params.adminUserId,
    action: params.action,
    entity_type: params.entityType,
    entity_id: params.entityId ?? null,
    details: params.details ?? {},
    ip_address: params.ipAddress ?? null,
  });
}

// Signed stateless OTP challenge token for /track-order (valid 10 minutes)
export function createTrackingOtpChallenge(orderNumber: string, phone: string): {
  otp: string;
  challengeToken: string;
  expiresAt: number;
} {
  const secret = getServerEnv().trackingOtpSecret;
  const otp = String(crypto.randomInt(100000, 999999));
  const expiresAt = Date.now() + 10 * 60 * 1000;
  const normalizedPhone = normalizePhone(phone);
  const payload = `${orderNumber.toUpperCase()}|${normalizedPhone}|${otp}|${expiresAt}`;
  const sig = crypto.createHmac("sha256", secret).update(payload).digest("hex");
  const challengeToken = Buffer.from(`${expiresAt}.${sig}`).toString("base64url");
  return { otp, challengeToken, expiresAt };
}

export function verifyTrackingOtpChallenge(params: {
  orderNumber: string;
  phone: string;
  otp: string;
  challengeToken: string;
}): boolean {
  try {
    const secret = getServerEnv().trackingOtpSecret;
    const decoded = Buffer.from(params.challengeToken, "base64url").toString("utf8");
    const [expiresAtStr, sig] = decoded.split(".");
    const expiresAt = Number(expiresAtStr);
    if (!expiresAt || Date.now() > expiresAt || !sig) {
      return false;
    }

    const normalizedPhone = normalizePhone(params.phone);
    const payload = `${params.orderNumber.toUpperCase()}|${normalizedPhone}|${params.otp.trim()}|${expiresAt}`;
    const expected = crypto.createHmac("sha256", secret).update(payload).digest("hex");
    const a = Buffer.from(expected, "utf8");
    const b = Buffer.from(sig, "utf8");
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}
