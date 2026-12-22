"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { DEFAULT_STORE_SETTINGS } from "@/lib/catalog/fallback-catalog";
import { normalizeWhatsAppDigits } from "@/lib/whatsapp/order-link";
import type { StoreSettings } from "@/types/database";

export function Footer({ settings }: { settings?: StoreSettings } = {}) {
  const s = settings || DEFAULT_STORE_SETTINGS;
  const [quickPhoneOrNote, setQuickPhoneOrNote] = useState("");

  const waDigits = normalizeWhatsAppDigits(s.whatsapp_number);
  const displayAddress =
    s.address && !s.address.toLowerCase().includes("configure")
      ? s.address
      : "Shivamogga, Karnataka, India";

  const handleQuickEnquiry = (e: React.FormEvent) => {
    e.preventDefault();
    const note = quickPhoneOrNote.trim();
    const text = note
      ? `Hello Global Creations, quick enquiry from website: ${note}`
      : "Hello Global Creations, please send me updates and bulk pricing details.";
    const url = `https://wa.me/${waDigits}?text=${encodeURIComponent(text)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  return (
    <footer className="border-t-4 border-brand-red bg-[#0D0D0D] text-neutral-300">
      {/* Stay Updated / Quick WhatsApp Enquiry Bar */}
      <div className="bg-gradient-to-r from-[#7F1D1D] via-[#B91C1C] to-[#991B1B]">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-4 py-6 sm:px-6 lg:flex-row lg:items-center lg:px-8">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#0D0D0D] text-white shadow-sm">
              <MessageCircle className="h-5 w-5 text-brand-red-bright" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold uppercase tracking-wide text-white">
                NEED A CUSTOM QUOTE OR BULK ORDER UPDATES?
              </h3>
              <p className="text-xs text-red-100">
                Send your requirement or phone number directly to our WhatsApp desk.
              </p>
            </div>
          </div>

          <form onSubmit={handleQuickEnquiry} className="flex w-full max-w-md gap-0 shadow-md">
            <input
              type="text"
              value={quickPhoneOrNote}
              onChange={(e) => setQuickPhoneOrNote(e.target.value)}
              placeholder="Enter product name, qty or your mobile..."
              className="h-10 flex-1 rounded-l-md bg-white px-3.5 text-xs text-black placeholder:text-neutral-500 focus:outline-none"
            />
            <button
              type="submit"
              className="h-10 shrink-0 rounded-r-md bg-[#0D0D0D] px-5 text-xs font-bold uppercase tracking-wider text-white transition hover:bg-black"
            >
              WHATSAPP US
            </button>
          </form>
        </div>
      </div>

      {/* Main Footer Columns */}
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:grid-cols-2 sm:px-6 lg:grid-cols-5 lg:px-8">
        <div>
          <div className="inline-block rounded-lg bg-white px-3 py-2 shadow-sm">
            <img
              src="/images/logo.png?v=2"
              alt="Global Creations Logo"
              className="h-11 w-auto object-contain"
            />
          </div>
          <p className="mt-4 text-xs leading-relaxed text-neutral-400">
            Your one-stop studio for customized keychains, corporate lanyards, magnetic badges, mobile stands, and branded merchandise.
          </p>
        </div>

        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-brand-red-bright">
            Quick Links
          </h3>
          <ul className="mt-4 space-y-2 text-xs">
            <li><Link href="/" className="hover:text-white">Home</Link></li>
            <li><Link href="/products" className="hover:text-white">All Products</Link></li>
            <li><Link href="/categories" className="hover:text-white">Categories</Link></li>
            <li><Link href="/track-order" className="hover:text-white">Track Order</Link></li>
            <li><Link href="/about" className="hover:text-white">About Us</Link></li>
            <li><Link href="/contact" className="hover:text-white">Contact Us</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-brand-red-bright">
            Categories
          </h3>
          <ul className="mt-4 space-y-2 text-xs">
            <li><Link href="/products?category=acrylic-keychains" className="hover:text-white">Acrylic Keychains</Link></li>
            <li><Link href="/products?category=lanyard-keychains" className="hover:text-white">Lanyard Keychains</Link></li>
            <li><Link href="/products?category=magnetic-badge" className="hover:text-white">Magnetic Badge</Link></li>
            <li><Link href="/products?category=mobile-stand" className="hover:text-white">Mobile Stand</Link></li>
            <li><Link href="/products?category=customised-t-shirts" className="hover:text-white">Customised T-Shirts</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-brand-red-bright">
            Customer Service
          </h3>
          <ul className="mt-4 space-y-2 text-xs">
            <li><Link href="/account" className="hover:text-white">My Account</Link></li>
            <li><Link href="/orders" className="hover:text-white">My Orders</Link></li>
            <li><Link href="/shipping-policy" className="hover:text-white">Shipping Policy</Link></li>
            <li><Link href="/cancellation-and-refund-policy" className="hover:text-white">Cancellation &amp; Refund</Link></li>
            <li><Link href="/terms-and-conditions" className="hover:text-white">Terms &amp; Conditions</Link></li>
            <li><Link href="/privacy-policy" className="hover:text-white">Privacy Policy</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-brand-red-bright">
            Contact Us
          </h3>
          <ul className="mt-4 space-y-2.5 text-xs text-neutral-400">
            <li className="flex items-start gap-2">
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-red-bright" />
              <span>{displayAddress}</span>
            </li>
            <li className="flex items-center gap-2">
              <Phone className="h-3.5 w-3.5 shrink-0 text-brand-red-bright" />
              <span>{s.whatsapp_number}</span>
            </li>
            <li className="flex items-center gap-2">
              <Mail className="h-3.5 w-3.5 shrink-0 text-brand-red-bright" />
              <span className="truncate">{s.business_email}</span>
            </li>
            <li>
              <Link href="/admin" className="inline-block pt-1 text-neutral-400 underline hover:text-white">
                Admin Portal
              </Link>
            </li>
          </ul>
        </div>
      </div>

      {/* Bottom Bar */}
      <div className="border-t border-neutral-800 bg-black/40">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4 text-xs text-neutral-500 sm:px-6 lg:px-8">
          <p>© {new Date().getFullYear()} Global Creations. All rights reserved.</p>
          <div className="flex items-center gap-2">
            <span>We Accept:</span>
            {["UPI", "Cards", "Bank Transfer", "WhatsApp Pay"].map((m) => (
              <span
                key={m}
                className="rounded border border-neutral-700 bg-neutral-900 px-2 py-0.5 text-[10px] font-semibold text-neutral-200"
              >
                {m}
              </span>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
