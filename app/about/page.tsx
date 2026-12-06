import React from "react";
import { StorefrontShell } from "@/components/storefront/StorefrontShell";
import { Card } from "@/components/ui/card";

export default function AboutPage() {
  return (
    <StorefrontShell>
      <section className="bg-brand-black py-12 text-white">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-bold uppercase tracking-widest text-brand-gold">About Global Creations</p>
          <h1 className="mt-2 text-3xl font-bold sm:text-4xl">Customized Keychains &amp; Promotional Products</h1>
        </div>
      </section>

      <section className="py-12">
        <div className="mx-auto grid max-w-5xl gap-8 px-4 sm:px-6 md:grid-cols-2 lg:px-8">
          <div className="space-y-4 text-sm leading-relaxed text-neutral-700">
            <h2 className="text-2xl font-bold text-brand-black">Crafted for Brands, Shops &amp; Organizations</h2>
            <p>
              Global Creations manufactures customized acrylic keychains, satin &amp; woven lanyard keychains, laser-engraved metal keychains, 3D soft PVC emblems, and ready-made promotional products.
            </p>
            <p>
              Every custom order is processed through structured design approval, precision UV printing or laser fabrication, quality inspection with ready-product photo/video proof, and trackable dispatch.
            </p>
          </div>
          <Card className="overflow-hidden">
            <img
              src="/images/printing-workshop.jpg"
              alt="Global Creations Production Studio"
              className="h-full w-full object-cover"
            />
          </Card>
        </div>
      </section>
    </StorefrontShell>
  );
}
