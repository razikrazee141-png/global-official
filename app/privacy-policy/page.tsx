import React from "react";
import { StorefrontShell } from "@/components/storefront/StorefrontShell";

export default function PrivacyPolicyPage() {
  return (
    <StorefrontShell>
      <section className="bg-brand-black py-10 text-white">
        <div className="mx-auto max-w-4xl px-4 sm:px-6">
          <h1 className="text-3xl font-bold">Privacy Policy</h1>
        </div>
      </section>
      <section className="mx-auto max-w-4xl space-y-4 px-4 py-10 text-sm leading-relaxed text-neutral-700 sm:px-6">
        <p>Global Creations collects only the personal, business, delivery, and artwork information required to process, manufacture, and deliver your orders.</p>
        <h2 className="text-lg font-bold text-brand-black">1. Customer Artwork &amp; Private Storage</h2>
        <p>Uploaded logos and reference files are stored in private access-controlled storage buckets and shared via short-lived signed URLs solely with authorized production personnel.</p>
        <h2 className="text-lg font-bold text-brand-black">2. Payment Security</h2>
        <p>Online payments are processed through Razorpay. Global Creations never stores card numbers, CVV, or banking passwords on its servers.</p>
        <h2 className="text-lg font-bold text-brand-black">3. WhatsApp Notifications</h2>
        <p>Order and production notifications are sent only to your registered phone number based on your opt-in preferences.</p>
      </section>
    </StorefrontShell>
  );
}
