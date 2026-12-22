"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { RealtimeSync } from "@/components/realtime/RealtimeSync";
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  Edit3,
  FolderPlus,
  ImagePlus,
  Loader2,
  Package,
  Plus,
  RotateCcw,
  Search,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { formatCurrency } from "@/lib/utils";
import { PRODUCT_IMAGE_MIME_TYPES, validateUploadFile } from "@/lib/security/file-validation";
import type { Category, Product, ProductSpecification } from "@/types/database";

interface ProductPermissions {
  canManage: boolean;
  canPermanentDelete: boolean;
  roleSlug: string;
  roleName: string;
}

interface ImageDraft {
  id: string;
  url: string; // public URL or local object URL before upload
  file?: File;
}

interface ProductFormState {
  category_id: string;
  sku: string;
  name: string;
  slug: string;
  short_description: string;
  description: string;
  product_type: "ready_made" | "customized";
  base_price: string;
  min_quantity: string;
  max_quantity: string;
  stock_quantity: string;
  track_inventory: boolean;
  is_active: boolean;
  is_featured: boolean;
  requires_quotation: boolean;
  available_shapes_raw: string;
  available_colors_raw: string;
  specifications: ProductSpecification[];
  images: ImageDraft[];
}

const EMPTY_FORM: ProductFormState = {
  category_id: "",
  sku: "",
  name: "",
  slug: "",
  short_description: "",
  description: "",
  product_type: "customized",
  base_price: "50",
  min_quantity: "25",
  max_quantity: "5000",
  stock_quantity: "500",
  track_inventory: false,
  is_active: true,
  is_featured: false,
  requires_quotation: false,
  available_shapes_raw: "Custom Logo Silhouette, Hexagon, Circle",
  available_colors_raw: "Obsidian Black, Brushed Gold, Matte White",
  specifications: [{ label: "Material", value: "4mm Cast Acrylic" }],
  images: [],
};

const PAGE_SIZE = 10;

export function AdminProductsClient({
  initialProducts,
  categories,
  permissions,
}: {
  initialProducts: Product[];
  categories: Category[];
  permissions: ProductPermissions;
}) {
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [categoryList, setCategoryList] = useState<Category[]>(categories);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState<"all" | "ready_made" | "customized">("all");
  const [availabilityFilter, setAvailabilityFilter] = useState<
    "all" | "active" | "inactive" | "out_of_stock" | "archived"
  >("all");
  const [page, setPage] = useState(1);

  const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Modal state for Add / Edit
  const [formOpen, setFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [form, setForm] = useState<ProductFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Delete confirmation modal state
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [permanentDeleteChecked, setPermanentDeleteChecked] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Category manager modal state
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [newCategoryDesc, setNewCategoryDesc] = useState("");
  const [newCategoryImageFile, setNewCategoryImageFile] = useState<File | null>(null);
  const [newCategoryImagePreview, setNewCategoryImagePreview] = useState<string | null>(null);
  const [categoryBusy, setCategoryBusy] = useState(false);
  const [categoryError, setCategoryError] = useState<string | null>(null);

  useEffect(() => {
    setProducts(initialProducts);
  }, [initialProducts]);

  useEffect(() => {
    setCategoryList(categories);
  }, [categories]);

  const refreshProducts = useCallback(async () => {
    const res = await fetch("/api/admin/products");
    if (!res.ok) return;
    const data = (await res.json()) as { products?: Product[]; categories?: Category[] };
    if (data.products) setProducts(data.products);
    if (data.categories) setCategoryList(data.categories);
  }, []);

  // Summary KPIs
  const metrics = useMemo(() => {
    const total = products.length;
    const active = products.filter((p) => p.is_active && !p.is_archived).length;
    const archived = products.filter((p) => p.is_archived).length;
    const outOfStock = products.filter(
      (p) => !p.is_archived && (p.stock_quantity <= 0 || (p.track_inventory && p.stock_quantity < p.min_quantity))
    ).length;
    return { total, active, archived, outOfStock };
  }, [products]);

  // Filtering + Pagination
  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (categoryFilter !== "all" && p.category_id !== categoryFilter) return false;
      if (typeFilter !== "all" && p.product_type !== typeFilter) return false;

      const isOos =
        p.stock_quantity <= 0 || (p.track_inventory && p.stock_quantity < p.min_quantity);
      if (availabilityFilter === "active" && (!p.is_active || p.is_archived)) return false;
      if (availabilityFilter === "inactive" && (p.is_active || p.is_archived)) return false;
      if (availabilityFilter === "archived" && !p.is_archived) return false;
      if (availabilityFilter === "out_of_stock" && (p.is_archived || !isOos)) return false;

      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const hay = `${p.name} ${p.sku} ${p.slug} ${p.category?.name || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [products, categoryFilter, typeFilter, availabilityFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedProducts = filteredProducts.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const openAddModal = () => {
    setEditingProduct(null);
    setForm({
      ...EMPTY_FORM,
      category_id: categoryList[0]?.id || "",
    });
    setFormError(null);
    setFormOpen(true);
  };

  const openEditModal = (p: Product) => {
    setEditingProduct(p);
    const specs = Array.isArray(p.customization_schema?.specifications)
      ? p.customization_schema.specifications
      : [];
    const sortedImgs = [...(p.product_images || [])].sort(
      (a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)
    );
    setForm({
      category_id: p.category_id || "",
      sku: p.sku,
      name: p.name,
      slug: p.slug,
      short_description: p.short_description || "",
      description: p.description || "",
      product_type: p.product_type,
      base_price: String(p.base_price),
      min_quantity: String(p.min_quantity),
      max_quantity: String(p.max_quantity),
      stock_quantity: String(p.stock_quantity),
      track_inventory: p.track_inventory,
      is_active: p.is_active,
      is_featured: p.is_featured,
      requires_quotation: p.requires_quotation,
      available_shapes_raw: (p.available_shapes || []).join(", "),
      available_colors_raw: (p.available_colors || []).join(", "),
      specifications: specs.length > 0 ? specs : [{ label: "", value: "" }],
      images: sortedImgs.map((img) => ({ id: img.id, url: img.storage_path })),
    });
    setFormError(null);
    setFormOpen(true);
  };

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setFormError(null);

    const nextDrafts: ImageDraft[] = [];
    for (const file of files) {
      const check = validateUploadFile(
        { name: file.name, type: file.type, size: file.size },
        { allowedMimeTypes: PRODUCT_IMAGE_MIME_TYPES, maxSizeMb: 5 }
      );
      if (!check.valid) {
        setFormError(`${file.name}: ${check.error}`);
        continue;
      }
      nextDrafts.push({
        id: `${Date.now()}-${Math.random()}`,
        url: URL.createObjectURL(file),
        file,
      });
    }

    setForm((prev) => ({
      ...prev,
      images: [...prev.images, ...nextDrafts].slice(0, 12),
    }));
    e.target.value = "";
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const price = Number(form.base_price);
    const minQty = Number(form.min_quantity);
    const maxQty = Number(form.max_quantity);
    const stock = Number(form.stock_quantity);

    if (!form.name.trim() || form.name.trim().length < 2) {
      setFormError("Product name must be at least 2 characters.");
      return;
    }
    if (!form.sku.trim() || form.sku.trim().length < 2) {
      setFormError("Product SKU is required.");
      return;
    }
    if (!Number.isFinite(price) || price < 0) {
      setFormError("Enter a valid non-negative product price.");
      return;
    }
    if (!Number.isInteger(minQty) || minQty < 1) {
      setFormError("Minimum order quantity must be at least 1.");
      return;
    }
    if (!Number.isInteger(maxQty) || maxQty < minQty) {
      setFormError("Maximum order quantity must be >= minimum order quantity.");
      return;
    }
    if (!Number.isInteger(stock) || stock < 0) {
      setFormError("Stock quantity must be 0 or greater.");
      return;
    }

    setSaving(true);
    try {
      // 1. Upload any newly selected image files to Supabase Storage (`product-images`)
      const pendingFiles = form.images.filter((img) => Boolean(img.file));
      const existingUrls = form.images.filter((img) => !img.file).map((img) => img.url);
      let uploadedUrls: string[] = [];

      if (pendingFiles.length > 0) {
        const fd = new FormData();
        pendingFiles.forEach((img) => {
          if (img.file) fd.append("files", img.file);
        });
        const uploadRes = await fetch("/api/admin/products/upload", {
          method: "POST",
          body: fd,
        });
        const uploadData = (await uploadRes.json()) as {
          uploaded?: Array<{ publicUrl: string }>;
          error?: string;
        };
        if (!uploadRes.ok || !uploadData.uploaded) {
          setFormError(uploadData.error || "Image upload to Supabase Storage failed.");
          setSaving(false);
          return;
        }
        uploadedUrls = uploadData.uploaded.map((u) => u.publicUrl);
      }

      // Preserve order: replace pending drafts with uploaded URLs in order
      let uploadCursor = 0;
      const finalImagePaths = form.images
        .map((img) => (img.file ? uploadedUrls[uploadCursor++] : img.url))
        .filter((u): u is string => Boolean(u));

      // Fallback default only when creating without uploaded images and none kept
      const finalImagesToSave =
        finalImagePaths.length > 0
          ? finalImagePaths
          : existingUrls.length > 0
          ? existingUrls
          : undefined;

      const cleanedSpecs = form.specifications
        .map((s) => ({ label: s.label.trim(), value: s.value.trim() }))
        .filter((s) => s.label && s.value);

      const payload = {
        category_id: form.category_id || null,
        sku: form.sku.trim(),
        name: form.name.trim(),
        slug: form.slug.trim() || undefined,
        short_description: form.short_description.trim() || null,
        description: form.description.trim() || null,
        product_type: form.product_type,
        base_price: price,
        min_quantity: minQty,
        max_quantity: maxQty,
        stock_quantity: stock,
        track_inventory: form.track_inventory,
        is_active: form.is_active,
        is_featured: form.is_featured,
        requires_quotation: form.requires_quotation,
        available_shapes: form.available_shapes_raw
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        available_colors: form.available_colors_raw
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        specifications: cleanedSpecs,
        image_paths: finalImagesToSave,
      };

      const url = editingProduct
        ? `/api/admin/products/${editingProduct.id}`
        : "/api/admin/products";
      const method = editingProduct ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { product?: Product; error?: string };

      if (!res.ok || !data.product) {
        setFormError(data.error || "Failed to save product.");
        setSaving(false);
        return;
      }

      await refreshProducts();
      setFormOpen(false);
      setBanner({
        type: "success",
        text: editingProduct
          ? `Updated "${data.product.name}" and synced to the public catalogue.`
          : `Created "${data.product.name}" (slug: ${data.product.slug}).`,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setBanner(null);

    try {
      const canHardDelete =
        permissions.canPermanentDelete &&
        permanentDeleteChecked &&
        (deleteTarget.historical_order_count || 0) === 0;
      const mode = canHardDelete ? "permanent" : "archive";

      const res = await fetch(`/api/admin/products/${deleteTarget.id}?mode=${mode}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as {
        message?: string;
        error?: string;
      };

      if (!res.ok) {
        setBanner({ type: "error", text: data.error || "Failed to delete product." });
      } else {
        setBanner({
          type: "success",
          text: data.message || "Product removed from active catalogue.",
        });
        await refreshProducts();
      }
      setDeleteTarget(null);
      setPermanentDeleteChecked(false);
    } finally {
      setDeleting(false);
    }
  };

  const handleRestore = async (p: Product) => {
    const res = await fetch(`/api/admin/products/${p.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_archived: false, is_active: true }),
    });
    if (res.ok) {
      setBanner({ type: "success", text: `Restored "${p.name}" to active catalogue.` });
      await refreshProducts();
    }
  };

  const handleCategoryImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    setCategoryError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    const check = validateUploadFile(
      { name: file.name, type: file.type, size: file.size },
      { allowedMimeTypes: PRODUCT_IMAGE_MIME_TYPES, maxSizeMb: 5 }
    );
    if (!check.valid) {
      setCategoryError(check.error || "Invalid image file. Use JPG, PNG, or WEBP.");
      e.target.value = "";
      return;
    }

    if (newCategoryImagePreview) {
      URL.revokeObjectURL(newCategoryImagePreview);
    }
    setNewCategoryImageFile(file);
    setNewCategoryImagePreview(URL.createObjectURL(file));
    e.target.value = "";
  };

  const clearCategoryImage = () => {
    if (newCategoryImagePreview) {
      URL.revokeObjectURL(newCategoryImagePreview);
    }
    setNewCategoryImageFile(null);
    setNewCategoryImagePreview(null);
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setCategoryError(null);
    if (!newCategoryName.trim()) {
      setCategoryError("Enter a category name.");
      return;
    }
    setCategoryBusy(true);
    try {
      let imageUrl: string | null = null;
      if (newCategoryImageFile) {
        const fd = new FormData();
        fd.append("files", newCategoryImageFile);
        const uploadRes = await fetch("/api/admin/products/upload", {
          method: "POST",
          body: fd,
        });
        const uploadData = (await uploadRes.json()) as {
          uploaded?: Array<{ publicUrl: string }>;
          error?: string;
        };
        if (!uploadRes.ok || !uploadData.uploaded?.[0]?.publicUrl) {
          setCategoryError(uploadData.error || "Category image upload failed.");
          return;
        }
        imageUrl = uploadData.uploaded[0].publicUrl;
      }

      const res = await fetch("/api/admin/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newCategoryName.trim(),
          description: newCategoryDesc.trim() || null,
          image_url: imageUrl,
        }),
      });
      const data = (await res.json()) as { category?: Category; error?: string };
      if (!res.ok || !data.category) {
        setCategoryError(data.error || "Failed to add category.");
      } else {
        const created = data.category;
        setCategoryList((prev) => [...prev, created]);
        setForm((prev) => ({ ...prev, category_id: created.id }));
        setNewCategoryName("");
        setNewCategoryDesc("");
        clearCategoryImage();
        setBanner({ type: "success", text: `Category "${created.name}" added.` });
        await refreshProducts();
      }
    } finally {
      setCategoryBusy(false);
    }
  };

  const handleDeleteCategory = async (cat: Category) => {
    setCategoryError(null);
    setCategoryBusy(true);
    try {
      const res = await fetch(`/api/admin/categories?id=${encodeURIComponent(cat.id)}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setCategoryError(data.error || "Failed to remove category.");
      } else {
        setCategoryList((prev) => prev.filter((c) => c.id !== cat.id));
        if (categoryFilter === cat.id) setCategoryFilter("all");
        if (form.category_id === cat.id) setForm((prev) => ({ ...prev, category_id: "" }));
        setBanner({ type: "success", text: `Category "${cat.name}" removed.` });
        await refreshProducts();
      }
    } finally {
      setCategoryBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <RealtimeSync
        tables={["products", "product_images", "categories", "order_items"]}
        onSync={refreshProducts}
        refreshRouter={false}
        pollIntervalMs={15000}
      />
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-brand-black">Product Management</h1>
          <p className="text-sm text-neutral-600">
            Manage ready-made and customized keychains, pricing, specifications, images, and availability.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {!permissions.canManage ? (
            <Badge variant="neutral">Read-Only View ({permissions.roleName})</Badge>
          ) : (
            <>
              <Button
                type="button"
                variant="outline"
                size="lg"
                onClick={() => {
                  setCategoryError(null);
                  setCategoryModalOpen(true);
                }}
              >
                <FolderPlus className="h-4 w-4" />
                Manage Categories
              </Button>
              <Button type="button" size="lg" onClick={openAddModal}>
                <Plus className="h-4 w-4" />
                Add New Product
              </Button>
            </>
          )}
        </div>
      </div>

      {banner && (
        <div
          className={`flex items-center justify-between rounded-xl border px-4 py-3 text-sm font-medium ${
            banner.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-red-200 bg-red-50 text-red-900"
          }`}
        >
          <span className="flex items-center gap-2">
            {banner.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            ) : (
              <AlertTriangle className="h-4 w-4 text-red-600" />
            )}
            {banner.text}
          </span>
          <button type="button" onClick={() => setBanner(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* 4 Summary Metric Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <p className="text-xs font-medium text-neutral-500">Total Products</p>
          <p className="mt-1 text-2xl font-bold text-brand-black">{metrics.total}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium text-neutral-500">Active Products</p>
          <p className="mt-1 text-2xl font-bold text-emerald-700">{metrics.active}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium text-neutral-500">Archived Products</p>
          <p className="mt-1 text-2xl font-bold text-amber-700">{metrics.archived}</p>
        </Card>
        <Card className="border-brand-gold bg-brand-black p-4 text-white">
          <p className="text-xs font-medium text-neutral-300">Out-of-Stock Products</p>
          <p className="mt-1 text-2xl font-bold text-brand-gold">{metrics.outOfStock}</p>
        </Card>
      </div>

      {/* Search & Filter Toolbar */}
      <Card className="grid gap-3 p-4 md:grid-cols-12">
        <div className="relative md:col-span-4">
          <Search className="absolute left-3 top-3 h-4 w-4 text-neutral-400" />
          <Input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by name, SKU, or slug..."
            className="pl-9"
          />
        </div>

        <div className="md:col-span-3">
          <select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            className="h-10 w-full rounded-md border border-neutral-300 bg-white px-3 text-sm"
          >
            <option value="all">All Categories</option>
            {categoryList.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-2">
          <select
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value as "all" | "ready_made" | "customized");
              setPage(1);
            }}
            className="h-10 w-full rounded-md border border-neutral-300 bg-white px-3 text-sm"
          >
            <option value="all">All Types</option>
            <option value="ready_made">Ready-Made</option>
            <option value="customized">Customized</option>
          </select>
        </div>

        <div className="md:col-span-3">
          <select
            value={availabilityFilter}
            onChange={(e) => {
              setAvailabilityFilter(
                e.target.value as "all" | "active" | "inactive" | "out_of_stock" | "archived"
              );
              setPage(1);
            }}
            className="h-10 w-full rounded-md border border-neutral-300 bg-white px-3 text-sm"
          >
            <option value="all">All Availability</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="out_of_stock">Out of Stock</option>
            <option value="archived">Archived</option>
          </select>
        </div>
      </Card>

      {/* Product Table (Desktop) & Cards (Mobile) */}
      <Card className="overflow-hidden">
        {paginatedProducts.length === 0 ? (
          <div className="p-12 text-center">
            <Package className="mx-auto h-10 w-10 text-neutral-300" />
            <p className="mt-3 text-sm font-semibold text-brand-black">No products match your filters.</p>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-neutral-200 bg-brand-light-grey text-xs uppercase text-neutral-600">
                  <tr>
                    <th className="px-4 py-3">Product Image</th>
                    <th className="px-4 py-3">Product Name</th>
                    <th className="px-4 py-3">SKU</th>
                    <th className="px-4 py-3">Price</th>
                    <th className="px-4 py-3">Stock</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Edit</th>
                    <th className="px-4 py-3 text-right">Delete / Archive</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {paginatedProducts.map((p) => {
                    const thumb =
                      p.product_images?.find((i) => i.is_primary)?.storage_path ||
                      p.product_images?.[0]?.storage_path ||
                      "/images/keychains-hero.jpg";
                    const isOos =
                      p.stock_quantity <= 0 ||
                      (p.track_inventory && p.stock_quantity < p.min_quantity);

                    return (
                      <tr key={p.id} className="hover:bg-neutral-50">
                        <td className="px-4 py-3">
                          <img
                            src={thumb}
                            alt={p.name}
                            className="h-12 w-14 rounded-md border border-neutral-200 object-cover"
                          />
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-brand-black">{p.name}</span>
                            {p.is_featured && (
                              <Star className="h-3.5 w-3.5 fill-brand-gold text-brand-gold" />
                            )}
                          </div>
                          <p className="text-xs text-neutral-500">
                            {p.category?.name || "Uncategorized"} •{" "}
                            {p.product_type === "customized" ? "Customized" : "Ready-Made"}
                            {(p.historical_order_count || 0) > 0 &&
                              ` • ${p.historical_order_count} order item(s)`}
                          </p>
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-neutral-700">{p.sku}</td>
                        <td className="px-4 py-3 font-semibold">
                          {formatCurrency(Number(p.base_price))}
                        </td>
                        <td className="px-4 py-3 text-xs">
                          <span className={isOos ? "font-bold text-red-600" : "font-medium"}>
                            {p.stock_quantity}
                          </span>
                          <span className="block text-[11px] text-neutral-400">
                            MOQ {p.min_quantity}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          {p.is_archived ? (
                            <Badge variant="danger">Archived</Badge>
                          ) : !p.is_active ? (
                            <Badge variant="neutral">Inactive</Badge>
                          ) : isOos ? (
                            <Badge variant="warning">Out of Stock</Badge>
                          ) : (
                            <Badge variant="success">Active</Badge>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {permissions.canManage ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => openEditModal(p)}
                            >
                              <Edit3 className="h-3.5 w-3.5" /> Edit
                            </Button>
                          ) : (
                            <span className="text-xs text-neutral-400">View only</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {permissions.canManage ? (
                            p.is_archived ? (
                              <div className="inline-flex gap-1.5">
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleRestore(p)}
                                >
                                  <RotateCcw className="h-3.5 w-3.5" /> Restore
                                </Button>
                                {permissions.canPermanentDelete &&
                                  (p.historical_order_count || 0) === 0 && (
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="destructive"
                                      onClick={() => {
                                        setDeleteTarget(p);
                                        setPermanentDeleteChecked(true);
                                      }}
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </Button>
                                  )}
                              </div>
                            ) : (
                              <Button
                                type="button"
                                size="sm"
                                variant="destructive"
                                onClick={() => {
                                  setDeleteTarget(p);
                                  setPermanentDeleteChecked(false);
                                }}
                              >
                                <Trash2 className="h-3.5 w-3.5" /> Delete
                              </Button>
                            )
                          ) : (
                            <span className="text-xs text-neutral-400">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="divide-y divide-neutral-200 md:hidden">
              {paginatedProducts.map((p) => {
                const thumb =
                  p.product_images?.find((i) => i.is_primary)?.storage_path ||
                  p.product_images?.[0]?.storage_path ||
                  "/images/keychains-hero.jpg";
                return (
                  <div key={p.id} className="space-y-3 p-4">
                    <div className="flex gap-3">
                      <img
                        src={thumb}
                        alt={p.name}
                        className="h-16 w-16 rounded-lg border border-neutral-200 object-cover"
                      />
                      <div className="flex-1">
                        <p className="font-bold text-brand-black">{p.name}</p>
                        <p className="font-mono text-xs text-neutral-500">{p.sku}</p>
                        <div className="mt-1 flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold">
                            {formatCurrency(Number(p.base_price))}
                          </span>
                          <span className="text-xs text-neutral-500">Stock: {p.stock_quantity}</span>
                          <Badge variant={p.is_archived ? "danger" : p.is_active ? "success" : "neutral"}>
                            {p.is_archived ? "Archived" : p.is_active ? "Active" : "Inactive"}
                          </Badge>
                        </div>
                      </div>
                    </div>
                    {permissions.canManage && (
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="flex-1"
                          onClick={() => openEditModal(p)}
                        >
                          <Edit3 className="h-3.5 w-3.5" /> Edit
                        </Button>
                        {p.is_archived ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="flex-1"
                            onClick={() => handleRestore(p)}
                          >
                            <RotateCcw className="h-3.5 w-3.5" /> Restore
                          </Button>
                        ) : (
                          <Button
                            type="button"
                            size="sm"
                            variant="destructive"
                            className="flex-1"
                            onClick={() => {
                              setDeleteTarget(p);
                              setPermanentDeleteChecked(false);
                            }}
                          >
                            <Trash2 className="h-3.5 w-3.5" /> Delete
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </Card>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between text-xs text-neutral-600">
          <p>
            Page {safePage} of {totalPages} ({filteredProducts.length} products)
          </p>
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Next
            </Button>
          </div>
        </div>
      )}

      {/* ADD / EDIT PRODUCT MODAL */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <Card className="max-h-[92vh] w-full max-w-3xl overflow-y-auto p-6">
            <div className="flex items-center justify-between border-b border-neutral-200 pb-4">
              <div>
                <h2 className="text-xl font-bold text-brand-black">
                  {editingProduct ? `Edit Product: ${editingProduct.name}` : "Add New Product"}
                </h2>
                <p className="text-xs text-neutral-500">
                  Changes sync directly to Supabase PostgreSQL &amp; Storage.
                </p>
              </div>
              <button type="button" onClick={() => setFormOpen(false)}>
                <X className="h-5 w-5 text-neutral-500" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="mt-5 space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="p-name">Product Name *</Label>
                  <Input
                    id="p-name"
                    required
                    value={form.name}
                    onChange={(e) => {
                      const val = e.target.value;
                      setForm((prev) => ({
                        ...prev,
                        name: val,
                        slug: editingProduct
                          ? prev.slug
                          : val
                              .toLowerCase()
                              .trim()
                              .replace(/[^a-z0-9]+/g, "-")
                              .replace(/^-+|-+$/g, ""),
                      }));
                    }}
                    placeholder="e.g., Custom Laser Cut Acrylic Keychain"
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label htmlFor="p-sku">Product SKU *</Label>
                  <Input
                    id="p-sku"
                    required
                    value={form.sku}
                    onChange={(e) => setForm({ ...form, sku: e.target.value.toUpperCase() })}
                    placeholder="GC-ACR-010"
                    className="mt-1 font-mono"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between">
                    <Label htmlFor="p-cat">Product Category</Label>
                    <button
                      type="button"
                      onClick={() => {
                        setCategoryError(null);
                        setCategoryModalOpen(true);
                      }}
                      className="text-xs font-semibold text-brand-gold-hover hover:underline"
                    >
                      + Add / Edit Categories
                    </button>
                  </div>
                  <select
                    id="p-cat"
                    value={form.category_id}
                    onChange={(e) => setForm({ ...form, category_id: e.target.value })}
                    className="mt-1 h-10 w-full rounded-md border border-neutral-300 bg-white px-3 text-sm"
                  >
                    <option value="">Select Category</option>
                    {categoryList.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <Label htmlFor="p-type">Product Type *</Label>
                  <select
                    id="p-type"
                    value={form.product_type}
                    onChange={(e) =>
                      setForm({ ...form, product_type: e.target.value as "ready_made" | "customized" })
                    }
                    className="mt-1 h-10 w-full rounded-md border border-neutral-300 bg-white px-3 text-sm"
                  >
                    <option value="ready_made">Ready-made</option>
                    <option value="customized">Customized</option>
                  </select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="p-slug">URL Slug (Auto-uniquified if left blank)</Label>
                  <Input
                    id="p-slug"
                    value={form.slug}
                    onChange={(e) => setForm({ ...form, slug: e.target.value })}
                    className="mt-1 font-mono text-xs"
                  />
                </div>
                <div>
                  <Label htmlFor="p-short">Short Summary</Label>
                  <Input
                    id="p-short"
                    value={form.short_description}
                    onChange={(e) => setForm({ ...form, short_description: e.target.value })}
                    placeholder="Brief 1-line product card summary"
                    className="mt-1"
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="p-desc">Product Description</Label>
                <Textarea
                  id="p-desc"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Full description, materials, finish, and printing process..."
                  className="mt-1"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-4">
                <div>
                  <Label htmlFor="p-price">Price (INR) *</Label>
                  <Input
                    id="p-price"
                    type="number"
                    min={0}
                    step="0.01"
                    required
                    value={form.base_price}
                    onChange={(e) => setForm({ ...form, base_price: e.target.value })}
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label htmlFor="p-min">Min Order Qty *</Label>
                  <Input
                    id="p-min"
                    type="number"
                    min={1}
                    required
                    value={form.min_quantity}
                    onChange={(e) => setForm({ ...form, min_quantity: e.target.value })}
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label htmlFor="p-max">Max Order Qty *</Label>
                  <Input
                    id="p-max"
                    type="number"
                    min={1}
                    required
                    value={form.max_quantity}
                    onChange={(e) => setForm({ ...form, max_quantity: e.target.value })}
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label htmlFor="p-stock">Stock Quantity *</Label>
                  <Input
                    id="p-stock"
                    type="number"
                    min={0}
                    required
                    value={form.stock_quantity}
                    onChange={(e) => setForm({ ...form, stock_quantity: e.target.value })}
                    className="mt-1"
                  />
                </div>
              </div>

              {/* Multiple Image Uploads + Live Previews */}
              <div className="rounded-xl border border-neutral-200 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <Label>Product Images (Multiple Uploads)</Label>
                    <p className="text-xs text-neutral-500">
                      First image is the primary storefront thumbnail. JPG, PNG, or WebP up to 5 MB.
                    </p>
                  </div>
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-md bg-brand-black px-3 py-2 text-xs font-semibold text-brand-gold hover:bg-brand-dark-grey">
                    <ImagePlus className="h-4 w-4" />
                    Upload Images
                    <input
                      type="file"
                      multiple
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={handleImageSelect}
                    />
                  </label>
                </div>

                {form.images.length > 0 && (
                  <div className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-5">
                    {form.images.map((img, idx) => (
                      <div
                        key={img.id}
                        className="group relative overflow-hidden rounded-lg border border-neutral-200"
                      >
                        <img src={img.url} alt="Preview" className="aspect-square w-full object-cover" />
                        {idx === 0 && (
                          <span className="absolute left-1 top-1 rounded bg-brand-red px-1.5 py-0.5 text-[10px] font-bold text-white">
                            Primary
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setForm((prev) => ({
                              ...prev,
                              images: prev.images.filter((_, i) => i !== idx),
                            }))
                          }
                          className="absolute right-1 top-1 rounded-full bg-black/75 p-1 text-white hover:bg-red-600"
                          aria-label="Remove image"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Product Specifications */}
              <div className="rounded-xl border border-neutral-200 p-4">
                <div className="flex items-center justify-between">
                  <Label>Product Specifications</Label>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        specifications: [...prev.specifications, { label: "", value: "" }],
                      }))
                    }
                  >
                    + Add Spec
                  </Button>
                </div>
                <div className="mt-3 space-y-2">
                  {form.specifications.map((spec, idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-2">
                      <Input
                        placeholder="Label (e.g., Thickness)"
                        value={spec.label}
                        onChange={(e) => {
                          const copy = [...form.specifications];
                          copy[idx] = { ...copy[idx], label: e.target.value };
                          setForm({ ...form, specifications: copy });
                        }}
                        className="col-span-5"
                      />
                      <Input
                        placeholder="Value (e.g., 4mm Cast Acrylic)"
                        value={spec.value}
                        onChange={(e) => {
                          const copy = [...form.specifications];
                          copy[idx] = { ...copy[idx], value: e.target.value };
                          setForm({ ...form, specifications: copy });
                        }}
                        className="col-span-6"
                      />
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        onClick={() =>
                          setForm((prev) => ({
                            ...prev,
                            specifications: prev.specifications.filter((_, i) => i !== idx),
                          }))
                        }
                        className="col-span-1"
                      >
                        <X className="h-4 w-4 text-neutral-500" />
                      </Button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Customization Options */}
              <div className="grid gap-4 rounded-xl border border-neutral-200 p-4 sm:grid-cols-2">
                <div>
                  <Label>Available Shapes (comma-separated)</Label>
                  <Input
                    value={form.available_shapes_raw}
                    onChange={(e) => setForm({ ...form, available_shapes_raw: e.target.value })}
                    className="mt-1 text-xs"
                  />
                </div>
                <div>
                  <Label>Available Colors / Finishes (comma-separated)</Label>
                  <Input
                    value={form.available_colors_raw}
                    onChange={(e) => setForm({ ...form, available_colors_raw: e.target.value })}
                    className="mt-1 text-xs"
                  />
                </div>
              </div>

              {/* Toggles */}
              <div className="grid gap-3 rounded-xl bg-brand-light-grey p-4 text-xs sm:grid-cols-2">
                <label className="flex items-center gap-2 font-medium">
                  <input
                    type="checkbox"
                    checked={form.is_active}
                    onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                    className="h-4 w-4 accent-brand-gold"
                  />
                  Available on Public Website (Active)
                </label>
                <label className="flex items-center gap-2 font-medium">
                  <input
                    type="checkbox"
                    checked={form.is_featured}
                    onChange={(e) => setForm({ ...form, is_featured: e.target.checked })}
                    className="h-4 w-4 accent-brand-gold"
                  />
                  Featured Product
                </label>
                <label className="flex items-center gap-2 font-medium">
                  <input
                    type="checkbox"
                    checked={form.track_inventory}
                    onChange={(e) => setForm({ ...form, track_inventory: e.target.checked })}
                    className="h-4 w-4 accent-brand-gold"
                  />
                  Enforce Stock Limit at Checkout
                </label>
                <label className="flex items-center gap-2 font-medium">
                  <input
                    type="checkbox"
                    checked={form.requires_quotation}
                    onChange={(e) => setForm({ ...form, requires_quotation: e.target.checked })}
                    className="h-4 w-4 accent-brand-gold"
                  />
                  Requires Manual Quotation Approval
                </label>
              </div>

              {formError && (
                <p className="rounded-md bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                  {formError}
                </p>
              )}

              <div className="flex justify-end gap-3 border-t border-neutral-200 pt-4">
                <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  {saving ? "Saving Product..." : "Save Product"}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}

      {/* DELETE / ARCHIVE CONFIRMATION MODAL */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <Card className="w-full max-w-md p-6">
            <div className="flex items-start gap-3">
              <div className="rounded-full bg-red-100 p-2 text-red-600">
                <Archive className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-brand-black">
                  Delete {deleteTarget.name}?
                </h3>
                <p className="mt-2 text-sm text-neutral-600">
                  Are you sure you want to delete this product? This action will remove it from the active product catalogue.
                </p>
              </div>
            </div>

            {(deleteTarget.historical_order_count || 0) > 0 ? (
              <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                This product is linked to <strong>{deleteTarget.historical_order_count}</strong> historical order item(s). It will be <strong>soft-archived</strong> to preserve past orders, PDF invoices, and payment history.
              </div>
            ) : permissions.canPermanentDelete ? (
              <label className="mt-4 flex items-start gap-2 rounded-lg border border-neutral-200 bg-brand-light-grey p-3 text-xs text-neutral-700">
                <input
                  type="checkbox"
                  checked={permanentDeleteChecked}
                  onChange={(e) => setPermanentDeleteChecked(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-red-600"
                />
                <span>
                  <strong>Super Admin:</strong> Permanently delete this product from the database (no historical orders exist). Unchecked will safely archive it.
                </span>
              </label>
            ) : (
              <div className="mt-4 rounded-lg bg-brand-light-grey p-3 text-xs text-neutral-600">
                Product Manager action archives the product and removes it from public purchase.
              </div>
            )}

            <div className="mt-6 flex justify-end gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setDeleteTarget(null);
                  setPermanentDeleteChecked(false);
                }}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={deleting}
                onClick={handleDeleteConfirm}
              >
                {deleting ? "Processing..." : "Delete Product"}
              </Button>
            </div>
          </Card>
        </div>
      )}

      {/* MANAGE CATEGORIES MODAL */}
      {categoryModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <Card className="max-h-[90vh] w-full max-w-lg overflow-y-auto p-6">
            <div className="flex items-center justify-between border-b border-neutral-200 pb-3">
              <div>
                <h2 className="text-lg font-bold text-brand-black">Manage Product Categories</h2>
                <p className="text-xs text-neutral-500">
                  Add new categories or remove unused ones from your catalog.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCategoryModalOpen(false)}
                className="rounded-lg p-1.5 text-neutral-500 hover:bg-neutral-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateCategory} className="mt-4 space-y-3 rounded-lg bg-brand-light-grey p-4">
              <div>
                <Label htmlFor="cat-new-name">New Category Name *</Label>
                <Input
                  id="cat-new-name"
                  required
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  placeholder="e.g., Magnetic Badge"
                  className="mt-1 bg-white"
                />
              </div>
              <div>
                <Label htmlFor="cat-new-desc">Description (Optional)</Label>
                <Input
                  id="cat-new-desc"
                  value={newCategoryDesc}
                  onChange={(e) => setNewCategoryDesc(e.target.value)}
                  placeholder="Short description shown on storefront"
                  className="mt-1 bg-white"
                />
              </div>
              <div>
                <Label htmlFor="cat-new-image">Category Image (Optional)</Label>
                <div className="mt-1 flex items-center gap-3">
                  {newCategoryImagePreview ? (
                    <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-neutral-200 bg-white">
                      <img
                        src={newCategoryImagePreview}
                        alt="Category preview"
                        className="h-full w-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={clearCategoryImage}
                        aria-label="Remove category image"
                        className="absolute right-0.5 top-0.5 rounded-full bg-black/70 p-0.5 text-white hover:bg-black"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ) : null}
                  <Input
                    id="cat-new-image"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleCategoryImageSelect}
                    className="bg-white text-xs file:mr-3 file:rounded file:border-0 file:bg-brand-black file:px-3 file:py-1 file:text-xs file:font-semibold file:text-white"
                  />
                </div>
                <p className="mt-1 text-[11px] text-neutral-500">JPG, PNG, or WEBP up to 5 MB.</p>
              </div>
              {categoryError && (
                <p className="rounded-md bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                  {categoryError}
                </p>
              )}
              <Button type="submit" size="sm" disabled={categoryBusy}>
                {categoryBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                Add Category
              </Button>
            </form>

            <div className="mt-5 space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                Active Categories ({categoryList.length})
              </p>
              {categoryList.map((cat) => (
                <div
                  key={cat.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-neutral-200 px-3 py-2.5 text-sm"
                >
                  <div className="flex items-center gap-3">
                    {cat.image_url ? (
                      <img
                        src={cat.image_url}
                        alt={cat.name}
                        className="h-10 w-10 shrink-0 rounded-md border border-neutral-200 bg-white object-cover"
                      />
                    ) : (
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-dashed border-neutral-300 bg-neutral-50 text-[10px] font-semibold text-neutral-400">
                        IMG
                      </div>
                    )}
                    <div>
                      <p className="font-semibold text-brand-black">{cat.name}</p>
                      {cat.description && (
                        <p className="text-xs text-neutral-500">{cat.description}</p>
                      )}
                    </div>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={categoryBusy}
                    className="border-red-200 text-red-600 hover:bg-red-50"
                    onClick={() => handleDeleteCategory(cat)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
