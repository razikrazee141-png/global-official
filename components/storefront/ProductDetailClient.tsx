"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, FileText, MessageCircle, ShoppingCart, Sparkles, Upload, X } from "lucide-react";
import type { CustomizationInput, Product } from "@/types/database";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { useCart } from "@/hooks/use-cart";
import { formatCurrency } from "@/lib/utils";
import { CUSTOMER_DESIGN_MIME_TYPES, validateUploadFile } from "@/lib/security/file-validation";
import { buildWhatsAppOrderMessage, buildWhatsAppRedirectUrl } from "@/lib/whatsapp/order-link";

export function ProductDetailClient({
  product,
  whatsappNumber,
  businessName: storeBusinessName,
}: {
  product: Product;
  whatsappNumber?: string;
  businessName?: string;
}) {
  const router = useRouter();
  const { addItem } = useCart();

  const images =
    product.product_images && product.product_images.length > 0
      ? [...product.product_images].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
      : [
          {
            id: "default",
            product_id: product.id,
            storage_path: "/images/keychains-hero.jpg",
            alt_text: product.name,
            is_primary: true,
            sort_order: 0,
          },
        ];

  const [activeImage, setActiveImage] = useState(images[0].storage_path);
  const [quantity, setQuantity] = useState(product.min_quantity);
  const [addedBanner, setAddedBanner] = useState(false);
  const [whatsappRedirectUrl, setWhatsappRedirectUrl] = useState<string | null>(null);

  // Customization states
  const [businessName, setBusinessName] = useState("");
  const [contactNumber, setContactNumber] = useState("");
  const [location, setLocation] = useState("");
  const [shape, setShape] = useState(product.available_shapes[0] || "");
  const [selectedColors, setSelectedColors] = useState<string[]>(
    product.available_colors[0] ? [product.available_colors[0]] : []
  );
  const [designInstructions, setDesignInstructions] = useState("");
  const [frontSideRequirements, setFrontSideRequirements] = useState("");
  const [backSideRequirements, setBackSideRequirements] = useState("");
  const [additionalInstructions, setAdditionalInstructions] = useState("");
  const [uploadedFiles, setUploadedFiles] = useState<
    NonNullable<CustomizationInput["uploadedFiles"]>
  >([]);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const inStock = !product.track_inventory || product.stock_quantity >= product.min_quantity;

  const toggleColor = (color: string) => {
    setSelectedColors((prev) =>
      prev.includes(color) ? prev.filter((c) => c !== color) : [...prev, color]
    );
  };

  const handleFileUpload = async (
    event: React.ChangeEvent<HTMLInputElement>,
    fileKind: "logo" | "reference_image"
  ) => {
    const files = Array.from(event.target.files || []);
    if (files.length === 0) return;
    setUploadError(null);
    setUploading(true);

    try {
      for (const file of files) {
        const check = validateUploadFile(
          { name: file.name, type: file.type, size: file.size },
          { allowedMimeTypes: CUSTOMER_DESIGN_MIME_TYPES, maxSizeMb: 5 }
        );
        if (!check.valid) {
          setUploadError(check.error || "Invalid file");
          continue;
        }

        const formData = new FormData();
        formData.append("file", file);
        formData.append("fileKind", fileKind);

        const res = await fetch("/api/uploads/design", {
          method: "POST",
          body: formData,
        });
        const data = (await res.json()) as {
          storagePath?: string;
          fileName?: string;
          mimeType?: string;
          sizeBytes?: number;
          error?: string;
        };

        if (!res.ok || !data.storagePath) {
          // If Supabase storage isn't connected yet or user isn't logged in, store validated metadata marker for upload retry at checkout
          setUploadError(
            data.error ||
              "Secure cloud upload requires login & configured storage. File metadata attached for checkout."
          );
          setUploadedFiles((prev) => [
            ...prev,
            {
              fileName: check.sanitizedFileName || file.name,
              mimeType: file.type,
              sizeBytes: file.size,
              storagePath: `pending-upload/${check.sanitizedFileName || file.name}`,
              fileKind,
            },
          ]);
        } else {
          setUploadedFiles((prev) => [
            ...prev,
            {
              fileName: data.fileName || file.name,
              mimeType: data.mimeType || file.type,
              sizeBytes: data.sizeBytes || file.size,
              storagePath: data.storagePath!,
              fileKind,
            },
          ]);
        }
      }
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  };

  const buildConfiguredCustomization = (): CustomizationInput | undefined => {
    if (product.product_type !== "customized") return undefined;
    return {
      businessName,
      contactNumber,
      location,
      shape,
      selectedColors,
      designInstructions,
      frontSideRequirements,
      backSideRequirements,
      additionalInstructions,
      uploadedFiles,
    };
  };

  const handleAddToCart = () => {
    if (product.product_type === "customized" && (!businessName.trim() || !contactNumber.trim())) {
      setUploadError("Please enter Business Name and Contact Number for customized orders.");
      return;
    }

    const safeQty = Math.max(product.min_quantity, Math.min(product.max_quantity, quantity));
    setUploadError(null);
    addItem({
      productId: product.id,
      productName: product.name,
      productSlug: product.slug,
      sku: product.sku,
      productType: product.product_type,
      unitPrice: Number(product.base_price),
      requiresQuotation: product.requires_quotation,
      minQuantity: product.min_quantity,
      maxQuantity: product.max_quantity,
      quantity: safeQty,
      imageUrl: images[0].storage_path,
      customization: buildConfiguredCustomization(),
    });

    setAddedBanner(true);
  };

  const handleOrderViaWhatsApp = () => {
    if (product.product_type === "customized" && (!businessName.trim() || !contactNumber.trim())) {
      setUploadError("Please enter Business Name and Contact Number before confirming on WhatsApp.");
      return;
    }

    const safeQty = Math.max(product.min_quantity, Math.min(product.max_quantity, quantity));
    setUploadError(null);

    const msg = buildWhatsAppOrderMessage({
      businessName: storeBusinessName,
      items: [
        {
          productName: product.name,
          sku: product.sku,
          productType: product.product_type,
          quantity: safeQty,
          unitPrice: Number(product.base_price),
          customization: buildConfiguredCustomization(),
        },
      ],
    });
    const waUrl = buildWhatsAppRedirectUrl(whatsappNumber, msg);
    setWhatsappRedirectUrl(waUrl);
    window.location.assign(waUrl);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="grid gap-10 lg:grid-cols-12">
        {/* Image Gallery */}
        <div className="lg:col-span-6">
          <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-brand-light-grey">
            <img
              src={activeImage}
              alt={product.name}
              className="aspect-[4/3] w-full object-cover"
            />
          </div>
          {images.length > 1 && (
            <div className="mt-3 grid grid-cols-4 gap-3">
              {images.map((img) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setActiveImage(img.storage_path)}
                  className={`overflow-hidden rounded-lg border-2 ${
                    activeImage === img.storage_path
                      ? "border-brand-gold"
                      : "border-neutral-200"
                  }`}
                >
                  <img
                    src={img.storage_path}
                    alt={img.alt_text || product.name}
                    className="aspect-square w-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Info & Configuration */}
        <div className="lg:col-span-6">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={product.product_type === "customized" ? "dark" : "default"}>
              {product.product_type === "customized" ? "Customized Product" : "Ready-Made Product"}
            </Badge>
            <Badge variant="neutral">SKU: {product.sku}</Badge>
            {product.requires_quotation && (
              <Badge variant="warning">Manual Quotation Required</Badge>
            )}
          </div>

          <h1 className="mt-3 text-3xl font-bold text-brand-black">{product.name}</h1>
          <p className="mt-2 text-sm text-neutral-600">{product.description}</p>

          <div className="mt-5 flex items-baseline gap-4 rounded-xl bg-brand-light-grey p-4">
            <div>
              <p className="text-xs uppercase tracking-wider text-neutral-500">
                {product.requires_quotation ? "Estimated Starting Price" : "Unit Price"}
              </p>
              <p className="text-3xl font-bold text-brand-black">
                {formatCurrency(Number(product.base_price))}
              </p>
            </div>
            <div className="border-l border-neutral-300 pl-4 text-xs text-neutral-600">
              <p>Min Quantity: <strong>{product.min_quantity}</strong> pcs</p>
              <p>Max Quantity: <strong>{product.max_quantity}</strong> pcs</p>
              <p>
                Availability:{" "}
                <strong className={inStock ? "text-emerald-700" : "text-red-600"}>
                  {inStock ? "Available" : "Out of Stock"}
                </strong>
              </p>
            </div>
          </div>

          {product.requires_quotation && (
            <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              This product requires custom tooling/quotation approval. Submit your specs and artwork at checkout—payment will unlock once our team approves the final quotation.
            </div>
          )}

          {Array.isArray(product.customization_schema?.specifications) &&
            product.customization_schema.specifications.length > 0 && (
              <div className="mt-5 rounded-xl border border-neutral-200 bg-white p-4">
                <h2 className="text-xs font-bold uppercase tracking-wider text-brand-gold-hover">
                  Product Specifications
                </h2>
                <dl className="mt-2.5 grid gap-2 sm:grid-cols-2">
                  {product.customization_schema.specifications.map((spec, idx) => (
                    <div key={`${spec.label}-${idx}`} className="rounded-md bg-brand-light-grey px-3 py-2 text-xs">
                      <dt className="text-neutral-500">{spec.label}</dt>
                      <dd className="font-semibold text-brand-black">{spec.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}

          {/* Quantity Input */}
          <div className="mt-6">
            <Label htmlFor="qty">Order Quantity</Label>
            <div className="mt-1.5 flex items-center gap-3">
              <Input
                id="qty"
                type="number"
                min={product.min_quantity}
                max={product.max_quantity}
                value={quantity}
                onChange={(e) => setQuantity(Number(e.target.value) || product.min_quantity)}
                className="w-36"
              />
              <span className="text-sm font-semibold text-brand-black">
                Est. Line Total: {formatCurrency(Number(product.base_price) * quantity)}
              </span>
            </div>
          </div>

          {/* Customized Product Form */}
          {product.product_type === "customized" && (
            <Card id="customize" className="mt-6 space-y-4 border-brand-gold/50 p-5">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-brand-gold-hover" />
                <h2 className="text-base font-bold text-brand-black">
                  Customization Specifications
                </h2>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="bizName">Business / Organization Name *</Label>
                  <Input
                    id="bizName"
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    placeholder="e.g., Apex Motors"
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label htmlFor="contactNo">Contact Number *</Label>
                  <Input
                    id="contactNo"
                    value={contactNumber}
                    onChange={(e) => setContactNumber(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="mt-1"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="location">City / Location</Label>
                  <Input
                    id="location"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="e.g., Bengaluru"
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label htmlFor="shape">Keychain / Lanyard Shape</Label>
                  <select
                    id="shape"
                    value={shape}
                    onChange={(e) => setShape(e.target.value)}
                    className="mt-1 h-10 w-full rounded-md border border-neutral-300 bg-white px-3 text-sm"
                  >
                    {product.available_shapes.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {product.available_colors.length > 0 && (
                <div>
                  <Label>Select Colors / Finishes</Label>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {product.available_colors.map((clr) => {
                      const active = selectedColors.includes(clr);
                      return (
                        <button
                          key={clr}
                          type="button"
                          onClick={() => toggleColor(clr)}
                          className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                            active
                              ? "border-brand-gold bg-brand-black text-brand-gold"
                              : "border-neutral-300 bg-white text-neutral-700 hover:border-brand-gold"
                          }`}
                        >
                          {clr}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="frontSide">Front-Side Requirements</Label>
                  <Textarea
                    id="frontSide"
                    value={frontSideRequirements}
                    onChange={(e) => setFrontSideRequirements(e.target.value)}
                    placeholder="Logo placement, text, finish..."
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label htmlFor="backSide">Back-Side Requirements</Label>
                  <Textarea
                    id="backSide"
                    value={backSideRequirements}
                    onChange={(e) => setBackSideRequirements(e.target.value)}
                    placeholder="Phone number, QR code, address, or blank..."
                    className="mt-1"
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="designNotes">Design &amp; Additional Instructions</Label>
                <Textarea
                  id="designNotes"
                  value={designInstructions}
                  onChange={(e) => setDesignInstructions(e.target.value)}
                  placeholder="Specify die-cut border, packaging, or delivery deadline notes..."
                  className="mt-1"
                />
              </div>

              {/* Multi-file Logo & Reference Uploads */}
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-brand-gold bg-brand-light-grey p-4 text-center hover:bg-brand-gold-soft/40">
                  <Upload className="h-5 w-5 text-brand-gold-hover" />
                  <span className="mt-1.5 text-xs font-semibold text-brand-black">
                    Upload Logo (JPG, PNG, PDF)
                  </span>
                  <span className="text-[11px] text-neutral-500">Max 5 MB per file</span>
                  <input
                    type="file"
                    multiple
                    accept=".jpg,.jpeg,.png,.pdf"
                    className="hidden"
                    onChange={(e) => handleFileUpload(e, "logo")}
                    disabled={uploading}
                  />
                </label>

                <label className="flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-neutral-300 bg-brand-light-grey p-4 text-center hover:border-brand-gold">
                  <Upload className="h-5 w-5 text-brand-black" />
                  <span className="mt-1.5 text-xs font-semibold text-brand-black">
                    Upload Reference Images
                  </span>
                  <span className="text-[11px] text-neutral-500">Multiple files allowed</span>
                  <input
                    type="file"
                    multiple
                    accept=".jpg,.jpeg,.png,.pdf"
                    className="hidden"
                    onChange={(e) => handleFileUpload(e, "reference_image")}
                    disabled={uploading}
                  />
                </label>
              </div>

              {uploadedFiles.length > 0 && (
                <div className="space-y-1.5">
                  {uploadedFiles.map((uf, idx) => (
                    <div
                      key={`${uf.fileName}-${idx}`}
                      className="flex items-center justify-between rounded-md bg-brand-light-grey px-3 py-1.5 text-xs"
                    >
                      <span className="flex items-center gap-2 font-medium text-brand-black">
                        <FileText className="h-3.5 w-3.5 text-brand-gold-hover" />
                        {uf.fileName} ({uf.fileKind})
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setUploadedFiles((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="text-neutral-500 hover:text-red-600"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div>
                <Label htmlFor="extraNotes">Additional Notes</Label>
                <Input
                  id="extraNotes"
                  value={additionalInstructions}
                  onChange={(e) => setAdditionalInstructions(e.target.value)}
                  placeholder="Packaging preference or rush request"
                  className="mt-1"
                />
              </div>
            </Card>
          )}

          {uploadError && (
            <p className="mt-3 rounded-md bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {uploadError}
            </p>
          )}

          {addedBanner && (
            <div className="mt-3 flex items-center justify-between rounded-md bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4" /> Added to your shopping cart.
              </span>
              <button
                type="button"
                onClick={() => router.push("/cart")}
                className="font-bold underline"
              >
                View Cart
              </button>
            </div>
          )}

          {whatsappRedirectUrl && (
            <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
              <p className="font-semibold">
                Redirecting to WhatsApp for payment &amp; order confirmation...
              </p>
              <p className="mt-1">
                Once payment is confirmed on WhatsApp, our admin will enter your order and send your Order ID (GC-YYYY-NNNNN) for tracking.{" "}
                <a
                  href={whatsappRedirectUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-bold underline"
                >
                  Open WhatsApp
                </a>
              </p>
            </div>
          )}

          <div className="mt-6 flex flex-wrap gap-3">
            <Button
              type="button"
              size="lg"
              variant="default"
              disabled={!inStock || uploading}
              onClick={handleOrderViaWhatsApp}
              className="flex-1"
            >
              <MessageCircle className="h-4 w-4" />
              Confirm &amp; Pay on WhatsApp
            </Button>
            <Button
              type="button"
              size="lg"
              variant="outline"
              disabled={!inStock || uploading}
              onClick={handleAddToCart}
              className="flex-1"
            >
              <ShoppingCart className="h-4 w-4" />
              Add to Cart
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
