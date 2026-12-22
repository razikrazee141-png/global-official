import React from "react";
import { Navbar } from "@/components/storefront/Navbar";
import { Footer } from "@/components/storefront/Footer";
import { WhatsAppFloat } from "@/components/storefront/WhatsAppFloat";
import { RealtimeSync } from "@/components/realtime/RealtimeSync";
import { getStoreSettings } from "@/services/catalog.service";

export async function StorefrontShell({ children }: { children: React.ReactNode }) {
  const { settings, isLiveDatabase } = await getStoreSettings();

  return (
    <div className="flex min-h-screen flex-col bg-white text-brand-black">
      {isLiveDatabase && (
        <RealtimeSync
          tables={[
            "products",
            "product_images",
            "categories",
            "store_settings",
            "orders",
            "order_status_history",
            "order_media",
          ]}
        />
      )}
      {!isLiveDatabase && (
        <div className="border-b border-brand-gold/40 bg-brand-black px-4 py-1.5 text-center text-xs text-neutral-300">
          <span className="font-semibold text-brand-gold">Starter Catalog Mode:</span>{" "}
          Supabase environment variables are not configured yet. Connect Supabase in{" "}
          <code className="text-brand-gold">.env.local</code> to enable live database persistence, auth, and uploads.
        </div>
      )}
      <Navbar whatsappNumber={settings.whatsapp_number} />
      <main className="flex-1">{children}</main>
      <Footer settings={settings} />
      <WhatsAppFloat phone={settings.whatsapp_number} />
    </div>
  );
}
