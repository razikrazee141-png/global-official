export type ProductType = "ready_made" | "customized";
export type OrderSource = "online" | "offline";

export type OrderStatus =
  | "pending_confirmation"
  | "confirmed"
  | "design_pending"
  | "design_approval"
  | "production"
  | "quality_check"
  | "ready"
  | "completed"
  | "on_hold"
  | "cancelled";

export type FulfillmentStatus =
  | "pending"
  | "packed"
  | "shipped"
  | "out_for_delivery"
  | "delivered"
  | "returned";

export type PaymentStatus =
  | "pending"
  | "processing"
  | "paid"
  | "failed"
  | "partially_refunded"
  | "refunded";

export type QuotationStatus =
  | "not_required"
  | "pending_review"
  | "approved"
  | "rejected";

export type OrderStaffState =
  | "order_confirmed"
  | "printed"
  | "payment_pending"
  | "dispatched"
  | "delivered";

export type AdminRoleSlug =
  | "super_admin"
  | "order_manager"
  | "production_manager"
  | "accounts_manager"
  | "product_manager"
  | "support_staff"
  | "order_status_staff";

export type PermissionCode =
  | "orders.read"
  | "orders.create_offline"
  | "orders.update"
  | "orders.status_only"
  | "production.update"
  | "production.media"
  | "products.read"
  | "products.manage"
  | "products.delete_permanent"
  | "payments.read"
  | "payments.manage"
  | "payments.refund"
  | "invoices.generate"
  | "whatsapp.send"
  | "whatsapp.manage"
  | "reports.view"
  | "reports.export"
  | "admins.manage"
  | "settings.manage";

export type PaymentMethod = "razorpay" | "cash" | "upi" | "bank_transfer" | "other";
export type PaymentStage = "advance" | "balance" | "full" | "additional";

export interface UserRecord {
  id: string;
  email: string | null;
  full_name: string;
  business_name: string | null;
  phone: string | null;
  avatar_url: string | null;
  role: string;
  auth_provider: string;
  email_verified: boolean;
  is_active: boolean;
  last_sign_in_at: string | null;
  last_login_ip: string | null;
  login_count: number;
  created_at: string;
  updated_at: string;
  order_count?: number;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  image_url: string | null;
  display_order: number;
  is_active: boolean;
}

export interface ProductImage {
  id: string;
  product_id: string;
  storage_path: string;
  alt_text: string | null;
  is_primary: boolean;
  sort_order: number;
}

export interface ProductSpecification {
  label: string;
  value: string;
}

export interface Product {
  id: string;
  category_id: string | null;
  sku: string;
  name: string;
  slug: string;
  short_description: string | null;
  description: string | null;
  product_type: ProductType;
  base_price: number;
  requires_quotation: boolean;
  min_quantity: number;
  max_quantity: number;
  stock_quantity: number;
  track_inventory: boolean;
  customization_schema: Record<string, unknown> & {
    specifications?: ProductSpecification[];
  };
  available_shapes: string[];
  available_colors: string[];
  is_featured: boolean;
  is_active: boolean;
  is_archived: boolean;
  created_at?: string;
  updated_at?: string;
  historical_order_count?: number;
  category?: Category | null;
  product_images?: ProductImage[];
}

export interface CustomizationInput {
  businessName?: string;
  contactNumber?: string;
  location?: string;
  shape?: string;
  designInstructions?: string;
  frontSideRequirements?: string;
  backSideRequirements?: string;
  selectedColors?: string[];
  additionalInstructions?: string;
  uploadedFiles?: Array<{
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    storagePath: string;
    fileKind: "logo" | "reference_image" | "other";
  }>;
}

export interface CartItem {
  id: string;
  productId: string;
  productName: string;
  productSlug: string;
  sku: string;
  productType: ProductType;
  unitPrice: number;
  requiresQuotation: boolean;
  minQuantity: number;
  maxQuantity: number;
  quantity: number;
  imageUrl: string;
  customization?: CustomizationInput;
}

export interface ShippingAddress {
  recipient_name: string;
  email?: string;
  phone: string;
  address_line: string;
  city: string;
  district: string;
  state: string;
  pin_code: string;
  country: string;
}

export interface OrderRecord {
  id: string;
  order_number: string;
  invoice_number: string;
  customer_id: string | null;
  order_source: OrderSource;
  customer_name: string;
  customer_email: string | null;
  customer_phone: string;
  business_name: string | null;
  shipping_address: ShippingAddress;
  order_status: OrderStatus;
  fulfillment_status: FulfillmentStatus;
  payment_status: PaymentStatus;
  quotation_required: boolean;
  quotation_status: QuotationStatus;
  subtotal_amount: number;
  discount_amount: number;
  delivery_charge: number;
  tax_amount: number;
  total_amount: number;
  advance_paid: number;
  balance_due: number;
  estimated_completion_date: string | null;
  customer_notes: string | null;
  internal_notes: string | null;
  razorpay_order_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface OrderItemRecord {
  id: string;
  order_id: string;
  product_id: string | null;
  product_name: string;
  sku: string | null;
  product_type: ProductType;
  quantity: number;
  unit_price: number;
  line_total: number;
  customization_data: CustomizationInput;
}

export interface OrderStatusHistoryRecord {
  id: string;
  order_id: string;
  status_category: "order" | "fulfillment" | "payment" | "quotation";
  previous_status: string | null;
  new_status: string;
  note: string | null;
  is_customer_visible: boolean;
  created_at: string;
}

export interface StoreSettings {
  id: number;
  business_name: string;
  tagline: string;
  logo_url: string | null;
  contact_phone: string;
  whatsapp_number: string;
  business_email: string;
  address: string;
  social_links: Record<string, string>;
  default_delivery_charge: number;
  free_delivery_threshold: number;
  tax_percentage: number;
  default_min_order_qty: number;
  max_upload_size_mb: number;
  allowed_upload_types: string[];
  order_processing_config: Record<string, unknown>;
  whatsapp_config: Record<string, unknown>;
  payment_config: Record<string, unknown>;
}
