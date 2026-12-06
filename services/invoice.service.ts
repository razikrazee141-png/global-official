import fs from "node:fs";
import path from "node:path";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import type { OrderItemRecord, OrderRecord, StoreSettings } from "@/types/database";

export interface InvoicePaymentRow {
  payment_method: string;
  payment_stage: string;
  amount: number;
  transaction_reference: string | null;
  gateway_payment_id: string | null;
  paid_at: string | null;
}

function moneyText(val: number): string {
  return `INR ${Number(val || 0).toFixed(2)}`;
}

export async function generateInvoicePdf(params: {
  order: OrderRecord;
  items: OrderItemRecord[];
  payments: InvoicePaymentRow[];
  settings: StoreSettings;
}): Promise<Uint8Array> {
  const { order, items, payments, settings } = params;

  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595.28, 841.89]); // A4
  const { width, height } = page.getSize();

  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const black = rgb(0.063, 0.063, 0.063);
  const gold = rgb(0.831, 0.686, 0.216);
  const darkGrey = rgb(0.2, 0.2, 0.2);
  const muted = rgb(0.42, 0.45, 0.5);
  const lightGrey = rgb(0.96, 0.96, 0.96);
  const white = rgb(1, 1, 1);

  // Header Banner
  page.drawRectangle({ x: 0, y: height - 110, width, height: 110, color: black });
  page.drawRectangle({ x: 0, y: height - 114, width, height: 4, color: gold });

  let textStartX = 40;
  try {
    const logoPath = path.join(process.cwd(), "public", "images", "logo.png");
    if (fs.existsSync(logoPath)) {
      const logoBytes = fs.readFileSync(logoPath);
      const logoImg = await pdfDoc.embedPng(logoBytes);
      page.drawImage(logoImg, { x: 40, y: height - 88, width: 58, height: 58 });
      textStartX = 110;
    }
  } catch {
    // Fallback to text-only header if logo image cannot be loaded
  }

  page.drawText(settings.business_name || "GLOBAL CREATIONS", {
    x: textStartX,
    y: height - 48,
    size: 20,
    font: fontBold,
    color: white,
  });
  page.drawText(settings.tagline || "Customized Keychains & Promotional Products", {
    x: textStartX,
    y: height - 68,
    size: 9.5,
    font: fontRegular,
    color: gold,
  });
  page.drawText(`${settings.contact_phone}  |  ${settings.business_email}`, {
    x: textStartX,
    y: height - 86,
    size: 8.5,
    font: fontRegular,
    color: rgb(0.8, 0.8, 0.8),
  });

  // Invoice Title right
  page.drawText("TAX / ORDER INVOICE", {
    x: width - 195,
    y: height - 44,
    size: 13,
    font: fontBold,
    color: gold,
  });
  page.drawText(`Invoice #: ${order.invoice_number}`, {
    x: width - 195,
    y: height - 64,
    size: 9.5,
    font: fontBold,
    color: white,
  });
  page.drawText(`Order ID: ${order.order_number}`, {
    x: width - 195,
    y: height - 80,
    size: 9.5,
    font: fontRegular,
    color: white,
  });
  page.drawText(`Date: ${new Date(order.created_at).toLocaleDateString("en-IN")}`, {
    x: width - 195,
    y: height - 96,
    size: 8.5,
    font: fontRegular,
    color: rgb(0.8, 0.8, 0.8),
  });

  // Customer & Billing Details
  let y = height - 145;
  page.drawText("BILLED TO", { x: 40, y, size: 8.5, font: fontBold, color: gold });
  page.drawText("ORDER & PAYMENT SUMMARY", { x: 320, y, size: 8.5, font: fontBold, color: gold });

  y -= 16;
  page.drawText(order.customer_name, { x: 40, y, size: 11, font: fontBold, color: black });
  page.drawText(`Channel: ${order.order_source.toUpperCase()}`, { x: 320, y, size: 9.5, font: fontRegular, color: darkGrey });

  y -= 14;
  if (order.business_name) {
    page.drawText(order.business_name, { x: 40, y, size: 9.5, font: fontRegular, color: darkGrey });
    y -= 13;
  }
  page.drawText(`Phone: ${order.customer_phone}`, { x: 40, y, size: 9, font: fontRegular, color: muted });
  page.drawText(`Payment Status: ${order.payment_status.toUpperCase()}`, {
    x: 320,
    y,
    size: 9.5,
    font: fontBold,
    color: black,
  });

  y -= 13;
  if (order.customer_email) {
    page.drawText(`Email: ${order.customer_email}`, { x: 40, y, size: 9, font: fontRegular, color: muted });
  }
  const addr = order.shipping_address;
  const addrLine = [addr?.address_line, addr?.city, addr?.state, addr?.pin_code].filter(Boolean).join(", ");
  if (addrLine) {
    y -= 13;
    page.drawText(addrLine.slice(0, 58), { x: 40, y, size: 8.5, font: fontRegular, color: muted });
  }

  // Table Header
  y -= 32;
  page.drawRectangle({ x: 40, y: y - 6, width: width - 80, height: 22, color: black });
  page.drawText("ITEM / SPECIFICATION", { x: 48, y: y + 1, size: 8.5, font: fontBold, color: gold });
  page.drawText("TYPE", { x: 280, y: y + 1, size: 8.5, font: fontBold, color: gold });
  page.drawText("QTY", { x: 355, y: y + 1, size: 8.5, font: fontBold, color: gold });
  page.drawText("UNIT PRICE", { x: 405, y: y + 1, size: 8.5, font: fontBold, color: gold });
  page.drawText("TOTAL", { x: 488, y: y + 1, size: 8.5, font: fontBold, color: gold });

  y -= 24;
  for (const item of items) {
    page.drawRectangle({ x: 40, y: y - 6, width: width - 80, height: 22, color: lightGrey });
    page.drawText(item.product_name.slice(0, 38), { x: 48, y: y + 1, size: 9, font: fontBold, color: black });
    page.drawText(item.product_type === "customized" ? "Custom" : "Ready", {
      x: 280,
      y: y + 1,
      size: 8.5,
      font: fontRegular,
      color: darkGrey,
    });
    page.drawText(String(item.quantity), { x: 355, y: y + 1, size: 9, font: fontRegular, color: black });
    page.drawText(moneyText(item.unit_price), { x: 405, y: y + 1, size: 8.5, font: fontRegular, color: darkGrey });
    page.drawText(moneyText(item.line_total), { x: 488, y: y + 1, size: 9, font: fontBold, color: black });
    y -= 25;
    if (y < 230) break;
  }

  // Totals Box
  y -= 16;
  const totalsX = 335;
  const drawTotalRow = (label: string, val: string, boldRow = false) => {
    page.drawText(label, { x: totalsX, y, size: boldRow ? 10 : 9, font: boldRow ? fontBold : fontRegular, color: boldRow ? black : muted });
    page.drawText(val, { x: 472, y, size: boldRow ? 10 : 9, font: boldRow ? fontBold : fontRegular, color: black });
    y -= 16;
  };

  drawTotalRow("Subtotal:", moneyText(order.subtotal_amount));
  if (order.discount_amount > 0) {
    drawTotalRow("Discount:", `-${moneyText(order.discount_amount)}`);
  }
  drawTotalRow("Delivery Charges:", moneyText(order.delivery_charge));
  drawTotalRow("Tax:", moneyText(order.tax_amount));
  page.drawLine({ start: { x: totalsX, y: y + 10 }, end: { x: width - 40, y: y + 10 }, thickness: 1, color: gold });
  drawTotalRow("Total Amount:", moneyText(order.total_amount), true);
  drawTotalRow("Amount Paid:", moneyText(order.advance_paid));
  drawTotalRow("Balance Due:", moneyText(order.balance_due), true);

  // Payment Transactions Reference
  if (payments.length > 0) {
    y -= 14;
    page.drawText("PAYMENT TRANSACTIONS", { x: 40, y, size: 8.5, font: fontBold, color: gold });
    y -= 14;
    for (const p of payments.slice(0, 5)) {
      const ref = p.gateway_payment_id || p.transaction_reference || "N/A";
      const line = `${p.payment_stage.toUpperCase()}  |  ${p.payment_method.toUpperCase()}  |  ${moneyText(p.amount)}  |  Ref: ${ref}`;
      page.drawText(line, { x: 40, y, size: 8.5, font: fontRegular, color: darkGrey });
      y -= 13;
    }
  }

  // Footer
  page.drawLine({ start: { x: 40, y: 55 }, end: { x: width - 40, y: 55 }, thickness: 0.75, color: gold });
  page.drawText(
    `${settings.business_name} • ${settings.address} • Generated electronically`,
    { x: 40, y: 38, size: 8, font: fontRegular, color: muted }
  );

  return pdfDoc.save();
}
