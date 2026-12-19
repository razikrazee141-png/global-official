import React from "react";
import { Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { StorefrontShell } from "@/components/storefront/StorefrontShell";
import { getStoreSettings } from "@/services/catalog.service";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { normalizeWhatsAppDigits } from "@/lib/whatsapp/order-link";

export const dynamic = "force-dynamic";

export default async function ContactPage() {
  const { settings } = await getStoreSettings();

  return (
    <StorefrontShell>
      <section className="bg-brand-black py-12 text-white">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-bold uppercase tracking-widest text-brand-gold">Get In Touch</p>
          <h1 className="mt-2 text-3xl font-bold sm:text-4xl">Contact Global Creations</h1>
          <p className="mt-2 text-sm text-neutral-300">
            Reach out for custom keychain shapes, corporate lanyard quotes, or existing order assistance.
          </p>
        </div>
      </section>

      <section className="py-12">
        <div className="mx-auto grid max-w-5xl gap-6 px-4 sm:px-6 md:grid-cols-3 lg:px-8">
          <Card className="p-6">
            <Phone className="h-6 w-6 text-brand-gold-hover" />
            <h2 className="mt-3 text-base font-bold">Phone &amp; Order Desk</h2>
            <p className="mt-1 text-sm text-neutral-600">{settings.contact_phone}</p>
          </Card>

          <Card className="p-6">
            <Mail className="h-6 w-6 text-brand-gold-hover" />
            <h2 className="mt-3 text-base font-bold">Business Email</h2>
            <p className="mt-1 text-sm text-neutral-600">{settings.business_email}</p>
          </Card>

          <Card className="p-6">
            <MapPin className="h-6 w-6 text-brand-gold-hover" />
            <h2 className="mt-3 text-base font-bold">Production Studio</h2>
            <p className="mt-1 text-sm text-neutral-600">{settings.address}</p>
          </Card>
        </div>

        <div className="mx-auto mt-8 max-w-5xl px-4 sm:px-6 lg:px-8">
          <Card className="flex flex-col items-start justify-between gap-4 bg-brand-black p-6 text-white sm:flex-row sm:items-center">
            <div>
              <h3 className="text-lg font-bold text-brand-gold">Prefer WhatsApp Support?</h3>
              <p className="mt-1 text-sm text-neutral-300">
                Share your logo or Order ID directly with our support desk on WhatsApp.
              </p>
            </div>
            <Button asChild>
              <a
                href={`https://wa.me/${normalizeWhatsAppDigits(settings.whatsapp_number)}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <MessageCircle className="h-4 w-4" />
                Chat on WhatsApp
              </a>
            </Button>
          </Card>
        </div>
      </section>
    </StorefrontShell>
  );
}
