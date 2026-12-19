import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Factory,
  Layers,
  MessageCircle,
  PackageCheck,
  Palette,
  Phone,
  ShieldCheck,
  Sparkles,
  Tag,
  Truck,
  Zap,
} from "lucide-react";
import { StorefrontShell } from "@/components/storefront/StorefrontShell";
import { ProductCard } from "@/components/storefront/ProductCard";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { getPublicCategories, getPublicProducts, getStoreSettings } from "@/services/catalog.service";
import { normalizeWhatsAppDigits } from "@/lib/whatsapp/order-link";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [{ categories }, { products: allProducts }, { settings }] = await Promise.all([
    getPublicCategories(),
    getPublicProducts({ pageSize: 20 }),
    getStoreSettings(),
  ]);

  const featuredProducts = allProducts.filter((p) => p.is_featured).slice(0, 4);
  const readyMadeProducts = allProducts.filter((p) => p.product_type === "ready_made").slice(0, 3);
  const customizedProducts = allProducts.filter((p) => p.product_type === "customized").slice(0, 3);

  return (
    <StorefrontShell>
      {/* Hero Banner */}
      <section className="relative overflow-hidden bg-[#0a0a0c] text-white">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_74%_45%,rgba(245,180,0,0.16),transparent_55%)]"
        />
        <div className="relative mx-auto max-w-7xl px-4 pb-8 pt-10 sm:px-6 lg:px-8 lg:pb-10 lg:pt-14">
          <div className="grid items-center gap-8 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <span className="inline-block rounded-full border border-brand-gold/75 bg-brand-gold/5 px-4 py-1 text-[11px] font-semibold uppercase tracking-widest text-brand-gold">
                CUSTOMIZED KEYCHAINS &amp; PROMOTIONAL PRODUCTS
              </span>

              <h1 className="mt-5 text-4xl font-extrabold leading-[1.1] tracking-tight text-white sm:text-5xl xl:text-[54px]">
                All Your Branding Needs,{" "}
                <span className="relative inline-block text-brand-gold">
                  in One Place.
                  <span
                    aria-hidden="true"
                    className="mt-1 block h-1 w-full rounded-full bg-gradient-to-r from-brand-gold via-amber-400 to-transparent"
                  />
                </span>
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-neutral-300">
                Custom keychains, lanyards, magnetic badges, mobile stands, custom t-shirts and more — all with premium printing and finishing for your business, brand or organization.
              </p>

              <div className="mt-7 flex flex-wrap gap-3">
                <Button asChild size="lg" variant="default">
                  <Link href="/products">
                    Explore Products
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
                <Button asChild size="lg" variant="outlineGold">
                  <Link href="/products?type=customized">
                    <Sparkles className="h-4 w-4" />
                    Customize Now
                  </Link>
                </Button>
                <Button asChild size="lg" variant="dark" className="border border-neutral-700">
                  <Link href="/track-order">
                    <Truck className="h-4 w-4 text-brand-gold" />
                    Track Your Order
                  </Link>
                </Button>
              </div>
            </div>

            <div className="flex justify-center lg:col-span-6 lg:justify-end">
              <div className="relative w-full max-w-[582px] overflow-hidden rounded-2xl bg-[#0a0a0c]">
                <img
                  src="/images/home-hero-showcase.jpg"
                  alt="Custom Acrylic Keychains, Corporate Lanyards, Magnetic Badges, Mobile Stands, and Customised Polo T-Shirts"
                  className="block h-auto w-full object-contain"
                />
                {/* Soft perimeter vignette so edges blend cleanly into the obsidian background */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 shadow-[inset_0_0_28px_14px_#0a0a0c]"
                />
              </div>
            </div>
          </div>

          <div className="mt-8 grid grid-cols-2 gap-4 border-t border-brand-gold/25 pt-6 sm:grid-cols-4">
            <div className="flex items-center gap-3">
              <Tag className="h-5 w-5 shrink-0 text-brand-gold" />
              <div className="text-xs leading-snug">
                <p className="font-semibold text-white">Custom Die-Cut</p>
                <p className="text-neutral-400">Keychains</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Layers className="h-5 w-5 shrink-0 text-brand-gold" />
              <div className="text-xs leading-snug">
                <p className="font-semibold text-white">Premium</p>
                <p className="text-neutral-400">Printing &amp; Finishing</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Zap className="h-5 w-5 shrink-0 text-brand-gold" />
              <div className="text-xs leading-snug">
                <p className="font-semibold text-white">Bulk &amp; Corporate</p>
                <p className="text-neutral-400">Orders</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Truck className="h-5 w-5 shrink-0 text-brand-gold" />
              <div className="text-xs leading-snug">
                <p className="font-semibold text-white">PAN India</p>
                <p className="text-neutral-400">Delivery</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Product Categories */}
      <section className="bg-brand-light-grey py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-brand-gold-hover">
                Browse By Material
              </p>
              <h2 className="mt-1 text-3xl font-bold text-brand-black">Product Categories</h2>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link href="/categories">View All Categories</Link>
            </Button>
          </div>

          <div className="mt-8 grid items-stretch gap-5 sm:grid-cols-2 lg:grid-cols-5">
            {categories.map((cat) => (
              <Link
                key={cat.id}
                href={`/products?category=${cat.slug}`}
                className="group flex h-full flex-col overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-sm transition hover:border-brand-gold hover:shadow-md"
              >
                <div className="aspect-[4/3] w-full overflow-hidden border-b border-neutral-100 bg-white p-2.5">
                  <img
                    src={cat.image_url || `/images/categories/${cat.slug}.jpg`}
                    alt={cat.name}
                    className="h-full w-full object-contain object-center transition duration-300 group-hover:scale-105"
                  />
                </div>
                <div className="flex flex-1 flex-col justify-between p-4">
                  <div>
                    <h3 className="text-sm font-bold leading-snug text-brand-black group-hover:text-brand-gold-hover">
                      {cat.name}
                    </h3>
                    <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-neutral-600">
                      {cat.description}
                    </p>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Featured Products */}
      <section className="py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-brand-gold-hover">
                Popular Merchandise
              </p>
              <h2 className="mt-1 text-3xl font-bold text-brand-black">Featured Products</h2>
            </div>
            <Button asChild variant="dark" size="sm">
              <Link href="/products">View Full Catalogue</Link>
            </Button>
          </div>

          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {featuredProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </div>
      </section>

      {/* Customized Product Section */}
      <section className="bg-brand-black py-16 text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <Badge variant="dark" className="border-brand-gold">
                BUSINESS CUSTOMIZATION
              </Badge>
              <h2 className="mt-4 text-3xl font-bold text-white">
                Customized Keychains &amp; Branded Lanyards
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-neutral-300">
                Upload your brand logo and reference artwork, choose front and back printing specs, select shapes and finishes, or request a tailored bulk quotation for custom molds.
              </p>
              <ul className="mt-6 space-y-2.5 text-sm text-neutral-200">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-brand-gold" />
                  Business name, shape &amp; color specification capture
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-brand-gold" />
                  Multi-file logo &amp; reference uploads (JPG, PNG, PDF)
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-brand-gold" />
                  Design proof approval before workshop production
                </li>
              </ul>
              <Button asChild className="mt-7" size="lg">
                <Link href="/products?type=customized">Start Custom Order</Link>
              </Button>
            </div>

            <div className="grid gap-5 sm:grid-cols-3 lg:col-span-7">
              {customizedProducts.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Ready-Made Product Section */}
      <section className="py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-brand-gold-hover">
                Fast Dispatch
              </p>
              <h2 className="mt-1 text-3xl font-bold text-brand-black">Ready-Made Keychain Designs</h2>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link href="/products?type=ready_made">Shop Ready-Made</Link>
            </Button>
          </div>
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {readyMadeProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </div>
      </section>

      {/* Why Choose Us & How Ordering Works */}
      <section className="bg-brand-light-grey py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <p className="text-xs font-bold uppercase tracking-widest text-brand-gold-hover">
              Manufacturing Excellence
            </p>
            <h2 className="mt-1 text-3xl font-bold text-brand-black">Why Choose Global Creations</h2>
          </div>

          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: Factory,
                title: "In-House Production",
                desc: "Dedicated UV printing, laser cutting, and metal engraving equipment for tight quality control.",
              },
              {
                icon: Palette,
                title: "Bespoke Business Shapes",
                desc: "Every shop, dealership, and organization gets a distinct silhouette built around its logo.",
              },
              {
                icon: ShieldCheck,
                title: "Transparent Tracking",
                desc: "Every order gets a unique ID (GC-2026-xxxxx), instant order tracking, and ready-product photos.",
              },
              {
                icon: Award,
                title: "Bulk & Retail Friendly",
                desc: "Supports both ready-made unit orders and bulk custom batches with GST invoicing.",
              },
            ].map((item) => (
              <Card key={item.title} className="p-6">
                <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-brand-black text-brand-gold">
                  <item.icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-bold text-brand-black">{item.title}</h3>
                <p className="mt-2 text-sm text-neutral-600">{item.desc}</p>
              </Card>
            ))}
          </div>

          {/* How Ordering Works */}
          <div className="mt-16 rounded-2xl border border-neutral-200 bg-white p-8">
            <h3 className="text-center text-2xl font-bold text-brand-black">How Ordering Works</h3>
            <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { step: "01", icon: Layers, title: "Browse & Configure", desc: "Explore ready-made or custom products without logging in." },
                { step: "02", icon: Sparkles, title: "Upload Logo & Specs", desc: "Add your business shape, colors, quantity, and artwork files." },
                { step: "03", icon: PackageCheck, title: "Checkout & Order ID", desc: "Sign in at checkout, pay via Razorpay, and receive GC-2026-xxxxx." },
                { step: "04", icon: Truck, title: "Track & Receive", desc: "Follow WhatsApp updates and verify ready-product media online." },
              ].map((s) => (
                <div key={s.step} className="relative rounded-xl bg-brand-light-grey p-5">
                  <span className="font-mono text-xs font-bold text-brand-gold-hover">STEP {s.step}</span>
                  <s.icon className="mt-3 h-6 w-6 text-brand-black" />
                  <h4 className="mt-3 text-sm font-bold text-brand-black">{s.title}</h4>
                  <p className="mt-1 text-xs text-neutral-600">{s.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Representative Client Sectors / Testimonials */}
      <section className="py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <p className="text-xs font-bold uppercase tracking-widest text-brand-gold-hover">
              Built For Organizations
            </p>
            <h2 className="mt-1 text-3xl font-bold text-brand-black">Trusted Across Business Sectors</h2>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {[
              {
                quote:
                  "Uploading our showroom logo and checking ready-product photos before dispatch eliminated back-and-forth phone calls.",
                role: "Automotive & Retail Showrooms",
                useCase: "Custom Shape Metal & Acrylic Keychains",
              },
              {
                quote:
                  "Coordinating conference lanyards and custom badge keychains with live production status kept our organizing committee on schedule.",
                role: "Corporate Events & Agencies",
                useCase: "Sublimation Lanyard Keychains",
              },
              {
                quote:
                  "Both our repeat walk-in orders and online reorders share the same unique GC order tracking and GST invoice format.",
                role: "Educational & Institutional Buyers",
                useCase: "3D Soft PVC & Promotional Batches",
              },
            ].map((t) => (
              <Card key={t.role} className="flex flex-col justify-between p-6">
                <p className="text-sm italic leading-relaxed text-neutral-700">&ldquo;{t.quote}&rdquo;</p>
                <div className="mt-5 border-t border-neutral-100 pt-4">
                  <p className="text-sm font-bold text-brand-black">{t.role}</p>
                  <p className="text-xs text-brand-gold-hover">{t.useCase}</p>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Contact Section */}
      <section className="border-t border-neutral-200 bg-brand-black py-14 text-white">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 sm:px-6 md:flex-row md:items-center lg:px-8">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-brand-gold">
              Need Bulk Pricing Or Custom Shapes?
            </p>
            <h2 className="mt-1 text-2xl font-bold">Speak With the Global Creations Production Desk</h2>
            <p className="mt-2 text-sm text-neutral-300">
              {settings.contact_phone}  •  {settings.business_email}
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button asChild variant="default">
              <Link href="/contact">
                <Phone className="h-4 w-4" />
                Contact Us
              </Link>
            </Button>
            <Button asChild variant="outlineGold">
              <a
                href={`https://wa.me/${normalizeWhatsAppDigits(settings.whatsapp_number)}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <MessageCircle className="h-4 w-4" />
                WhatsApp Inquiry
              </a>
            </Button>
          </div>
        </div>
      </section>
    </StorefrontShell>
  );
}
