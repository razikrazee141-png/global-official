import React from "react";
import Link from "next/link";
import { Mail, MapPin, Phone, ShieldCheck } from "lucide-react";
import { StorefrontShell } from "@/components/storefront/StorefrontShell";
import { Card } from "@/components/ui/card";
import type { StoreSettings } from "@/types/database";

export interface PolicySection {
  id: string;
  title: string;
  paragraphs: string[];
  bullets?: string[];
}

interface PolicyLayoutProps {
  eyebrow: string;
  title: string;
  subtitle: string;
  lastUpdated: string;
  activePath: "/privacy-policy" | "/terms-and-conditions" | "/shipping-policy" | "/cancellation-and-refund-policy";
  intro: string;
  sections: PolicySection[];
  settings: StoreSettings;
}

const POLICY_LINKS: { href: PolicyLayoutProps["activePath"]; label: string }[] = [
  { href: "/privacy-policy", label: "Privacy Policy" },
  { href: "/terms-and-conditions", label: "Terms & Conditions" },
  { href: "/shipping-policy", label: "Shipping Policy" },
  { href: "/cancellation-and-refund-policy", label: "Cancellation & Refund Policy" },
];

export function PolicyLayout({
  eyebrow,
  title,
  subtitle,
  lastUpdated,
  activePath,
  intro,
  sections,
  settings,
}: PolicyLayoutProps) {
  return (
    <StorefrontShell>
      <section className="bg-brand-black py-12 text-white">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs font-bold uppercase tracking-widest text-brand-gold">{eyebrow}</p>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-gold/40 bg-white/5 px-3 py-1 text-xs text-neutral-200">
              <ShieldCheck className="h-3.5 w-3.5 text-brand-gold" />
              Last Updated: {lastUpdated}
            </span>
          </div>
          <h1 className="mt-2 text-3xl font-bold sm:text-4xl">{title}</h1>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-neutral-300">{subtitle}</p>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-12">
          <aside className="space-y-5 lg:col-span-4">
            <Card className="p-5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-neutral-500">On This Page</h2>
              <nav aria-label="Section index" className="mt-3 space-y-1.5 text-sm">
                {sections.map((section) => (
                  <a
                    key={section.id}
                    href={`#${section.id}`}
                    className="block rounded-md px-2.5 py-1.5 text-neutral-700 transition-colors hover:bg-brand-light-grey hover:text-brand-black"
                  >
                    {section.title}
                  </a>
                ))}
              </nav>
            </Card>

            <Card className="p-5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-neutral-500">All Store Policies</h2>
              <ul className="mt-3 space-y-1.5 text-sm">
                {POLICY_LINKS.map((item) => {
                  const active = item.href === activePath;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        className={`block rounded-md px-2.5 py-1.5 transition-colors ${
                          active
                            ? "bg-brand-black font-semibold text-brand-gold"
                            : "text-neutral-700 hover:bg-brand-light-grey hover:text-brand-black"
                        }`}
                      >
                        {item.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </Card>

            <Card className="bg-brand-light-grey p-5 text-sm">
              <h2 className="text-sm font-bold text-brand-black">Questions &amp; Grievance Desk</h2>
              <p className="mt-1 text-xs text-neutral-600">{settings.business_name}</p>
              <div className="mt-3 space-y-2 text-xs text-neutral-700">
                <p className="flex items-start gap-2">
                  <Mail className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-gold-hover" />
                  <span>{settings.business_email}</span>
                </p>
                <p className="flex items-start gap-2">
                  <Phone className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-gold-hover" />
                  <span>{settings.contact_phone}</span>
                </p>
                <p className="flex items-start gap-2">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-gold-hover" />
                  <span>{settings.address}</span>
                </p>
              </div>
            </Card>
          </aside>

          <article className="space-y-6 lg:col-span-8">
            <Card className="p-6 sm:p-8">
              <p className="text-sm leading-relaxed text-neutral-700">{intro}</p>

              <div className="mt-8 space-y-8 divide-y divide-neutral-100">
                {sections.map((section) => (
                  <section key={section.id} id={section.id} className="pt-6 first:pt-0 scroll-mt-24">
                    <h2 className="text-lg font-bold text-brand-black">{section.title}</h2>
                    <div className="mt-2.5 space-y-3 text-sm leading-relaxed text-neutral-700">
                      {section.paragraphs.map((p, idx) => (
                        <p key={idx}>{p}</p>
                      ))}
                      {section.bullets && section.bullets.length > 0 && (
                        <ul className="list-disc space-y-1.5 pl-5 text-neutral-700">
                          {section.bullets.map((b, idx) => (
                            <li key={idx}>{b}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </section>
                ))}
              </div>
            </Card>
          </article>
        </div>
      </section>
    </StorefrontShell>
  );
}
