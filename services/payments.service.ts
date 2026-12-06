import crypto from "crypto";
import Razorpay from "razorpay";
import { getServerEnv, isRazorpayConfigured } from "@/lib/env";

export function getRazorpayClient(): Razorpay | null {
  if (!isRazorpayConfigured()) {
    return null;
  }
  const { razorpayKeyId, razorpayKeySecret } = getServerEnv();
  return new Razorpay({
    key_id: razorpayKeyId,
    key_secret: razorpayKeySecret,
  });
}

export async function createRazorpayOrder(params: {
  amountInPaise: number;
  receipt: string;
  notes?: Record<string, string>;
}): Promise<{
  id: string;
  amount: number;
  currency: string;
  receipt: string;
}> {
  const client = getRazorpayClient();
  if (!client) {
    throw new Error("Razorpay credentials are not configured on the server.");
  }

  const created = await client.orders.create({
    amount: params.amountInPaise,
    currency: "INR",
    receipt: params.receipt,
    notes: params.notes ?? {},
  });

  return {
    id: created.id,
    amount: Number(created.amount),
    currency: created.currency,
    receipt: created.receipt ?? params.receipt,
  };
}

/**
 * Constant-time HMAC-SHA256 verification of Razorpay checkout payment signature.
 */
export function verifyRazorpayPaymentSignature(params: {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
  secret?: string;
}): boolean {
  const keySecret = params.secret ?? getServerEnv().razorpayKeySecret;
  if (!keySecret || !params.razorpaySignature) {
    return false;
  }

  const payload = `${params.razorpayOrderId}|${params.razorpayPaymentId}`;
  const expected = crypto.createHmac("sha256", keySecret).update(payload).digest("hex");

  const expectedBuf = Buffer.from(expected, "utf8");
  const actualBuf = Buffer.from(params.razorpaySignature, "utf8");

  if (expectedBuf.length !== actualBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

/**
 * Constant-time HMAC-SHA256 verification of Razorpay webhook payload.
 */
export function verifyRazorpayWebhookSignature(params: {
  rawBody: string;
  signatureHeader: string | null;
  webhookSecret?: string;
}): boolean {
  const secret = params.webhookSecret ?? getServerEnv().razorpayWebhookSecret;
  if (!secret || !params.signatureHeader) {
    return false;
  }

  const expected = crypto.createHmac("sha256", secret).update(params.rawBody).digest("hex");
  const expectedBuf = Buffer.from(expected, "utf8");
  const actualBuf = Buffer.from(params.signatureHeader, "utf8");

  if (expectedBuf.length !== actualBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}
