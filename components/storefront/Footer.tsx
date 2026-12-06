import React from "react";
import Link from "next/link";

export function Footer() {
  return (
    <footer className="border-t border-neutral-800 bg-brand-black text-neutral-300">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-4 lg:px-8">
        <div>
          <div className="flex items-center gap-3">
            <img
              src="/images/logo.png"
              alt="Global Creations Logo"
              className="h-11 w-11 rounded-full bg-white object-contain ring-1 ring-brand-gold/60"
            />
            <div>
              <p className="text-sm font-bold tracking-widest text-white">GLOBAL CREATIONS</p>
              <p className="text-xs text-brand-gold">Customized Keychains &amp; Promotional Products</p>
            </div>
          </div>
          <p className="mt-4 text-sm leading-relaxed text-neutral-400">
            Custom die-cut acrylic keychains, corporate lanyards, laser-engraved metal keychains, and promotional merchandise crafted for shops, businesses, and organizations.
          </p>
        </div>

        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-brand-gold">Storefront</h3>
          <ul className="mt-4 space-y-2.5 text-sm">
            <li><Link href="/products" className="hover:text-white">All Products</Link></li>
            <li><Link href="/categories" className="hover:text-white">Categories</Link></li>
            <li><Link href="/track-order" className="hover:text-white">Track Order</Link></li>
            <li><Link href="/about" className="hover:text-white">About Us</Link></li>
            <li><Link href="/contact" className="hover:text-white">Contact Us</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-brand-gold">Customer Portal</h3>
          <ul className="mt-4 space-y-2.5 text-sm">
            <li><Link href="/cart" className="hover:text-white">Shopping Cart</Link></li>
            <li><Link href="/account" className="hover:text-white">My Account</Link></li>
            <li><Link href="/orders" className="hover:text-white">My Orders</Link></li>
            <li><Link href="/login" className="hover:text-white">Customer Login</Link></li>
            <li><Link href="/admin" className="hover:text-white">Admin Portal</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-brand-gold">Policies</h3>
          <ul className="mt-4 space-y-2.5 text-sm">
            <li><Link href="/privacy-policy" className="hover:text-white">Privacy Policy</Link></li>
            <li><Link href="/terms-and-conditions" className="hover:text-white">Terms &amp; Conditions</Link></li>
            <li><Link href="/shipping-policy" className="hover:text-white">Shipping Policy</Link></li>
            <li><Link href="/cancellation-and-refund-policy" className="hover:text-white">Cancellation &amp; Refund Policy</Link></li>
          </ul>
        </div>
      </div>

      <div className="border-t border-neutral-800 py-5 text-center text-xs text-neutral-500">
        © {new Date().getFullYear()} GLOBAL CREATIONS. All rights reserved.
      </div>
    </footer>
  );
}
