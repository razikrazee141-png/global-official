"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowRight,
  ChevronDown,
  Menu,
  MessageCircle,
  PackageSearch,
  Phone,
  Search,
  ShoppingBag,
  Sparkles,
  Truck,
  User,
  X,
} from "lucide-react";
import { useCart } from "@/hooks/use-cart";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { normalizeWhatsAppDigits } from "@/lib/whatsapp/order-link";
import { STARTER_CATEGORIES } from "@/lib/catalog/fallback-catalog";

const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/products", label: "Products" },
  { href: "/track-order", label: "Track Order" },
  { href: "/about", label: "About Us" },
  { href: "/contact", label: "Contact" },
];

export function Navbar({
  whatsappNumber: initialWhatsapp,
}: {
  whatsappNumber?: string;
  address?: string;
} = {}) {
  const pathname = usePathname();
  const router = useRouter();
  const { items, hydrated } = useCart();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [catOpen, setCatOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [whatsappNumber, setWhatsappNumber] = useState(initialWhatsapp || "+91 7204845333");

  const catMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const supabase = createBrowserSupabaseClient();
    if (!supabase) return;
    supabase.auth.getUser().then(({ data }) => {
      setUserEmail(data.user?.email ?? null);
    });
  }, [pathname]);

  useEffect(() => {
    if (initialWhatsapp) {
      setWhatsappNumber(initialWhatsapp);
      return;
    }
    fetch("/api/store-settings")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { whatsapp_number?: string } | null) => {
        if (d?.whatsapp_number) setWhatsappNumber(d.whatsapp_number);
      })
      .catch(() => {});
  }, [initialWhatsapp]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (catMenuRef.current && !catMenuRef.current.contains(e.target as Node)) {
        setCatOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const itemCount = hydrated ? items.length : 0;
  const waDigits = normalizeWhatsAppDigits(whatsappNumber);
  const bulkEnquiryUrl = `https://wa.me/${waDigits}?text=${encodeURIComponent(
    "Hello Global Creations, I would like to enquire about customized products & bulk orders."
  )}`;

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    setSearchOpen(false);
    setMobileOpen(false);
    router.push(q ? `/products?q=${encodeURIComponent(q)}` : "/products");
  };

  return (
    <header className="sticky top-0 z-40 bg-white shadow-md">
      {/* Top Announcement & Utility Bar */}
      <div className="bg-[#0D0D0D] text-xs text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2 sm:px-6 lg:px-8">
          <div className="flex items-center gap-4">
            <a
              href={bulkEnquiryUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 font-semibold text-white transition hover:text-brand-red-bright"
            >
              <Phone className="h-3.5 w-3.5 text-brand-red-bright" />
              <span>{whatsappNumber}</span>
            </a>
            <span className="hidden items-center gap-1.5 text-neutral-300 sm:inline-flex">
              <Truck className="h-3.5 w-3.5 text-brand-red-bright" />
              All India Delivery • Custom &amp; Bulk Orders
            </span>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/track-order"
              className="hidden items-center gap-1 text-neutral-300 transition hover:text-white md:inline-flex"
            >
              <PackageSearch className="h-3.5 w-3.5 text-brand-red-bright" />
              Quick Track
            </Link>
            <a
              href={bulkEnquiryUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded bg-brand-red px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-white transition hover:bg-brand-red-hover"
            >
              <MessageCircle className="h-3 w-3" />
              Bulk Enquiry
              <ArrowRight className="h-3 w-3" />
            </a>
          </div>
        </div>
      </div>

      {/* Main White Navigation Bar */}
      <div className="border-b-2 border-brand-red bg-white text-black">
        <div className="mx-auto flex h-[76px] max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          {/* Logo */}
          <Link href="/" className="flex shrink-0 items-center py-1">
            <img
              src="/images/logo.png?v=2"
              alt="Global Creations — Design Your Concept"
              className="h-12 w-auto object-contain sm:h-14"
            />
          </Link>

          {/* Desktop Navigation Pills + Categories Dropdown */}
          <nav className="hidden items-center gap-1.5 lg:flex">
            {NAV_LINKS.slice(0, 2).map((link) => {
              const active =
                link.href === "/" ? pathname === "/" : pathname.startsWith(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={cn(
                    "rounded-full px-3.5 py-2 text-xs font-extrabold uppercase tracking-wider transition",
                    active
                      ? "bg-brand-red text-white shadow-sm"
                      : "text-neutral-800 hover:bg-red-50 hover:text-brand-red"
                  )}
                >
                  {link.label}
                </Link>
              );
            })}

            {/* Categories Dropdown */}
            <div
              ref={catMenuRef}
              className="relative"
              onMouseEnter={() => setCatOpen(true)}
              onMouseLeave={() => setCatOpen(false)}
            >
              <button
                type="button"
                onClick={() => setCatOpen((prev) => !prev)}
                className={cn(
                  "inline-flex items-center gap-1 rounded-full px-3.5 py-2 text-xs font-extrabold uppercase tracking-wider transition",
                  pathname.startsWith("/categories")
                    ? "bg-brand-red text-white shadow-sm"
                    : "text-neutral-800 hover:bg-red-50 hover:text-brand-red"
                )}
              >
                Categories
                <ChevronDown
                  className={cn("h-3.5 w-3.5 transition-transform", catOpen && "rotate-180")}
                />
              </button>

              {catOpen && (
                <div className="absolute left-0 top-full z-50 w-72 pt-2">
                  <div className="overflow-hidden rounded-xl border border-neutral-200 border-t-2 border-t-brand-red bg-white p-2 shadow-xl">
                    {STARTER_CATEGORIES.map((cat) => (
                      <Link
                        key={cat.slug}
                        href={`/products?category=${cat.slug}`}
                        onClick={() => setCatOpen(false)}
                        className="flex items-center gap-3 rounded-lg px-3 py-2 text-xs font-bold text-neutral-800 transition hover:bg-red-50 hover:text-brand-red"
                      >
                        <img
                          src={cat.image_url || `/images/categories/${cat.slug}.jpg`}
                          alt={cat.name}
                          className="h-8 w-8 shrink-0 rounded border border-neutral-100 bg-white object-contain p-0.5"
                        />
                        <span className="truncate">{cat.name}</span>
                      </Link>
                    ))}
                    <div className="mt-1 border-t border-neutral-100 pt-1">
                      <Link
                        href="/categories"
                        onClick={() => setCatOpen(false)}
                        className="flex items-center justify-between rounded-lg bg-[#0D0D0D] px-3 py-2 text-xs font-bold uppercase tracking-wider text-white transition hover:bg-brand-red"
                      >
                        <span>View All Categories</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {NAV_LINKS.slice(2).map((link) => {
              const active = pathname.startsWith(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={cn(
                    "rounded-full px-3.5 py-2 text-xs font-extrabold uppercase tracking-wider transition",
                    active
                      ? "bg-brand-red text-white shadow-sm"
                      : "text-neutral-800 hover:bg-red-50 hover:text-brand-red"
                  )}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          {/* Right Utility Controls */}
          <div className="flex items-center gap-2">
            {/* Search Toggle */}
            <button
              type="button"
              onClick={() => setSearchOpen((prev) => !prev)}
              aria-label="Search Products"
              className={cn(
                "inline-flex h-10 w-10 items-center justify-center rounded-full border transition",
                searchOpen
                  ? "border-brand-red bg-brand-red text-white"
                  : "border-neutral-200 bg-neutral-50 text-neutral-800 hover:border-brand-red hover:text-brand-red"
              )}
            >
              {searchOpen ? <X className="h-4 w-4" /> : <Search className="h-4 w-4" />}
            </button>

            {/* Account / Login Pill */}
            <Link
              href={userEmail ? "/account" : "/login"}
              aria-label={userEmail ? "My Account" : "Customer Login"}
              className="hidden h-10 items-center gap-1.5 rounded-full border border-neutral-200 bg-neutral-50 px-3.5 text-xs font-bold uppercase tracking-wide text-neutral-800 transition hover:border-brand-red hover:text-brand-red sm:inline-flex"
            >
              <User className="h-4 w-4 text-brand-red" />
              <span>{userEmail ? "Account" : "Login"}</span>
            </Link>

            {/* Cart Pill */}
            <Link
              href="/cart"
              aria-label="Shopping Cart"
              className="inline-flex h-10 items-center gap-2 rounded-full bg-[#0D0D0D] px-3.5 text-xs font-bold uppercase tracking-wide text-white shadow-sm transition hover:bg-brand-red"
            >
              <ShoppingBag className="h-4 w-4 text-white" />
              <span className="hidden sm:inline">Cart</span>
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-red px-1.5 text-[11px] font-extrabold text-white ring-1 ring-white/30">
                {itemCount}
              </span>
            </Link>

            {/* Mobile Menu Toggle */}
            <button
              type="button"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-neutral-200 text-neutral-800 hover:border-brand-red hover:text-brand-red lg:hidden"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label="Toggle menu"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Expandable Search Bar */}
        {searchOpen && (
          <div className="border-t border-neutral-200 bg-neutral-50 px-4 py-3">
            <form onSubmit={handleSearchSubmit} className="mx-auto flex max-w-2xl gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3.5 top-3 h-4 w-4 text-neutral-400" />
                <input
                  type="search"
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search acrylic keychains, lanyards, magnetic badges, mobile stands, t-shirts..."
                  className="h-10 w-full rounded-full border border-neutral-300 bg-white pl-10 pr-4 text-sm text-black focus:border-brand-red focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="h-10 rounded-full bg-brand-red px-6 text-xs font-extrabold uppercase tracking-wider text-white transition hover:bg-brand-red-hover"
              >
                Search
              </button>
            </form>
          </div>
        )}
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="border-b-2 border-brand-red bg-white px-4 py-4 shadow-lg lg:hidden">
          <form onSubmit={handleSearchSubmit} className="mb-4 flex gap-2">
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search products..."
              className="h-10 flex-1 rounded-lg border border-neutral-300 bg-neutral-50 px-3 text-sm text-black focus:border-brand-red focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-lg bg-brand-red px-4 text-xs font-bold uppercase text-white"
            >
              Go
            </button>
          </form>

          <nav className="flex flex-col gap-1">
            {NAV_LINKS.map((link) => {
              const active =
                link.href === "/" ? pathname === "/" : pathname.startsWith(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    "rounded-lg px-3 py-2.5 text-xs font-extrabold uppercase tracking-wider",
                    active
                      ? "bg-brand-red text-white"
                      : "text-neutral-800 hover:bg-red-50 hover:text-brand-red"
                  )}
                >
                  {link.label}
                </Link>
              );
            })}

            <div className="my-2 border-t border-neutral-100 pt-2">
              <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-widest text-neutral-400">
                Categories
              </p>
              <div className="grid grid-cols-2 gap-1.5 px-1">
                {STARTER_CATEGORIES.map((cat) => (
                  <Link
                    key={cat.slug}
                    href={`/products?category=${cat.slug}`}
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center gap-2 rounded-lg border border-neutral-100 bg-neutral-50 px-2.5 py-2 text-[11px] font-bold text-neutral-800 hover:border-brand-red hover:text-brand-red"
                  >
                    <Sparkles className="h-3 w-3 shrink-0 text-brand-red" />
                    <span className="truncate">{cat.name}</span>
                  </Link>
                ))}
              </div>
            </div>

            <div className="mt-2 grid grid-cols-2 gap-2 border-t border-neutral-100 pt-3">
              <Link
                href={userEmail ? "/account" : "/login"}
                onClick={() => setMobileOpen(false)}
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-neutral-300 text-xs font-bold uppercase text-black"
              >
                <User className="h-3.5 w-3.5 text-brand-red" />
                {userEmail ? "My Account" : "Login"}
              </Link>
              <a
                href={bulkEnquiryUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-brand-red text-xs font-bold uppercase text-white"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                WhatsApp
              </a>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
