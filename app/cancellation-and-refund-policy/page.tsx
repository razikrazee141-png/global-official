import React from "react";
import { StorefrontShell } from "@/components/storefront/StorefrontShell";

export default function CancellationRefundPolicyPage() {
  return (
    <StorefrontShell>
      <section className="bg-brand-black py-10 text-white">
        <div className="mx-auto max-w-4xl px-4 sm:px-6">
          <h1 className="text-3xl font-bold">Cancellation &amp; Refund Policy</h1>
        </div>
      </section>
      <section className="mx-auto max-w-4xl space-y-4 px-4 py-10 text-sm leading-relaxed text-neutral-700 sm:px-6">
        <h2 className="text-lg font-bold text-brand-black">1. Cancellations</h2>
        <p>Ready-made orders may be cancelled prior to packing/shipment. Customized orders may be cancelled prior to production start.</p>
        <h2 className="text-lg font-bold text-brand-black">2. Customized Products</h2>
        <p>Once custom printing, laser engraving, or molding has begun, orders cannot be cancelled except in cases of verified manufacturing defects or shipping damage.</p>
        <h2 className="text-lg font-bold text-brand-black">3. Refunds</h2>
        <p>Approved refunds are processed to the original Razorpay payment method or recorded offline settlement channel, with confirmation logged in your order history.</p>
      </section>
    </StorefrontShell>
  );
}
