import { describe, it } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import {
  STARTER_CATEGORIES,
  STARTER_PRODUCTS,
  DEFAULT_STORE_SETTINGS,
} from "@/lib/catalog/fallback-catalog";
import { calculateServerOrderTotals, PricingValidationError } from "@/services/pricing.service";
import {
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
} from "@/services/payments.service";
import {
  createTrackingOtpChallenge,
  formatOrderNumber,
  mapStatusChangeToWhatsAppEvent,
  verifyTrackingOtpChallenge,
} from "@/services/orders.service";
import { roleHasPermission } from "@/lib/auth/permissions";
import {
  deriveOrderStaffState,
  getStaffStateDbPatch,
  STAFF_ORDER_STATES,
  toStaffOrderView,
} from "@/lib/orders/staff-state";
import {
  buildMetaWhatsAppTemplatePayload,
  dispatchWhatsAppNotification,
} from "@/services/whatsapp.service";
import { generateInvoicePdf } from "@/services/invoice.service";
import { buildSalesReport, ordersToCsv } from "@/services/reports.service";
import {
  CUSTOMER_DESIGN_MIME_TYPES,
  PRODUCT_IMAGE_MIME_TYPES,
  validateUploadFile,
} from "@/lib/security/file-validation";
import { resolveUniqueSlug, slugifyProductName } from "@/lib/catalog/slug";
import {
  categoryUpsertSchema,
  offlineOrderSchema,
  onlineCheckoutSchema,
  productPatchSchema,
  productUpsertSchema,
  trackOrderRequestOtpSchema,
} from "@/lib/validators/schemas";
import {
  buildAdminOrderIdWhatsAppUrl,
  buildWhatsAppOrderMessage,
  buildWhatsAppRedirectUrl,
} from "@/lib/whatsapp/order-link";
import type { OrderItemRecord, OrderRecord } from "@/types/database";

describe("1. Server-Side Pricing & Cart Validation", () => {
  it("computes accurate totals, free delivery threshold, and taxes from catalog", () => {
    const readyProduct = STARTER_PRODUCTS.find((p) => p.slug === "signature-gold-hex-keychain")!;
    const result = calculateServerOrderTotals({
      requestedItems: [{ productId: readyProduct.id, quantity: 20 }],
      catalogProducts: STARTER_PRODUCTS,
      settings: DEFAULT_STORE_SETTINGS,
    });

    assert.equal(result.requiresQuotation, false);
    assert.equal(result.subtotalAmount, 2980);
    assert.equal(result.deliveryCharge, 0);
    assert.equal(result.taxAmount, 536.4);
    assert.equal(result.totalAmount, 3516.4);
    assert.equal(result.amountInPaise, 351640);
  });

  it("flags quotation-required custom products so unapproved payments are blocked", () => {
    const metalQuoteProduct = STARTER_PRODUCTS.find(
      (p) => p.slug === "laser-engraved-executive-metal-keychain"
    )!;
    const result = calculateServerOrderTotals({
      requestedItems: [{ productId: metalQuoteProduct.id, quantity: 25 }],
      catalogProducts: STARTER_PRODUCTS,
      settings: DEFAULT_STORE_SETTINGS,
    });
    assert.equal(result.requiresQuotation, true);
  });

  it("rejects quantities below MOQ", () => {
    const customAcrylic = STARTER_PRODUCTS.find(
      (p) => p.slug === "custom-die-cut-acrylic-keychain"
    )!;
    assert.throws(
      () =>
        calculateServerOrderTotals({
          requestedItems: [{ productId: customAcrylic.id, quantity: 5 }],
          catalogProducts: STARTER_PRODUCTS,
          settings: DEFAULT_STORE_SETTINGS,
        }),
      PricingValidationError
    );
  });
});

describe("2. Razorpay Signature & Webhook Verification", () => {
  it("verifies valid payment signature and rejects tampered signatures", () => {
    const secret = "test_rzp_secret_12345";
    const orderId = "order_RzpTest001";
    const paymentId = "pay_RzpTest999";
    const validSig = crypto
      .createHmac("sha256", secret)
      .update(`${orderId}|${paymentId}`)
      .digest("hex");

    assert.equal(
      verifyRazorpayPaymentSignature({
        razorpayOrderId: orderId,
        razorpayPaymentId: paymentId,
        razorpaySignature: validSig,
        secret,
      }),
      true
    );

    assert.equal(
      verifyRazorpayPaymentSignature({
        razorpayOrderId: orderId,
        razorpayPaymentId: "pay_tampered",
        razorpaySignature: validSig,
        secret,
      }),
      false
    );
  });

  it("verifies webhook payload HMAC signature", () => {
    const webhookSecret = "whsec_test_999";
    const rawBody = JSON.stringify({ event: "payment.captured" });
    const sig = crypto.createHmac("sha256", webhookSecret).update(rawBody).digest("hex");

    assert.equal(
      verifyRazorpayWebhookSignature({
        rawBody,
        signatureHeader: sig,
        webhookSecret,
      }),
      true
    );
    assert.equal(
      verifyRazorpayWebhookSignature({
        rawBody,
        signatureHeader: "bad_sig",
        webhookSecret,
      }),
      false
    );
  });
});

describe("3. Unique Order ID Formatting & Tracking OTP", () => {
  it("formats GC-YYYY-NNNNN order IDs consistently", () => {
    assert.equal(formatOrderNumber(2026, 1), "GC-2026-00001");
    assert.equal(formatOrderNumber(2026, 428), "GC-2026-00428");
  });

  it("creates and verifies OTP challenges bound to order number and phone", () => {
    const challenge = createTrackingOtpChallenge("GC-2026-00001", "+91 9876543210");
    assert.match(challenge.otp, /^\d{6}$/);

    assert.equal(
      verifyTrackingOtpChallenge({
        orderNumber: "GC-2026-00001",
        phone: "9876543210",
        otp: challenge.otp,
        challengeToken: challenge.challengeToken,
      }),
      true
    );

    assert.equal(
      verifyTrackingOtpChallenge({
        orderNumber: "GC-2026-00001",
        phone: "9876543210",
        otp: "000000",
        challengeToken: challenge.challengeToken,
      }),
      false
    );
  });

  it("maps status transitions to WhatsApp automation events", () => {
    assert.equal(mapStatusChangeToWhatsAppEvent("production"), "production_started");
    assert.equal(mapStatusChangeToWhatsAppEvent("ready"), "product_ready");
    assert.equal(mapStatusChangeToWhatsAppEvent("completed", "shipped"), "order_shipped");
    assert.equal(mapStatusChangeToWhatsAppEvent("completed", "delivered"), "order_delivered");
  });
});

describe("4. Multi-Admin RBAC Permission Enforcement", () => {
  it("enforces strict role-based boundaries across all 6 admin roles", () => {
    assert.equal(roleHasPermission("super_admin", "admins.manage"), true);
    assert.equal(roleHasPermission("super_admin", "settings.manage"), true);

    assert.equal(roleHasPermission("order_manager", "orders.create_offline"), true);
    assert.equal(roleHasPermission("order_manager", "payments.refund"), false);

    assert.equal(roleHasPermission("production_manager", "production.update"), true);
    assert.equal(roleHasPermission("production_manager", "production.media"), true);
    assert.equal(roleHasPermission("production_manager", "payments.manage"), false);

    assert.equal(roleHasPermission("accounts_manager", "payments.refund"), true);
    assert.equal(roleHasPermission("accounts_manager", "invoices.generate"), true);
    assert.equal(roleHasPermission("accounts_manager", "products.manage"), false);

    assert.equal(roleHasPermission("product_manager", "products.manage"), true);
    assert.equal(roleHasPermission("product_manager", "orders.read"), false);

    assert.equal(roleHasPermission("support_staff", "orders.read"), true);
    assert.equal(roleHasPermission("support_staff", "orders.create_offline"), false);
  });
});

describe("5. WhatsApp Cloud API Payload & Honest Credential Guard", () => {
  it("builds valid Meta WhatsApp Business Cloud API template payload", () => {
    const payload = buildMetaWhatsAppTemplatePayload({
      toPhone: "9876543210",
      templateName: "gc_order_confirmed",
      variables: ["Apex Motors", "GC-2026-00001", "https://globalcreations.in/track-order"],
    });

    assert.equal(payload.messaging_product, "whatsapp");
    assert.equal(payload.to, "919876543210");
    assert.equal(payload.template.name, "gc_order_confirmed");
    assert.equal(payload.template.components[0]?.parameters.length, 3);
  });

  it("reports awaiting_credentials cleanly when Meta credentials are absent", async () => {
    const res = await dispatchWhatsAppNotification({
      recipientPhone: "9876543210",
      eventKey: "order_confirmed",
      variables: ["Test", "GC-2026-00001", "https://localhost:3000/track-order"],
    });
    assert.equal(res.status, "awaiting_credentials");
    assert.equal(res.success, false);
  });
});

describe("6. PDF Invoice Generation & Reporting", () => {
  const sampleOrder: OrderRecord = {
    id: "00000000-0000-0000-0000-000000000001",
    order_number: "GC-2026-00001",
    invoice_number: "INV-GC-2026-00001",
    customer_id: null,
    order_source: "offline",
    customer_name: "Sample Organization",
    customer_email: "client@example.com",
    customer_phone: "9876543210",
    business_name: "Sample Org",
    shipping_address: {
      recipient_name: "Sample Organization",
      phone: "9876543210",
      address_line: "MG Road",
      city: "Bengaluru",
      district: "Bengaluru Urban",
      state: "Karnataka",
      pin_code: "560001",
      country: "India",
    },
    order_status: "ready",
    fulfillment_status: "packed",
    payment_status: "processing",
    quotation_required: false,
    quotation_status: "not_required",
    subtotal_amount: 4500,
    discount_amount: 0,
    delivery_charge: 0,
    tax_amount: 810,
    total_amount: 5310,
    advance_paid: 2500,
    balance_due: 2810,
    estimated_completion_date: "2026-12-20",
    customer_notes: null,
    internal_notes: "Internal test note",
    razorpay_order_id: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  const sampleItems: OrderItemRecord[] = [
    {
      id: "00000000-0000-0000-0000-000000000002",
      order_id: sampleOrder.id,
      product_id: null,
      product_name: "Custom Die-Cut Acrylic Keychain",
      sku: "GC-ACR-CUST-01",
      product_type: "customized",
      quantity: 100,
      unit_price: 45,
      line_total: 4500,
      customization_data: {},
    },
  ];

  it("generates a valid PDF invoice document", async () => {
    const pdf = await generateInvoicePdf({
      order: sampleOrder,
      items: sampleItems,
      payments: [
        {
          payment_method: "upi",
          payment_stage: "advance",
          amount: 2500,
          transaction_reference: "UPI123456",
          gateway_payment_id: null,
          paid_at: new Date().toISOString(),
        },
      ],
      settings: DEFAULT_STORE_SETTINGS,
    });

    const header = Buffer.from(pdf.slice(0, 5)).toString("utf8");
    assert.equal(header, "%PDF-");
    assert.ok(pdf.length > 1000);
  });

  it("aggregates sales reports and exports CSV", () => {
    const summary = buildSalesReport({
      orders: [sampleOrder],
      items: sampleItems,
      payments: [{ payment_method: "upi", amount: 2500, status: "captured" }],
      refunds: [],
    });

    assert.equal(summary.totalOrders, 1);
    assert.equal(summary.offlineOrders, 1);
    assert.equal(summary.pendingOfflineBalances, 2810);
    assert.equal(summary.totalRevenue, 5310);

    const csv = ordersToCsv([sampleOrder]);
    assert.ok(csv.includes("GC-2026-00001"));
    assert.ok(csv.includes("INV-GC-2026-00001"));
  });
});

describe("7. File Upload & Schema Validation + SQL RLS Integrity", () => {
  it("validates allowed JPG/PNG/PDF design uploads and blocks invalid extensions", () => {
    assert.equal(
      validateUploadFile(
        { name: "brand-logo.png", type: "image/png", size: 1024 * 500 },
        { allowedMimeTypes: CUSTOMER_DESIGN_MIME_TYPES, maxSizeMb: 5 }
      ).valid,
      true
    );

    assert.equal(
      validateUploadFile(
        { name: "payload.exe", type: "application/x-msdownload", size: 1024 },
        { allowedMimeTypes: CUSTOMER_DESIGN_MIME_TYPES, maxSizeMb: 5 }
      ).valid,
      false
    );

    assert.equal(
      validateUploadFile(
        { name: "huge.pdf", type: "application/pdf", size: 10 * 1024 * 1024 },
        { allowedMimeTypes: CUSTOMER_DESIGN_MIME_TYPES, maxSizeMb: 5 }
      ).valid,
      false
    );
  });

  it("validates checkout, offline order, and tracking Zod schemas", () => {
    assert.equal(
      trackOrderRequestOtpSchema.safeParse({
        orderNumber: "GC-2026-00001",
        phone: "9876543210",
      }).success,
      true
    );

    assert.equal(
      trackOrderRequestOtpSchema.safeParse({
        orderNumber: "INVALID-1",
        phone: "9876543210",
      }).success,
      false
    );

    assert.equal(
      offlineOrderSchema.safeParse({
        customerName: "Walk-in Shop",
        customerPhone: "9876543210",
        items: [
          {
            productName: "Custom Lanyard",
            productType: "customized",
            quantity: 50,
            unitPrice: 55,
          },
        ],
      }).success,
      true
    );

    assert.equal(
      onlineCheckoutSchema.safeParse({
        items: [],
        shippingAddress: {},
      }).success,
      false
    );
  });

  it("verifies all 24 tables and RLS enablement exist in Supabase migrations", () => {
    const m1 = fs.readFileSync(
      path.join(process.cwd(), "supabase/migrations/0001_initial_schema.sql"),
      "utf8"
    );
    const m2 = fs.readFileSync(
      path.join(process.cwd(), "supabase/migrations/0002_rls_and_storage.sql"),
      "utf8"
    );

    const requiredTables = [
      "profiles",
      "addresses",
      "admin_roles",
      "permissions",
      "role_permissions",
      "admin_memberships",
      "categories",
      "products",
      "product_images",
      "carts",
      "cart_items",
      "orders",
      "order_items",
      "order_status_history",
      "order_files",
      "order_media",
      "payments",
      "refunds",
      "payment_events",
      "whatsapp_logs",
      "notification_templates",
      "delivery_records",
      "admin_activity_logs",
      "store_settings",
    ];

    for (const tbl of requiredTables) {
      assert.ok(m1.includes(`CREATE TABLE IF NOT EXISTS public.${tbl}`), `Missing table ${tbl}`);
      assert.ok(m2.includes(`ALTER TABLE public.${tbl} ENABLE ROW LEVEL SECURITY;`), `Missing RLS ${tbl}`);
    }

    assert.ok(m1.includes("generate_gc_order_number"));
    assert.ok(m1.includes("prevent_order_number_change"));
  });
});

describe("8. Product Management Enhancement: Slugs, Permissions, Archiving & Validation", () => {
  it("generates unique product slugs on name collision", () => {
    assert.equal(slugifyProductName("Custom Gold Hex Keychain!"), "custom-gold-hex-keychain");
    const existing = new Set(["custom-gold-hex-keychain", "custom-gold-hex-keychain-2"]);
    assert.equal(
      resolveUniqueSlug("Custom Gold Hex Keychain", existing),
      "custom-gold-hex-keychain-3"
    );
  });

  it("enforces Super Admin vs Product Manager vs Other Admin product permissions", () => {
    assert.equal(roleHasPermission("super_admin", "products.read"), true);
    assert.equal(roleHasPermission("super_admin", "products.manage"), true);
    assert.equal(roleHasPermission("super_admin", "products.delete_permanent"), true);

    assert.equal(roleHasPermission("product_manager", "products.read"), true);
    assert.equal(roleHasPermission("product_manager", "products.manage"), true);
    assert.equal(roleHasPermission("product_manager", "products.delete_permanent"), false);

    assert.equal(roleHasPermission("order_manager", "products.read"), true);
    assert.equal(roleHasPermission("order_manager", "products.manage"), false);
    assert.equal(roleHasPermission("support_staff", "products.read"), true);
    assert.equal(roleHasPermission("support_staff", "products.manage"), false);
  });

  it("blocks archived products from new purchases while preserving catalog checks", () => {
    const archivedProduct = {
      ...STARTER_PRODUCTS[0],
      is_archived: true,
      is_active: false,
    };
    assert.throws(
      () =>
        calculateServerOrderTotals({
          requestedItems: [{ productId: archivedProduct.id, quantity: 30 }],
          catalogProducts: [archivedProduct],
          settings: DEFAULT_STORE_SETTINGS,
        }),
      PricingValidationError
    );
  });

  it("validates product creation/edit schemas, specs, and image uploads", () => {
    assert.equal(
      productUpsertSchema.safeParse({
        sku: "GC-NEW-01",
        name: "Executive Brass Keychain",
        product_type: "ready_made",
        base_price: 199,
        min_quantity: 1,
        max_quantity: 500,
        stock_quantity: 100,
        specifications: [{ label: "Material", value: "Solid Brass" }],
      }).success,
      true
    );

    // max_quantity < min_quantity must fail validation
    assert.equal(
      productUpsertSchema.safeParse({
        sku: "GC-BAD-01",
        name: "Invalid Range Keychain",
        product_type: "customized",
        base_price: 50,
        min_quantity: 100,
        max_quantity: 50,
      }).success,
      false
    );

    assert.equal(
      productPatchSchema.safeParse({ is_archived: false, is_active: true }).success,
      true
    );

    assert.equal(
      validateUploadFile(
        { name: "keychain-photo.webp", type: "image/webp", size: 512 * 1024 },
        { allowedMimeTypes: PRODUCT_IMAGE_MIME_TYPES, maxSizeMb: 5 }
      ).valid,
      true
    );

    const m4 = fs.readFileSync(
      path.join(process.cwd(), "supabase/migrations/0004_product_permissions.sql"),
      "utf8"
    );
    assert.ok(m4.includes("products.read"));
    assert.ok(m4.includes("products.delete_permanent"));
    assert.ok(m4.includes("products_admin_delete"));
  });
});

describe("9. Users Table, Auth Sync Triggers & Realtime Publication", () => {
  it("defines public.users schema, RLS, triggers, backfill, and realtime publication in 0007", () => {
    const m7 = fs.readFileSync(
      path.join(process.cwd(), "supabase/migrations/0007_users_table_and_sync.sql"),
      "utf8"
    );
    assert.ok(m7.includes("CREATE TABLE IF NOT EXISTS public.users"));
    assert.ok(m7.includes("ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;"));
    assert.ok(m7.includes("users_select_own_or_admin"));
    assert.ok(m7.includes("sync_auth_user_to_public"));
    assert.ok(m7.includes("trg_sync_auth_user_insert"));
    assert.ok(m7.includes("trg_sync_auth_user_login"));
    assert.ok(m7.includes("ALTER PUBLICATION supabase_realtime ADD TABLE public.users"));
  });
});

describe("10. Privacy Policy, Terms & Conditions & Checkout/Register Consent", () => {
  it("provides complete Privacy Policy and Terms & Conditions pages plus consent links", () => {
    const privacy = fs.readFileSync(
      path.join(process.cwd(), "app/privacy-policy/page.tsx"),
      "utf8"
    );
    const terms = fs.readFileSync(
      path.join(process.cwd(), "app/terms-and-conditions/page.tsx"),
      "utf8"
    );
    const registerPage = fs.readFileSync(
      path.join(process.cwd(), "app/register/page.tsx"),
      "utf8"
    );
    const checkoutPage = fs.readFileSync(
      path.join(process.cwd(), "app/checkout/page.tsx"),
      "utf8"
    );

    assert.ok(privacy.includes("Razorpay"));
    assert.ok(privacy.includes("Customer Artwork & Private Storage"));
    assert.ok(privacy.includes("Data Retention & Your Rights"));
    assert.ok(terms.includes("Custom Artwork & Intellectual Property"));
    assert.ok(terms.includes("MOQ, Quotations & Production Approval"));
    assert.ok(terms.includes("Limitation of Liability & Governing Law"));
    assert.ok(registerPage.includes("/privacy-policy") && registerPage.includes("/terms-and-conditions"));
    assert.ok(checkoutPage.includes("/privacy-policy") && checkoutPage.includes("/terms-and-conditions"));
  });
});

describe("11. Updated Product Categories & Category Validation", () => {
  it("replaces removed keychain categories with Magnetic Badge, Mobile Stand, and Customised T-Shirts", () => {
    const slugs = new Set(STARTER_CATEGORIES.map((c) => c.slug));
    const names = new Set(STARTER_CATEGORIES.map((c) => c.name));

    assert.equal(slugs.has("metal-keychains"), false);
    assert.equal(slugs.has("pvc-keychains"), false);
    assert.equal(slugs.has("ready-made-keychains"), false);

    assert.equal(names.has("Magnetic Badge"), true);
    assert.equal(names.has("Mobile Stand"), true);
    assert.equal(names.has("Customised T-Shirts"), true);

    for (const cat of STARTER_CATEGORIES) {
      assert.equal(cat.image_url, `/images/categories/${cat.slug}.jpg`);
      assert.equal(
        fs.existsSync(path.join(process.cwd(), "public", cat.image_url)),
        true,
        `Missing image for ${cat.slug}`
      );
    }

    assert.equal(categoryUpsertSchema.safeParse({ name: "Magnetic Badge" }).success, true);
    assert.equal(categoryUpsertSchema.safeParse({ name: "" }).success, false);

    const m8 = fs.readFileSync(
      path.join(process.cwd(), "supabase/migrations/0008_update_categories.sql"),
      "utf8"
    );
    assert.ok(m8.includes("'metal-keychains', 'pvc-keychains', 'ready-made-keychains'"));
    assert.ok(m8.includes("'Magnetic Badge'"));
    assert.ok(m8.includes("'Mobile Stand'"));
    assert.ok(m8.includes("'Customised T-Shirts'"));
  });
});

describe("12. Direct Order Tracking Without OTP", () => {
  it("supports direct Order ID + phone lookup via /api/track-order and /track-order without OTP", () => {
    const trackPage = fs.readFileSync(
      path.join(process.cwd(), "app/track-order/page.tsx"),
      "utf8"
    );
    const trackApi = fs.readFileSync(
      path.join(process.cwd(), "app/api/track-order/route.ts"),
      "utf8"
    );

    assert.ok(trackPage.includes('fetch("/api/track-order"'));
    assert.equal(trackPage.includes("request-otp"), false);
    assert.equal(trackPage.includes("verify-otp"), false);
    assert.ok(trackApi.includes("normalizePhone(order.customer_phone) !== normalizePhone(parsed.data.phone)"));
    assert.equal(DEFAULT_STORE_SETTINGS.order_processing_config.require_otp_for_tracking, false);
  });
});

describe("13. WhatsApp Order Redirect & Admin Order ID Sharing", () => {
  it("builds formatted WhatsApp order and admin Order ID confirmation URLs", () => {
    const msg = buildWhatsAppOrderMessage({
      businessName: "GLOBAL CREATIONS",
      items: [
        {
          productName: "Custom Die-Cut Acrylic Keychain",
          sku: "GC-ACR-CUST-01",
          productType: "customized",
          quantity: 50,
          unitPrice: 45,
          customization: {
            businessName: "Apex Motors",
            contactNumber: "9876543210",
            shape: "Hexagon",
            selectedColors: ["Black", "Gold"],
            designInstructions: "Print logo both sides",
          },
        },
      ],
    });
    assert.ok(msg.includes("Custom Die-Cut Acrylic Keychain"));
    assert.ok(msg.includes("Apex Motors"));
    assert.ok(msg.includes("Hexagon"));
    assert.ok(msg.includes("Order ID"));

    const customerWa = buildWhatsAppRedirectUrl("9876543210", msg);
    assert.ok(customerWa.startsWith("https://wa.me/919876543210?text="));

    const adminShareWa = buildAdminOrderIdWhatsAppUrl({
      customerPhone: "+91 98765 43210",
      customerName: "Apex Motors",
      orderNumber: "GC-2026-00012",
      totalAmount: 2250,
      advancePaid: 1000,
      balanceDue: 1250,
      trackingUrl: "https://globalcreations.in/track-order",
    });
    assert.ok(adminShareWa.startsWith("https://wa.me/919876543210?text="));
    assert.ok(decodeURIComponent(adminShareWa).includes("GC-2026-00012"));
  });
});

describe("12. Order Status Staff Restricted Role & 5-State Workflow", () => {
  it("grants only orders.read and orders.status_only to order_status_staff", () => {
    assert.equal(roleHasPermission("order_status_staff", "orders.read"), true);
    assert.equal(roleHasPermission("order_status_staff", "orders.status_only"), true);
    assert.equal(roleHasPermission("order_status_staff", "orders.update"), false);
    assert.equal(roleHasPermission("order_status_staff", "orders.create_offline"), false);
    assert.equal(roleHasPermission("order_status_staff", "payments.read"), false);
    assert.equal(roleHasPermission("order_status_staff", "products.manage"), false);
    assert.equal(roleHasPermission("order_status_staff", "reports.view"), false);
    assert.equal(roleHasPermission("order_status_staff", "admins.manage"), false);
    assert.equal(roleHasPermission("super_admin", "orders.status_only"), true);
  });

  it("round-trips all 5 staff order states deterministically and exposes minimal fields only", () => {
    assert.equal(STAFF_ORDER_STATES.length, 5);
    const states = [
      "order_confirmed",
      "printed",
      "payment_pending",
      "dispatched",
      "delivered",
    ] as const;

    for (const s of states) {
      const patch = getStaffStateDbPatch(s);
      const derived = deriveOrderStaffState({
        order_status: patch.order_status ?? "confirmed",
        fulfillment_status: patch.fulfillment_status ?? "pending",
        payment_status: patch.payment_status ?? "paid",
      });
      assert.equal(derived, s);
    }

    const view = toStaffOrderView({
      id: "ord-1",
      order_number: "GC-2026-00099",
      order_status: "ready",
      fulfillment_status: "packed",
      payment_status: "paid",
      updated_at: "2026-12-22T10:00:00Z",
    });
    assert.deepEqual(Object.keys(view).sort(), [
      "id",
      "order_number",
      "staff_state",
      "staff_state_label",
      "updated_at",
    ]);
    assert.equal(view.staff_state, "printed");
    assert.equal(view.staff_state_label, "Printed");

    const m9 = fs.readFileSync(
      path.join(process.cwd(), "supabase/migrations/0009_order_status_staff_role.sql"),
      "utf8"
    );
    assert.ok(m9.includes("order_status_staff"));
    assert.ok(m9.includes("orders.status_only"));
  });
});
