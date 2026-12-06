"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, Search, ShoppingBag, User, X } from "lucide-react";
import { useCart } from "@/hooks/use-cart";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/products", label: "Products" },
  { href: "/categories", label: "Categories" },
  { href: "/track-order", label: "Track Order" },
  { href: "/about", label: "About Us" },
  { href: "/contact", label: "Contact" },
];

export function Navbar() {
  const pathname = usePathname();
  const { items, hydrated } = useCart();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);

  useEffect(() => {
    const supabase = createBrowserSupabaseClient();
    if (!supabase) return;
    supabase.auth.getUser().then(({ data }) => {
      setUserEmail(data.user?.email ?? null);
    });
  }, [pathname]);

  const itemCount = hydrated ? items.length : 0;

  return (
    <header className="sticky top-0 z-40 border-b border-neutral-800 bg-brand-black text-brand-white">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Brand Logo */}
        <Link href="/" className="flex items-center gap-3">
          <img
            src="/images/logo.png"
            alt="Global Creations Logo"
            className="h-10 w-10 rounded-full bg-white object-contain ring-1 ring-brand-gold/60"
          />
          <div className="leading-tight">
            <span className="block text-sm font-bold tracking-widest text-brand-white">
              GLOBAL CREATIONS
            </span>
            <span className="block text-[10px] tracking-wider text-brand-gold">
              CUSTOM KEYCHAINS &amp; MERCH
            </span>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden items-center gap-6 md:flex">
          {NAV_LINKS.map((link) => {
            const active =
              link.href === "/" ? pathname === "/" : pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  "text-sm font-medium transition-colors",
                  active
                    ? "text-brand-gold"
                    : "text-neutral-300 hover:text-brand-white"
                )}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        {/* Actions */}
        <div className="flex items-center gap-2 sm:gap-3">
          <Link
            href="/products"
            aria-label="Search Products"
            className="hidden rounded-md p-2 text-neutral-300 hover:bg-brand-dark-grey hover:text-white sm:inline-flex"
          >
            <Search className="h-4 w-4" />
          </Link>

          <Link
            href="/cart"
            className="relative inline-flex items-center gap-1.5 rounded-md border border-neutral-700 px-3 py-1.5 text-sm font-medium text-white hover:border-brand-gold"
          >
            <ShoppingBag className="h-4 w-4 text-brand-gold" />
            <span className="hidden sm:inline">Cart</span>
            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-gold px-1.5 text-xs font-bold text-brand-black">
              {itemCount}
            </span>
          </Link>

          {userEmail ? (
            <Button asChild size="sm" variant="outlineGold">
              <Link href="/account">
                <User className="h-4 w-4" />
                <span className="hidden sm:inline">My Account</span>
              </Link>
            </Button>
          ) : (
            <Button asChild size="sm" variant="default">
              <Link href="/login">Login</Link>
            </Button>
          )}

          <button
            type="button"
            className="inline-flex rounded-md p-2 text-neutral-300 hover:bg-brand-dark-grey md:hidden"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu */}
      {mobileOpen && (
        <div className="border-t border-neutral-800 bg-brand-black px-4 py-4 md:hidden">
          <nav className="flex flex-col gap-3">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "rounded-md px-3 py-2 text-sm font-medium",
                  pathname === link.href
                    ? "bg-brand-dark-grey text-brand-gold"
                    : "text-neutral-300 hover:bg-brand-dark-grey"
                )}
              >
                {link.label}
              </Link>
            ))}
            <Link
              href="/orders"
              onClick={() => setMobileOpen(false)}
              className="rounded-md px-3 py-2 text-sm font-medium text-neutral-300 hover:bg-brand-dark-grey"
            >
              My Orders
            </Link>
          </nav>
        </div>
      )}
    </header>
  );
}
