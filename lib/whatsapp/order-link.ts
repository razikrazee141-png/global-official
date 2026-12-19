import type { CustomizationInput } from "@/types/database";
import { formatCurrency } from "@/lib/utils";

export interface WhatsAppOrderLineItem {
  productName: string;
  sku?: string;
  productType: "ready_made" | "customized";
  quantity: number;
  unitPrice: number;
  customization?: CustomizationInput;
}

export interface WhatsAppCustomerDetails {
  name?: string;
  phone?: string;
  email?: string;
  addressLine?: string;
  city?: string;
  district?: string;
  state?: string;
  pinCode?: string;
  country?: string;
  notes?: string;
}

export function normalizeWhatsAppDigits(phone?: string): string {
  const digits = (phone || "").replace(/\D/g, "");
  if (!digits) return "917204845333";
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export function buildWhatsAppOrderMessage(params: {
  businessName?: string;
  items: WhatsAppOrderLineItem[];
  customer?: WhatsAppCustomerDetails;
}): string {
  const storeName = params.businessName || "GLOBAL CREATIONS";
  const lines: string[] = [
    `Hello ${storeName}, I would like to confirm & pay for my order:`,
    "",
  ];

  let grandTotal = 0;

  params.items.forEach((item, idx) => {
    const lineTotal = Number(item.unitPrice) * item.quantity;
    grandTotal += lineTotal;
    const prefix = params.items.length > 1 ? `${idx + 1}. ` : "";

    lines.push(`${prefix}*${item.productName}*${item.sku ? ` (SKU: ${item.sku})` : ""}`);
    lines.push(`Type: ${item.productType === "customized" ? "Customized" : "Ready-Made"}`);
    lines.push(`Quantity: ${item.quantity} pcs`);
    lines.push(`Est. Amount: ${formatCurrency(lineTotal)}`);

    const c = item.customization;
    if (c) {
      if (c.businessName?.trim()) lines.push(`Business/Org: ${c.businessName.trim()}`);
      if (c.contactNumber?.trim()) lines.push(`Contact No: ${c.contactNumber.trim()}`);
      if (c.location?.trim()) lines.push(`City/Location: ${c.location.trim()}`);
      if (c.shape?.trim()) lines.push(`Shape/Style: ${c.shape.trim()}`);
      if (c.selectedColors?.length) lines.push(`Colors/Finish: ${c.selectedColors.join(", ")}`);
      if (c.frontSideRequirements?.trim()) {
        lines.push(`Front Side: ${c.frontSideRequirements.trim()}`);
      }
      if (c.backSideRequirements?.trim()) {
        lines.push(`Back Side: ${c.backSideRequirements.trim()}`);
      }
      if (c.designInstructions?.trim()) {
        lines.push(`Design Notes: ${c.designInstructions.trim()}`);
      }
      if (c.additionalInstructions?.trim()) {
        lines.push(`Extra Notes: ${c.additionalInstructions.trim()}`);
      }
      if (c.uploadedFiles?.length) {
        lines.push(`Attached Files: ${c.uploadedFiles.map((f) => f.fileName).join(", ")}`);
      }
    }
    lines.push("");
  });

  if (params.items.length > 1) {
    lines.push(`*Estimated Subtotal:* ${formatCurrency(grandTotal)}`);
    lines.push("");
  }

  const cust = params.customer;
  if (cust && (cust.name || cust.phone || cust.addressLine)) {
    lines.push("*Customer & Delivery Details:*");
    if (cust.name) lines.push(`Name: ${cust.name}`);
    if (cust.phone) lines.push(`Phone: ${cust.phone}`);
    if (cust.email) lines.push(`Email: ${cust.email}`);
    const addrParts = [cust.addressLine, cust.city, cust.district, cust.state, cust.pinCode, cust.country]
      .filter(Boolean)
      .join(", ");
    if (addrParts) lines.push(`Address: ${addrParts}`);
    if (cust.notes?.trim()) lines.push(`Order Notes: ${cust.notes.trim()}`);
    lines.push("");
  }

  lines.push("Please share payment details to confirm this order and send my Order ID.");
  return lines.join("\n");
}

export function buildWhatsAppRedirectUrl(whatsappPhone: string | undefined, message: string): string {
  const digits = normalizeWhatsAppDigits(whatsappPhone);
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function buildAdminOrderIdWhatsAppUrl(params: {
  customerPhone: string;
  customerName: string;
  orderNumber: string;
  totalAmount: number;
  advancePaid: number;
  balanceDue: number;
  trackingUrl: string;
}): string {
  const lines = [
    `Hello ${params.customerName}, thank you for ordering with GLOBAL CREATIONS!`,
    "",
    `Your order has been confirmed. Here is your Order ID:`,
    `*Order ID:* ${params.orderNumber}`,
    `Total Amount: ${formatCurrency(params.totalAmount)}`,
    `Amount Paid: ${formatCurrency(params.advancePaid)}`,
    ...(params.balanceDue > 0 ? [`Balance Due: ${formatCurrency(params.balanceDue)}`] : []),
    "",
    `Track your live order status anytime at: ${params.trackingUrl}`,
    `Use Order ID (${params.orderNumber}) and your registered mobile number.`,
  ];

  return buildWhatsAppRedirectUrl(params.customerPhone, lines.join("\n"));
}
