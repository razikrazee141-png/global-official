"use client";

import React from "react";
import { MessageCircle } from "lucide-react";
import { normalizeWhatsAppDigits } from "@/lib/whatsapp/order-link";

export function WhatsAppFloat({ phone = "917204845333" }: { phone?: string }) {
  const digits = normalizeWhatsAppDigits(phone);
  const href = `https://wa.me/${digits}?text=${encodeURIComponent(
    "Hello Global Creations, I would like to inquire about customized keychains."
  )}`;

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat on WhatsApp"
      className="fixed bottom-5 right-5 z-50 inline-flex items-center gap-2 rounded-full border border-brand-gold bg-brand-black px-4 py-3 text-sm font-semibold text-white shadow-lg transition hover:scale-105 hover:bg-brand-dark-grey"
    >
      <MessageCircle className="h-5 w-5 text-emerald-400" />
      <span className="hidden sm:inline">WhatsApp Support</span>
    </a>
  );
}
