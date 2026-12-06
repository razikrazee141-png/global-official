import type { Product, StoreSettings } from "@/types/database";

export interface PricedLineItem {
  productId: string;
  productName: string;
  sku: string;
  productType: "ready_made" | "customized";
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  requiresQuotation: boolean;
}

export interface ServerOrderCalculation {
  items: PricedLineItem[];
  requiresQuotation: boolean;
  subtotalAmount: number;
  discountAmount: number;
  deliveryCharge: number;
  taxAmount: number;
  totalAmount: number;
  amountInPaise: number;
}

export class PricingValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PricingValidationError";
  }
}

export function roundMoney(val: number): number {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

/**
 * Authoritative server-side cart & checkout calculation.
 * Never trusts prices or totals submitted by the frontend.
 */
export function calculateServerOrderTotals(params: {
  requestedItems: Array<{ productId: string; quantity: number }>;
  catalogProducts: Product[];
  settings: StoreSettings;
  discountPercent?: number;
}): ServerOrderCalculation {
  const { requestedItems, catalogProducts, settings, discountPercent = 0 } = params;

  if (!requestedItems.length) {
    throw new PricingValidationError("Cart is empty.");
  }

  const productMap = new Map(catalogProducts.map((p) => [p.id, p]));
  const pricedItems: PricedLineItem[] = [];
  let requiresQuotation = false;
  let subtotal = 0;

  for (const reqItem of requestedItems) {
    const product = productMap.get(reqItem.productId);
    if (!product || !product.is_active || product.is_archived) {
      throw new PricingValidationError(`Product ${reqItem.productId} is unavailable or archived.`);
    }

    if (!Number.isInteger(reqItem.quantity) || reqItem.quantity < 1) {
      throw new PricingValidationError(`Invalid quantity for ${product.name}.`);
    }

    if (reqItem.quantity < product.min_quantity) {
      throw new PricingValidationError(
        `${product.name} requires a minimum quantity of ${product.min_quantity}.`
      );
    }

    if (reqItem.quantity > product.max_quantity) {
      throw new PricingValidationError(
        `${product.name} exceeds maximum quantity of ${product.max_quantity}.`
      );
    }

    if (product.track_inventory && reqItem.quantity > product.stock_quantity) {
      throw new PricingValidationError(
        `Insufficient stock for ${product.name}. Available: ${product.stock_quantity}.`
      );
    }

    if (product.requires_quotation) {
      requiresQuotation = true;
    }

    const unitPrice = roundMoney(Number(product.base_price));
    const lineTotal = roundMoney(unitPrice * reqItem.quantity);
    subtotal = roundMoney(subtotal + lineTotal);

    pricedItems.push({
      productId: product.id,
      productName: product.name,
      sku: product.sku,
      productType: product.product_type,
      quantity: reqItem.quantity,
      unitPrice,
      lineTotal,
      requiresQuotation: product.requires_quotation,
    });
  }

  const clampedDiscountPct = Math.max(0, Math.min(50, discountPercent));
  const discountAmount = roundMoney((subtotal * clampedDiscountPct) / 100);
  const discountedSubtotal = roundMoney(Math.max(0, subtotal - discountAmount));

  const deliveryCharge =
    discountedSubtotal >= settings.free_delivery_threshold || discountedSubtotal === 0
      ? 0
      : roundMoney(Number(settings.default_delivery_charge));

  const taxRate = Number(settings.tax_percentage || 0);
  const taxAmount = roundMoney(((discountedSubtotal + deliveryCharge) * taxRate) / 100);
  const totalAmount = roundMoney(discountedSubtotal + deliveryCharge + taxAmount);

  return {
    items: pricedItems,
    requiresQuotation,
    subtotalAmount: subtotal,
    discountAmount,
    deliveryCharge,
    taxAmount,
    totalAmount,
    amountInPaise: Math.round(totalAmount * 100),
  };
}
