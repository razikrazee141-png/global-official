import React from "react";
import { StorefrontShell } from "@/components/storefront/StorefrontShell";

export default function ShippingPolicyPage() {
  return (
    <StorefrontShell>
      <section className="bg-brand-black py-10 text-white">
        <div className="mx-auto max-w-4xl px-4 sm:px-6">
          <h1 className="text-3xl font-bold">Shipping Policy</h1>
        </div>
      </section>
      <section className="mx-auto max-w-4xl space-y-4 px-4 py-10 text-sm leading-relaxed text-neutral-700 sm:px-6">
        <p>Ready-made keychain orders ship promptly after payment verification. Customized orders ship after design approval, manufacturing, and quality check completion.</p>
        <h2 className="text-lg font-bold text-brand-black">1. Delivery Charges</h2>
        <p>Standard shipping charges and free-delivery thresholds are calculated transparently at checkout from active store settings.</p>
        <h2 className="text-lg font-bold text-brand-black">2. Dispatch &amp; Tracking</h2>
        <p>Once dispatched, courier tracking details and status updates are available via the Track Order portal and WhatsApp updates.</p>
      </section>
    </StorefrontShell>
  );
}
