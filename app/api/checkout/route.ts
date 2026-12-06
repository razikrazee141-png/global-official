import { NextResponse } from "next/server";
import { createServerSupabaseClient, createServiceRoleClient } from "@/lib/supabase/server";
import { getIntegrationStatus, getPublicEnv } from "@/lib/env";
import { onlineCheckoutSchema } from "@/lib/validators/schemas";
import { calculateServerOrderTotals, PricingValidationError } from "@/services/pricing.service";
import { createRazorpayOrder } from "@/services/payments.service";
import { getStoreSettings } from "@/services/catalog.service";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import type { Product } from "@/types/database";

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const limit = checkRateLimit(`checkout:${ip}`, 15, 60_000);
  if (!limit.allowed) {
    return NextResponse.json({ error: "Too many checkout attempts. Please wait." }, { status: 429 });
  }

  const status = getIntegrationStatus();
  if (!status.supabaseAdmin) {
    return NextResponse.json(
      {
        error: "Supabase database credentials are not configured yet in .env.local.",
        awaitingCredentials: true,
      },
      { status: 503 }
    );
  }

  const supabase = await createServerSupabaseClient();
  const { data: authData } = (await supabase?.auth.getUser()) ?? { data: { user: null } };
  if (!authData.user) {
    return NextResponse.json({ error: "Authentication required at checkout." }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = onlineCheckoutSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid checkout details." },
      { status: 400 }
    );
  }

  const db = createServiceRoleClient();
  if (!db) {
    return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
  }

  const productIds = parsed.data.items.map((i) => i.productId);
  const { data: dbProducts, error: prodErr } = await db
    .from("products")
    .select("*")
    .in("id", productIds);

  if (prodErr || !dbProducts) {
    return NextResponse.json({ error: "Failed to verify catalog products." }, { status: 500 });
  }

  const { settings } = await getStoreSettings();

  let calc;
  try {
    calc = calculateServerOrderTotals({
      requestedItems: parsed.data.items.map((i) => ({
        productId: i.productId,
        quantity: i.quantity,
      })),
      catalogProducts: dbProducts as Product[],
      settings,
    });
  } catch (err) {
    if (err instanceof PricingValidationError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    throw err;
  }

  const addr = parsed.data.shippingAddress;
  const businessName =
    parsed.data.items.find((i) => i.customization?.businessName)?.customization?.businessName ||
    null;

  // Insert order (PostgreSQL trigger generates immutable GC-YYYY-NNNNN)
  const { data: createdOrder, error: orderErr } = await db
    .from("orders")
    .insert({
      customer_id: authData.user.id,
      order_source: "online",
      customer_name: addr.recipient_name,
      customer_email: addr.email,
      customer_phone: addr.phone,
      business_name: businessName,
      shipping_address: addr,
      order_status: calc.requiresQuotation ? "design_pending" : "pending_confirmation",
      fulfillment_status: "pending",
      payment_status: "pending",
      quotation_required: calc.requiresQuotation,
      quotation_status: calc.requiresQuotation ? "pending_review" : "not_required",
      subtotal_amount: calc.subtotalAmount,
      discount_amount: calc.discountAmount,
      delivery_charge: calc.deliveryCharge,
      tax_amount: calc.taxAmount,
      total_amount: calc.totalAmount,
      advance_paid: 0,
      balance_due: calc.totalAmount,
      customer_notes: parsed.data.orderNotes || null,
    })
    .select("*")
    .single();

  if (orderErr || !createdOrder) {
    return NextResponse.json(
      { error: orderErr?.message || "Failed to create order record." },
      { status: 500 }
    );
  }

  // Insert order items & uploaded file refs
  for (let idx = 0; idx < calc.items.length; idx++) {
    const priced = calc.items[idx];
    const reqItem = parsed.data.items[idx];

    const { data: insertedItem } = await db
      .from("order_items")
      .insert({
        order_id: createdOrder.id,
        product_id: priced.productId,
        product_name: priced.productName,
        sku: priced.sku,
        product_type: priced.productType,
        quantity: priced.quantity,
        unit_price: priced.unitPrice,
        line_total: priced.lineTotal,
        customization_data: reqItem.customization ?? {},
      })
      .select("id")
      .single();

    const files = reqItem.customization?.uploadedFiles ?? [];
    if (files.length > 0) {
      await db.from("order_files").insert(
        files.map((f) => ({
          order_id: createdOrder.id,
          order_item_id: insertedItem?.id ?? null,
          uploaded_by: authData.user.id,
          file_kind: f.fileKind,
          file_name: f.fileName,
          mime_type: f.mimeType,
          file_size_bytes: f.sizeBytes,
          storage_bucket: "customer-designs",
          storage_path: f.storagePath,
        }))
      );
    }
  }

  await db.from("order_status_history").insert({
    order_id: createdOrder.id,
    status_category: calc.requiresQuotation ? "quotation" : "order",
    previous_status: null,
    new_status: calc.requiresQuotation ? "pending_review" : "pending_confirmation",
    note: calc.requiresQuotation
      ? "Custom quotation request submitted; awaiting admin pricing approval."
      : "Online order initiated; awaiting Razorpay payment verification.",
    is_customer_visible: true,
    changed_by: authData.user.id,
  });

  if (calc.requiresQuotation) {
    return NextResponse.json({
      orderId: createdOrder.id,
      orderNumber: createdOrder.order_number,
      quotationRequired: true,
      totalAmount: calc.totalAmount,
    });
  }

  if (!status.razorpay) {
    return NextResponse.json({
      orderId: createdOrder.id,
      orderNumber: createdOrder.order_number,
      quotationRequired: false,
      awaitingCredentials: true,
      error: "Razorpay credentials are awaiting configuration in .env.local.",
    });
  }

  const rzpOrder = await createRazorpayOrder({
    amountInPaise: calc.amountInPaise,
    receipt: createdOrder.order_number,
    notes: {
      orderId: createdOrder.id,
      orderNumber: createdOrder.order_number,
    },
  });

  await db
    .from("orders")
    .update({ razorpay_order_id: rzpOrder.id })
    .eq("id", createdOrder.id);

  return NextResponse.json({
    orderId: createdOrder.id,
    orderNumber: createdOrder.order_number,
    quotationRequired: false,
    razorpayOrderId: rzpOrder.id,
    razorpayKeyId: getPublicEnv().razorpayKeyId,
    amountInPaise: rzpOrder.amount,
    totalAmount: calc.totalAmount,
  });
}
