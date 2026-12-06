import React from "react";
import { StorefrontShell } from "@/components/storefront/StorefrontShell";

export default function TermsPage() {
  return (
    <StorefrontShell>
      <section className="bg-brand-black py-10 text-white">
        <div className="mx-auto max-w-4xl px-4 sm:px-6">
          <h1 className="text-3xl font-bold">Terms &amp; Conditions</h1>
        </div>
      </section>
      <section className="mx-auto max-w-4xl space-y-4 px-4 py-10 text-sm leading-relaxed text-neutral-700 sm:px-6">
        <p>By placing an online or offline order with Global Creations, you agree to the following commercial and production terms.</p>
        <h2 className="text-lg font-bold text-brand-black">1. Custom Artwork &amp; Intellectual Property</h2>
        <p>Customers confirm they hold rights or authorization to reproduce submitted logos, trademarks, and designs.</p>
        <h2 className="text-lg font-bold text-brand-black">2. Design Approval &amp; Production</h2>
        <p>Customized orders move to production only after design confirmation and applicable payment/quotation approval.</p>
        <h2 className="text-lg font-bold text-brand-black">3. Pricing &amp; Taxes</h2>
        <p>All online order totals are verified server-side against active catalog pricing, delivery rules, and configured taxes.</p>
      </section>
    </StorefrontShell>
  );
}
