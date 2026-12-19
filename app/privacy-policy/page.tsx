import React from "react";
import type { Metadata } from "next";
import { PolicyLayout, type PolicySection } from "@/components/storefront/PolicyLayout";
import { getStoreSettings } from "@/services/catalog.service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Privacy Policy | Global Creations",
  description:
    "How Global Creations collects, protects, stores, and uses customer account, artwork, payment, and notification data.",
};

export default async function PrivacyPolicyPage() {
  const { settings } = await getStoreSettings();
  const business = settings.business_name || "Global Creations";

  const sections: PolicySection[] = [
    {
      id: "information-collected",
      title: "1. Information We Collect",
      paragraphs: [
        `${business} collects only the information necessary to operate your customer account, manufacture customized merchandise, process payments, generate tax invoices, and deliver your orders.`,
      ],
      bullets: [
        "Account & Contact Details: Full name, business or organization name, email address, mobile/WhatsApp number, and account role.",
        "Delivery & Billing Information: Recipient name, street address, city, district, state, PIN code, country, and GST/invoice particulars.",
        "Order & Artwork Data: Product selections, custom text/instructions, logo files, reference images, and production proof approvals.",
        "Authentication & Security Telemetry: Sign-in timestamps, login counts, and IP addresses used for account protection, rate limiting, and audit trails.",
      ],
    },
    {
      id: "how-we-use",
      title: "2. How We Use Your Information",
      paragraphs: ["Your personal and business information is used solely for legitimate order and service operations:"],
      bullets: [
        "Creating and maintaining your registered account, saved delivery addresses, and order history.",
        "Reviewing custom design files, preparing digital proofs, and manufacturing customized or ready-made orders.",
        "Calculating verified pricing, delivery fees, and GST taxes, and generating downloadable PDF tax invoices.",
        "Preventing unauthorized access, spam, payment fraud, and API abuse.",
      ],
    },
    {
      id: "artwork-storage",
      title: "3. Customer Artwork & Private Storage",
      paragraphs: [
        "Design files, logos, and production media uploaded during ordering or quotation requests are stored in private, access-controlled storage buckets rather than public directories.",
        "Files are accessible only to authenticated account owners and authorized production or support personnel through time-limited signed URLs. We never publish, resell, or reuse your proprietary logos without your explicit written permission.",
      ],
    },
    {
      id: "payment-security",
      title: "4. Payment Security & Razorpay Processing",
      paragraphs: [
        "Online transactions are processed securely through Razorpay. Global Creations never collects, processes, or stores your credit/debit card numbers, CVV codes, UPI PINs, or net-banking passwords on its servers.",
        "We store only non-sensitive payment metadata—such as transaction status, payment reference IDs, stage (advance/balance/full), and verified webhook signatures—to reconcile orders and issue refunds when approved.",
      ],
    },
    {
      id: "whatsapp-notifications",
      title: "5. WhatsApp & Email Order Notifications",
      paragraphs: [
        "With your opt-in preference, we send transactional notifications regarding order confirmation, artwork proof readiness, production milestones, dispatch tracking, and invoices to your registered phone number or email address.",
        "You may enable or disable WhatsApp notifications at any time from your My Account settings page or by contacting our support desk.",
      ],
    },
    {
      id: "cookies-sessions",
      title: "6. Cookies & Local Storage",
      paragraphs: [
        "We use strictly necessary authentication cookies to keep you signed in securely across storefront, checkout, and account pages, alongside local browser storage to preserve shopping cart items before login.",
        "We do not use third-party advertising trackers or sell behavioral browsing profiles.",
      ],
    },
    {
      id: "data-sharing",
      title: "7. Data Sharing & Service Providers",
      paragraphs: [
        "Global Creations does not sell, rent, or trade customer data. Access is shared strictly on a need-to-know basis with essential infrastructure and fulfillment partners:",
      ],
      bullets: [
        "Database, authentication, and private file storage infrastructure providers.",
        "Payment gateway partners (Razorpay) for payment authorization, verification, and refunds.",
        "Courier and logistics partners (delivery name, address, and contact number) solely to ship orders.",
        "Authorized regulatory or legal authorities when required by applicable Indian law.",
      ],
    },
    {
      id: "retention-rights",
      title: "8. Data Retention & Your Rights",
      paragraphs: [
        "We retain account profiles, order histories, and billing invoices for as long as your account remains active or as required under Indian tax, GST, and commercial accounting laws.",
        "You may update your profile and addresses directly in My Account, or contact our privacy desk to request access, correction, or deletion of personal data not subject to mandatory statutory retention.",
      ],
    },
    {
      id: "contact-updates",
      title: "9. Policy Updates & Privacy Contact",
      paragraphs: [
        "We may update this Privacy Policy periodically to reflect operational, legal, or security enhancements. Updates take effect immediately when published on this page.",
        `For privacy questions or data requests, email ${settings.business_email} or call ${settings.contact_phone} (${settings.address}).`,
      ],
    },
  ];

  return (
    <PolicyLayout
      eyebrow="Legal & Data Protection"
      title="Privacy Policy"
      subtitle="How Global Creations safeguards your personal details, custom artwork, payment transactions, and order communications."
      lastUpdated="December 2026"
      activePath="/privacy-policy"
      intro={`This Privacy Policy explains how ${business} collects, uses, stores, and protects information when you browse our storefront, register an account, upload custom designs, or place online and offline orders.`}
      sections={sections}
      settings={settings}
    />
  );
}
