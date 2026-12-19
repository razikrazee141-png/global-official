import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { StorefrontShell } from "@/components/storefront/StorefrontShell";
import { getPublicCategories } from "@/services/catalog.service";
import { Card } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function CategoriesPage() {
  const { categories } = await getPublicCategories();

  return (
    <StorefrontShell>
      <section className="bg-brand-black py-12 text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-bold uppercase tracking-widest text-brand-gold">
            Catalog Collections
          </p>
          <h1 className="mt-2 text-3xl font-bold sm:text-4xl">Product Categories</h1>
          <p className="mt-2 max-w-2xl text-sm text-neutral-300">
            Explore ready-made and customizable keychain, lanyard, and promotional product categories.
          </p>
        </div>
      </section>

      <section className="py-12">
        <div className="mx-auto grid max-w-7xl gap-6 px-4 sm:grid-cols-2 sm:px-6 lg:grid-cols-3 lg:px-8">
          {categories.map((cat) => (
            <Link key={cat.id} href={`/products?category=${cat.slug}`} className="group">
              <Card className="flex h-full flex-col overflow-hidden transition hover:border-brand-gold hover:shadow-md">
                <div className="aspect-[4/3] w-full overflow-hidden border-b border-neutral-100 bg-white p-3">
                  <img
                    src={cat.image_url || `/images/categories/${cat.slug}.jpg`}
                    alt={cat.name}
                    className="h-full w-full object-contain object-center transition duration-300 group-hover:scale-105"
                  />
                </div>
                <div className="flex flex-1 flex-col justify-between p-6">
                  <div>
                    <h2 className="text-lg font-bold text-brand-black group-hover:text-brand-gold-hover">
                      {cat.name}
                    </h2>
                    <p className="mt-2 text-sm text-neutral-600">{cat.description}</p>
                  </div>
                  <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-black">
                    Browse Products <ArrowRight className="h-4 w-4 text-brand-gold-hover" />
                  </span>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      </section>
    </StorefrontShell>
  );
}
