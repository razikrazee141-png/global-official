"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Archive, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { formatCurrency } from "@/lib/utils";
import type { Category, Product } from "@/types/database";

export default function AdminProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    category_id: "",
    sku: "",
    name: "",
    slug: "",
    short_description: "",
    product_type: "customized" as "ready_made" | "customized",
    base_price: 50,
    requires_quotation: false,
    min_quantity: 25,
    max_quantity: 5000,
    stock_quantity: 1000,
    is_featured: true,
    image_path: "/images/keychains-hero.jpg",
  });

  const loadData = async () => {
    setLoading(true);
    const res = await fetch("/api/admin/products");
    const data = (await res.json()) as {
      products?: Product[];
      categories?: Category[];
      error?: string;
    };
    if (!res.ok) {
      setError(data.error || "Unable to load admin products.");
    } else {
      setProducts(data.products || []);
      setCategories(data.categories || []);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/admin/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        category_id: form.category_id || null,
        image_paths: [form.image_path],
      }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      setError(data.error || "Failed to add product.");
      return;
    }
    await loadData();
  };

  const handleArchiveOrDelete = async (id: string) => {
    await fetch(`/api/admin/products/${id}`, { method: "DELETE" });
    await loadData();
  };

  return (
    <div className="min-h-screen bg-brand-light-grey px-4 py-8 sm:px-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <Link href="/admin" className="text-xs font-semibold text-brand-gold-hover hover:underline">
              ← Back to Admin Dashboard
            </Link>
            <h1 className="mt-1 text-2xl font-bold text-brand-black">Product Management</h1>
          </div>
        </div>

        {error && (
          <Card className="border-amber-300 bg-amber-50 p-4 text-xs font-semibold text-amber-900">
            {error}
          </Card>
        )}

        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="p-6 lg:col-span-5">
            <h2 className="flex items-center gap-2 text-base font-bold">
              <Plus className="h-4 w-4 text-brand-gold-hover" /> Add New Product
            </h2>
            <form onSubmit={handleCreate} className="mt-4 space-y-3">
              <div>
                <Label>Category</Label>
                <select
                  value={form.category_id}
                  onChange={(e) => setForm({ ...form, category_id: e.target.value })}
                  className="mt-1 h-10 w-full rounded-md border border-neutral-300 bg-white px-3 text-sm"
                >
                  <option value="">Select Category</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>SKU *</Label>
                  <Input required value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} placeholder="GC-ACR-009" className="mt-1" />
                </div>
                <div>
                  <Label>Type</Label>
                  <select
                    value={form.product_type}
                    onChange={(e) => setForm({ ...form, product_type: e.target.value as "ready_made" | "customized" })}
                    className="mt-1 h-10 w-full rounded-md border border-neutral-300 bg-white px-2 text-sm"
                  >
                    <option value="customized">Customized</option>
                    <option value="ready_made">Ready-Made</option>
                  </select>
                </div>
              </div>
              <div>
                <Label>Product Name *</Label>
                <Input
                  required
                  value={form.name}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      name: e.target.value,
                      slug: e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
                    })
                  }
                  className="mt-1"
                />
              </div>
              <div>
                <Label>Slug *</Label>
                <Input required value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} className="mt-1 font-mono text-xs" />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <Label>Price (INR)</Label>
                  <Input type="number" min={0} value={form.base_price} onChange={(e) => setForm({ ...form, base_price: Number(e.target.value) })} className="mt-1" />
                </div>
                <div>
                  <Label>Min Qty</Label>
                  <Input type="number" min={1} value={form.min_quantity} onChange={(e) => setForm({ ...form, min_quantity: Number(e.target.value) })} className="mt-1" />
                </div>
                <div>
                  <Label>Stock</Label>
                  <Input type="number" min={0} value={form.stock_quantity} onChange={(e) => setForm({ ...form, stock_quantity: Number(e.target.value) })} className="mt-1" />
                </div>
              </div>
              <div>
                <Label>Short Description</Label>
                <Textarea value={form.short_description} onChange={(e) => setForm({ ...form, short_description: e.target.value })} className="mt-1" />
              </div>
              <label className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={form.requires_quotation}
                  onChange={(e) => setForm({ ...form, requires_quotation: e.target.checked })}
                />
                Requires manual quotation before payment
              </label>
              <Button type="submit" className="w-full">
                Create Product
              </Button>
            </form>
          </Card>

          <Card className="p-6 lg:col-span-7">
            <h2 className="text-base font-bold">Catalog Products ({products.length})</h2>
            {loading ? (
              <p className="mt-4 text-sm text-neutral-500">Loading...</p>
            ) : (
              <div className="mt-4 divide-y divide-neutral-100">
                {products.map((p) => (
                  <div key={p.id} className="flex items-center justify-between py-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-bold text-brand-black">{p.name}</p>
                        <Badge variant={p.is_archived ? "danger" : "default"}>
                          {p.is_archived ? "Archived" : p.product_type}
                        </Badge>
                      </div>
                      <p className="text-xs text-neutral-500">
                        {p.sku} • {formatCurrency(Number(p.base_price))} • MOQ: {p.min_quantity}
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => handleArchiveOrDelete(p.id)}
                    >
                      <Archive className="h-3.5 w-3.5" />
                      Archive
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
