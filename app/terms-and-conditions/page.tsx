import React from "react";
import type { Metadata } from "next";
import { PolicyLayout, type PolicySection } from "@/components/storefront/PolicyLayout";
import { getStoreSettings } from "@/services/catalog.service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Terms & Conditions | Global Creations",
  description:
    "Commercial, custom manufacturing, artwork IP, pricing, payment, and delivery terms for orders placed with Global Creations.",
};

export default async function TermsPage() {
  const { settings } = await getStoreSettings();
  const business = settings.business_name || "Global Creations";

  const sections: PolicySection[] = [
    {
      id: "acceptance",
      title: "1. Acceptance of Terms",
      paragraphs: [
        `By accessing this website, creating an account, requesting a quotation, or placing an online or offline order with ${business}, you agree to be bound by these Terms & Conditions along with our Privacy Policy, Shipping Policy, and Cancellation & Refund Policy.`,
      ],
    },
    {
      id: "accounts",
      title: "2. Customer Accounts & Eligibility",
      paragraphs: [
        "Customers must register with accurate contact, business, and delivery information to place orders, upload custom artwork, track shipments, and download invoices.",
        "You are responsible for maintaining the confidentiality of your account credentials and all activities performed under your account. We reserve the right to suspend accounts involved in fraudulent activity, abuse, or unauthorized access attempts.",
      ],
    },
    {
      id: "artwork-ip",
      title: "3. Custom Artwork & Intellectual Property",
      paragraphs: [
        "When submitting logos, brand marks, emblems, or custom artwork for printing, molding, die-cutting, or laser engraving, you represent and warrant that you own the intellectual property or hold valid authorization from the rights holder.",
        `${business} retains no ownership over your brand logos and grants no third-party rights over them, while you grant us a limited license solely to manufacture, proof, and fulfill your order. We reserve the right to decline artwork that infringes third-party trademarks or applicable law.`,
      ],
    },
    {
      id: "moq-production",
      title: "4. MOQ, Quotations & Production Approval",
      paragraphs: [
        "Customized and bulk promotional items may enforce Minimum Order Quantities (MOQ) and quotation approval before payment capture. Ready-made catalog items are subject to available stock.",
      ],
      bullets: [
        "Custom orders enter active manufacturing only after digital design confirmation and receipt of required advance or full payment.",
        "Minor variations in color tone, print alignment, or material finish inherent to acrylic printing, PVC molding, and metal laser engraving do not constitute defects.",
        "Bulk production lead times are estimates communicated upon quotation or order confirmation.",
      ],
    },
    {
      id: "pricing-taxes",
      title: "5. Pricing, Delivery Charges & Taxes",
      paragraphs: [
        "All online order totals, quantity tiers, delivery charges, free-shipping thresholds, and applicable taxes (GST) are recalculated and verified server-side against live database catalog pricing and active store settings before payment.",
        "In the rare event of a typographical or catalog pricing error, we reserve the right to cancel or revise the affected unshipped order and issue a full refund of any amount collected.",
      ],
    },
    {
      id: "payments",
      title: "6. Online & Offline Payments",
      paragraphs: [
        "Online payments are processed through Razorpay (UPI, cards, net banking, wallets). Orders become confirmed only upon cryptographic payment signature or verified webhook confirmation.",
        "For bulk/custom or offline orders settled via advance and balance stages, final dispatch requires clearance of any pending balance unless explicitly agreed otherwise in writing.",
      ],
    },
    {
      id: "shipping-delivery",
      title: "7. Dispatch, Shipping & Risk of Loss",
      paragraphs: [
        "Ready-made orders ship promptly after payment verification, while customized orders ship after production and quality checks. Delivery timelines depend on destination and third-party courier performance.",
        "Order status and tracking updates are accessible via the Track Order portal. Please inspect packages upon delivery and report transit damage immediately with unboxing photos.",
      ],
    },
    {
      id: "cancellations-refunds",
      title: "8. Cancellations, Returns & Refunds",
      paragraphs: [
        "Because customized products are manufactured specifically to your branding and specifications, orders cannot be cancelled, returned, or exchanged once printing, molding, or engraving has commenced, except in cases of verified manufacturing defect or transit damage.",
        "Please review our Cancellation & Refund Policy for complete eligibility, inspection, and refund timeline details.",
      ],
    },
    {
      id: "liability-law",
      title: "9. Limitation of Liability & Governing Law",
      paragraphs: [
        `To the maximum extent permitted by law, ${business}'s total liability arising out of any order shall not exceed the actual purchase price paid by the customer for that specific order. We are not liable for indirect, incidental, or consequential delays caused by couriers, raw material shortages, or force majeure events.`,
        `These Terms & Conditions are governed by the laws of India. Any disputes are subject to the competent courts having jurisdiction over ${settings.address || "our registered business location"}.`,
      ],
    },
  ];

  return (
    <PolicyLayout
      eyebrow="Commercial & Production Terms"
      title="Terms & Conditions"
      subtitle="Terms governing catalog purchases, custom keychain & lanyard production, artwork rights, payments, and delivery."
      lastUpdated="December 2026"
      activePath="/terms-and-conditions"
      intro={`Welcome to ${business}. Please read these Terms & Conditions carefully before registering an account, submitting custom artwork, or placing an order with us.`}
      sections={sections}
      settings={settings}
    />
  );
}
