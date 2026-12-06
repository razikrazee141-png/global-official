import { NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { trackOrderRequestOtpSchema } from "@/lib/validators/schemas";
import { createTrackingOtpChallenge } from "@/services/orders.service";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { normalizePhone } from "@/lib/utils";
import { isWhatsAppConfigured } from "@/lib/env";

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const limit = checkRateLimit(`track-otp:${ip}`, 10, 60_000);
  if (!limit.allowed) {
    return NextResponse.json({ error: "Too many tracking OTP requests. Try again later." }, { status: 429 });
  }

  const body = await request.json().catch(() => null);
  const parsed = trackOrderRequestOtpSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid order ID or phone." },
      { status: 400 }
    );
  }

  const db = createServiceRoleClient();
  if (!db) {
    return NextResponse.json(
      { error: "Supabase database credentials are awaiting configuration in .env.local." },
      { status: 503 }
    );
  }

  const { data: order } = await db
    .from("orders")
    .select("order_number, customer_phone")
    .eq("order_number", parsed.data.orderNumber.toUpperCase())
    .maybeSingle();

  if (!order || normalizePhone(order.customer_phone) !== normalizePhone(parsed.data.phone)) {
    return NextResponse.json(
      { error: "No matching order found for that Order ID and mobile number." },
      { status: 404 }
    );
  }

  const challenge = createTrackingOtpChallenge(order.order_number, order.customer_phone);

  // Note: If WhatsApp is not configured yet, return devOtpPreview only when awaiting credentials so testing works transparently.
  return NextResponse.json({
    challengeToken: challenge.challengeToken,
    expiresAt: challenge.expiresAt,
    devOtpPreview: isWhatsAppConfigured() ? undefined : challenge.otp,
  });
}
