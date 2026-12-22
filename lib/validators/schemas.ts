import { z } from "zod";

export const shippingAddressSchema = z.object({
  recipient_name: z.string().trim().min(2, "Full name is required").max(120),
  email: z.string().trim().email("Valid email is required"),
  phone: z.string().trim().regex(/^[+]?[\d\s-]{10,16}$/, "Valid phone number is required"),
  address_line: z.string().trim().min(5, "Delivery address is required").max(300),
  city: z.string().trim().min(2, "City is required").max(80),
  district: z.string().trim().min(2, "District is required").max(80),
  state: z.string().trim().min(2, "State is required").max(80),
  pin_code: z.string().trim().regex(/^\d{4,10}$/, "Valid PIN code is required"),
  country: z.string().trim().min(2).max(60).default("India"),
});

export const customizationSchema = z.object({
  businessName: z.string().trim().max(120).optional(),
  contactNumber: z.string().trim().max(20).optional(),
  location: z.string().trim().max(120).optional(),
  shape: z.string().trim().max(80).optional(),
  designInstructions: z.string().trim().max(1000).optional(),
  frontSideRequirements: z.string().trim().max(500).optional(),
  backSideRequirements: z.string().trim().max(500).optional(),
  selectedColors: z.array(z.string().trim().max(50)).max(10).optional(),
  additionalInstructions: z.string().trim().max(1000).optional(),
  uploadedFiles: z
    .array(
      z.object({
        fileName: z.string().min(1).max(200),
        mimeType: z.string().min(1).max(80),
        sizeBytes: z.number().int().positive(),
        storagePath: z.string().min(1).max(400),
        fileKind: z.enum(["logo", "reference_image", "other"]),
      })
    )
    .max(10)
    .optional(),
});

export const checkoutItemSchema = z.object({
  productId: z.string().uuid(),
  quantity: z.number().int().min(1).max(50000),
  customization: customizationSchema.optional(),
});

export const onlineCheckoutSchema = z.object({
  items: z.array(checkoutItemSchema).min(1, "Cart cannot be empty").max(50),
  shippingAddress: shippingAddressSchema,
  orderNotes: z.string().trim().max(1000).optional(),
  discountCode: z.string().trim().max(40).optional(),
});

export const offlineOrderSchema = z.object({
  customerId: z.string().uuid().optional().nullable(),
  customerName: z.string().trim().min(2).max(120),
  customerEmail: z.string().trim().email().optional().or(z.literal("")),
  customerPhone: z.string().trim().regex(/^[+]?[\d\s-]{10,16}$/),
  businessName: z.string().trim().max(120).optional(),
  shippingAddress: shippingAddressSchema.partial().optional(),
  items: z
    .array(
      z.object({
        productId: z.string().uuid().optional().nullable(),
        productName: z.string().trim().min(2).max(160),
        sku: z.string().trim().max(60).optional(),
        productType: z.enum(["ready_made", "customized"]),
        quantity: z.number().int().min(1).max(100000),
        unitPrice: z.number().min(0),
        customization: customizationSchema.optional(),
      })
    )
    .min(1),
  discountAmount: z.number().min(0).default(0),
  deliveryCharge: z.number().min(0).default(0),
  taxAmount: z.number().min(0).default(0),
  advancePaid: z.number().min(0).default(0),
  paymentMethod: z.enum(["cash", "upi", "bank_transfer", "razorpay", "other"]).default("cash"),
  transactionReference: z.string().trim().max(120).optional(),
  estimatedCompletionDate: z.string().optional().nullable(),
  internalNotes: z.string().trim().max(2000).optional(),
  customerNotes: z.string().trim().max(1000).optional(),
});

export const updateOrderStatusSchema = z.object({
  orderStatus: z
    .enum([
      "pending_confirmation",
      "confirmed",
      "design_pending",
      "design_approval",
      "production",
      "quality_check",
      "ready",
      "completed",
      "on_hold",
      "cancelled",
    ])
    .optional(),
  fulfillmentStatus: z
    .enum(["pending", "packed", "shipped", "out_for_delivery", "delivered", "returned"])
    .optional(),
  quotationStatus: z.enum(["not_required", "pending_review", "approved", "rejected"]).optional(),
  approvedTotalAmount: z.number().positive().optional(),
  estimatedCompletionDate: z.string().optional().nullable(),
  note: z.string().trim().max(1000).optional(),
  isCustomerVisible: z.boolean().default(true),
  sendWhatsApp: z.boolean().default(true),
});

export const recordPaymentSchema = z.object({
  orderId: z.string().uuid(),
  amount: z.number().positive("Payment amount must be greater than zero"),
  paymentMethod: z.enum(["cash", "upi", "bank_transfer", "razorpay", "other"]),
  paymentStage: z.enum(["advance", "balance", "full", "additional"]).default("balance"),
  transactionReference: z.string().trim().max(120).optional(),
  notes: z.string().trim().max(500).optional(),
});

export const refundSchema = z.object({
  orderId: z.string().uuid(),
  paymentId: z.string().uuid(),
  amount: z.number().positive(),
  reason: z.string().trim().min(3).max(500),
});

export const productSpecificationSchema = z.object({
  label: z.string().trim().min(1, "Specification label is required").max(80),
  value: z.string().trim().min(1, "Specification value is required").max(240),
});

export const productUpsertSchema = z
  .object({
    category_id: z.string().uuid().nullable().optional(),
    sku: z.string().trim().min(2, "SKU is required").max(60),
    name: z.string().trim().min(2, "Product name is required").max(160),
    slug: z.string().trim().max(180).optional(),
    short_description: z.string().trim().max(300).nullable().optional(),
    description: z.string().trim().max(4000).nullable().optional(),
    product_type: z.enum(["ready_made", "customized"]),
    base_price: z.number().min(0, "Price cannot be negative"),
    requires_quotation: z.boolean().default(false),
    min_quantity: z.number().int().min(1, "Minimum quantity must be at least 1").default(1),
    max_quantity: z.number().int().min(1).default(10000),
    stock_quantity: z.number().int().min(0, "Stock cannot be negative").default(0),
    track_inventory: z.boolean().default(false),
    available_shapes: z.array(z.string().trim().min(1)).default([]),
    available_colors: z.array(z.string().trim().min(1)).default([]),
    specifications: z.array(productSpecificationSchema).default([]),
    customization_schema: z.record(z.unknown()).optional(),
    is_featured: z.boolean().default(false),
    is_active: z.boolean().default(true),
    is_archived: z.boolean().default(false),
    image_paths: z.array(z.string().trim().min(1)).max(12).optional(),
  })
  .refine((data) => data.max_quantity >= data.min_quantity, {
    message: "Maximum order quantity must be greater than or equal to minimum order quantity",
    path: ["max_quantity"],
  });

export const productPatchSchema = z
  .object({
    category_id: z.string().uuid().nullable().optional(),
    sku: z.string().trim().min(2).max(60).optional(),
    name: z.string().trim().min(2).max(160).optional(),
    slug: z.string().trim().min(2).max(180).optional(),
    short_description: z.string().trim().max(300).nullable().optional(),
    description: z.string().trim().max(4000).nullable().optional(),
    product_type: z.enum(["ready_made", "customized"]).optional(),
    base_price: z.number().min(0).optional(),
    requires_quotation: z.boolean().optional(),
    min_quantity: z.number().int().min(1).optional(),
    max_quantity: z.number().int().min(1).optional(),
    stock_quantity: z.number().int().min(0).optional(),
    track_inventory: z.boolean().optional(),
    available_shapes: z.array(z.string().trim().min(1)).optional(),
    available_colors: z.array(z.string().trim().min(1)).optional(),
    specifications: z.array(productSpecificationSchema).optional(),
    customization_schema: z.record(z.unknown()).optional(),
    is_featured: z.boolean().optional(),
    is_active: z.boolean().optional(),
    is_archived: z.boolean().optional(),
    image_paths: z.array(z.string().trim().min(1)).max(12).optional(),
  })
  .refine(
    (data) =>
      data.min_quantity === undefined ||
      data.max_quantity === undefined ||
      data.max_quantity >= data.min_quantity,
    {
      message: "Maximum order quantity must be greater than or equal to minimum order quantity",
      path: ["max_quantity"],
    }
  );

export const trackOrderRequestOtpSchema = z.object({
  orderNumber: z.string().trim().regex(/^GC-\d{4}-\d{5}$/i, "Enter a valid Order ID (e.g., GC-2026-00001)"),
  phone: z.string().trim().regex(/^[+]?[\d\s-]{10,16}$/, "Enter registered mobile number"),
});

export const trackOrderVerifyOtpSchema = trackOrderRequestOtpSchema.extend({
  otp: z.string().trim().regex(/^\d{6}$/, "Enter 6-digit OTP"),
});

export const categoryUpsertSchema = z.object({
  name: z.string().trim().min(2, "Category name is required").max(80),
  slug: z.string().trim().max(100).optional(),
  description: z.string().trim().max(300).nullable().optional(),
  image_url: z.string().trim().max(1000).nullable().optional(),
});
