import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  Check,
  Clock,
  LayoutGrid,
  Palette,
  ShieldCheck,
  Tag,
  Truck,
} from "lucide-react";
import { StorefrontShell } from "@/components/storefront/StorefrontShell";
import { ProductCard } from "@/components/storefront/ProductCard";
import { getPublicCategories, getPublicProducts, getStoreSettings } from "@/services/catalog.service";
import { normalizeWhatsAppDigits } from "@/lib/whatsapp/order-link";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [{ categories }, { products: allProducts }, { settings }] = await Promise.all([
    getPublicCategories(),
    getPublicProducts({ pageSize: 20 }),
    getStoreSettings(),
  ]);

  const popularProducts = (
    allProducts.filter((p) => p.is_featured).length > 0
      ? allProducts.filter((p) => p.is_featured)
      : allProducts
  ).slice(0, 8);

  const waDigits = normalizeWhatsAppDigits(settings.whatsapp_number);
  const quoteUrl = `https://wa.me/${waDigits}?text=${encodeURIComponent(
    "Hello Global Creations, I would like a custom quote for branded keychains / promotional merchandise."
  )}`;

  return (
    <StorefrontShell>
      {/* Hero Banner */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#0A0A0A] via-[#1B0808] to-[#7F1D1D] pb-24 pt-10 text-white lg:pb-28 lg:pt-14">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_70%_40%,rgba(239,68,68,0.28),transparent_58%)]"
        />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <span className="inline-block rounded bg-brand-red px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.2em] text-white shadow-sm">
                WE PRINT &amp; CRAFT YOUR
              </span>
              <h1 className="mt-3 font-black uppercase leading-[1.02] tracking-tight">
                <span className="block text-5xl text-white sm:text-6xl">
                  BRAND <span className="text-red-400">INTO</span>
                </span>
                <span className="block text-4xl text-white sm:text-5xl">REALITY</span>
              </h1>
              <p className="mt-4 max-w-lg text-sm leading-relaxed text-neutral-300 sm:text-base">
                High-quality custom keychains, corporate lanyards, magnetic badges, mobile stands &amp; customised t-shirts crafted for businesses and events.
              </p>

              {/* 3 Trust Pillars */}
              <div className="mt-6 grid grid-cols-3 gap-3 border-y border-white/10 py-3.5 text-xs">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-5 w-5 shrink-0 text-brand-red-bright" />
                  <div className="leading-tight">
                    <p className="font-bold uppercase text-white">Premium Quality</p>
                    <p className="text-[11px] text-neutral-400">HD UV &amp; Laser Finish</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Truck className="h-5 w-5 shrink-0 text-brand-red-bright" />
                  <div className="leading-tight">
                    <p className="font-bold uppercase text-white">Fast Delivery</p>
                    <p className="text-[11px] text-neutral-400">All India Shipping</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Tag className="h-5 w-5 shrink-0 text-brand-red-bright" />
                  <div className="leading-tight">
                    <p className="font-bold uppercase text-white">Factory Prices</p>
                    <p className="text-[11px] text-neutral-400">Bulk &amp; Retail Friendly</p>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Link
                  href="/products"
                  className="inline-flex h-11 items-center gap-2 rounded-md bg-brand-red px-6 text-xs font-extrabold uppercase tracking-wider text-white shadow-lg transition hover:bg-brand-red-hover"
                >
                  ORDER NOW
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <a
                  href={quoteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-11 items-center gap-2 rounded-md border-2 border-white bg-black/50 px-6 text-xs font-extrabold uppercase tracking-wider text-white transition hover:border-brand-red-bright hover:bg-brand-red"
                >
                  GET A QUOTE
                </a>
              </div>
            </div>

            <div className="relative flex justify-center lg:col-span-6 lg:justify-end">
              <div className="relative w-full max-w-[582px] overflow-hidden rounded-2xl bg-[#0A0A0A] shadow-2xl ring-2 ring-brand-red/60">
                <img
                  src="/images/home-hero-showcase.jpg"
                  alt="Custom Keychains, Lanyards, Magnetic Badges, Mobile Stands, and Polo T-Shirts"
                  className="block h-auto w-full object-contain"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 shadow-[inset_0_0_26px_10px_#0A0A0A]"
                />
              </div>

              <div className="absolute -bottom-3 right-2 hidden h-20 w-20 flex-col items-center justify-center rounded-full border-2 border-white bg-brand-red text-center shadow-xl sm:flex">
                <span className="text-[9px] font-bold uppercase text-red-100">BULK</span>
                <span className="text-sm font-black leading-tight text-white">DIRECT</span>
                <span className="text-[9px] font-bold uppercase text-red-100">FACTORY</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Overlapping Floating White Category Bar */}
      <section className="relative z-10 -mt-14 px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl rounded-2xl border border-neutral-200 border-t-4 border-t-brand-red bg-white p-3 shadow-xl sm:p-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {categories.slice(0, 5).map((cat) => (
              <Link
                key={cat.id}
                href={`/products?category=${cat.slug}`}
                className="group flex flex-col items-center rounded-xl border border-neutral-100 bg-white p-3 text-center transition hover:border-brand-red hover:bg-red-50/50"
              >
                <div className="flex h-16 w-full items-center justify-center overflow-hidden rounded-lg bg-white p-1">
                  <img
                    src={cat.image_url || `/images/categories/${cat.slug}.jpg`}
                    alt={cat.name}
                    className="h-full w-auto object-contain transition-transform duration-300 group-hover:scale-105"
                  />
                </div>
                <h2 className="mt-2 line-clamp-1 text-xs font-extrabold uppercase tracking-wide text-black group-hover:text-brand-red">
                  {cat.name}
                </h2>
                <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-neutral-500">
                  {cat.description}
                </p>
              </Link>
            ))}

            <Link
              href="/categories"
              className="flex flex-col items-center justify-center rounded-xl bg-brand-red p-4 text-center text-white shadow-md transition hover:bg-[#0D0D0D]"
            >
              <LayoutGrid className="h-7 w-7 text-white" />
              <span className="mt-2.5 text-xs font-extrabold uppercase tracking-wider">
                VIEW ALL
                <br />
                CATEGORIES
              </span>
            </Link>
          </div>
        </div>
      </section>

      {/* Popular Products */}
      <section className="bg-white pb-14 pt-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-200 pb-3">
            <h2 className="border-l-4 border-brand-red pl-3 text-xl font-black uppercase tracking-wide text-black sm:text-2xl">
              POPULAR PRODUCTS
            </h2>
            <Link
              href="/products"
              className="inline-flex items-center gap-1.5 rounded-md border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-extrabold uppercase tracking-wider text-brand-red transition hover:bg-brand-red hover:text-white"
            >
              VIEW ALL PRODUCTS
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {popularProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </div>
      </section>

      {/* Bold Red Bulk Offer & Trust Banner */}
      <section className="bg-gradient-to-r from-[#7F1D1D] via-[#DC2626] to-[#B91C1C] py-8 text-white shadow-inner">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
          <div className="flex flex-wrap items-center gap-4 border-b border-white/20 pb-4 lg:border-b-0 lg:border-r lg:pb-0 lg:pr-8">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-red-100">
                CUSTOM &amp; BULK DEALS
              </p>
              <p className="text-xl font-black uppercase text-white">
                WHOLESALE PRICING
              </p>
              <p className="text-xs text-red-100">For Shops, Corporates &amp; Events</p>
              <Link
                href="/products"
                className="mt-3 inline-flex items-center gap-1.5 rounded bg-[#0D0D0D] px-4 py-1.5 text-[11px] font-bold uppercase tracking-wider text-white shadow transition hover:bg-black"
              >
                EXPLORE CATALOG <ArrowRight className="h-3 w-3 text-brand-red-bright" />
              </Link>
            </div>
          </div>

          <div className="grid flex-1 grid-cols-2 gap-4 sm:grid-cols-4">
            {[
              { icon: Palette, title: "CUSTOM DESIGN", sub: "Upload logo & specs" },
              { icon: Truck, title: "ALL INDIA SHIPPING", sub: "Fast courier dispatch" },
              { icon: Award, title: "100% QUALITY", sub: "Checked every batch" },
              { icon: Clock, title: "ON TIME DELIVERY", sub: "Live order tracking" },
            ].map((feat) => (
              <div key={feat.title} className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#0D0D0D] text-white shadow">
                  <feat.icon className="h-4 w-4 text-brand-red-bright" />
                </div>
                <div className="text-xs leading-tight">
                  <p className="font-bold uppercase text-white">{feat.title}</p>
                  <p className="mt-0.5 text-[11px] text-red-100">{feat.sub}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works + Why Choose Us */}
      <section className="bg-[#F7F7F8] py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-8 lg:grid-cols-12">
            {/* 4-Step Horizontal Stepper */}
            <div className="lg:col-span-7">
              <h2 className="border-l-4 border-brand-red pl-3 text-xl font-black uppercase tracking-wide text-black sm:text-2xl">
                HOW IT WORKS
              </h2>
              <div className="mt-7 grid grid-cols-2 gap-5 sm:grid-cols-4">
                {[
                  {
                    num: "1",
                    title: "CHOOSE PRODUCT",
                    desc: "Pick the product & quantity you need",
                  },
                  {
                    num: "2",
                    title: "CUSTOMIZE / UPLOAD",
                    desc: "Add logo, shape, colors & notes",
                  },
                  {
                    num: "3",
                    title: "CONFIRM ON WHATSAPP",
                    desc: "Pay on WhatsApp & get Order ID",
                  },
                  {
                    num: "4",
                    title: "TRACK & DELIVER",
                    desc: "Track live with your Order ID",
                  },
                ].map((step) => (
                  <div key={step.num} className="text-center">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-brand-red text-base font-black text-white shadow-md ring-4 ring-red-100">
                      {step.num}
                    </div>
                    <h3 className="mt-3 text-xs font-extrabold uppercase tracking-wide text-black">
                      {step.title}
                    </h3>
                    <p className="mt-1 text-xs leading-snug text-neutral-600">{step.desc}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Why Choose Us Card */}
            <div className="lg:col-span-5">
              <div className="overflow-hidden rounded-2xl border border-neutral-200 border-t-4 border-t-brand-red bg-white p-6 shadow-sm">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h2 className="text-lg font-black uppercase tracking-wide text-black">
                      WHY CHOOSE <span className="text-brand-red">US?</span>
                    </h2>
                    <ul className="mt-4 space-y-2.5 text-xs font-semibold text-neutral-800 sm:text-sm">
                      {[
                        "Latest UV Printing & Laser Tech",
                        "Premium Quality Materials",
                        "Factory Direct Pricing",
                        "Quick Turnaround Time",
                        "Live Order ID Tracking",
                      ].map((point) => (
                        <li key={point} className="flex items-center gap-2.5">
                          <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-brand-red text-white">
                            <Check className="h-3 w-3" />
                          </span>
                          {point}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <img
                    src="/images/printing-workshop.jpg"
                    alt="In-House Printing Workshop"
                    className="hidden h-28 w-28 shrink-0 rounded-xl object-cover ring-1 ring-neutral-200 sm:block"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </StorefrontShell>
  );
}
