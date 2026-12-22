"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  ClipboardCheck,
  CreditCard,
  FolderPlus,
  LayoutDashboard,
  LogOut,
  MessageCircle,
  Package,
  Settings,
  ShoppingBag,
  UserCheck,
  Users,
} from "lucide-react";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { RealtimeSync } from "@/components/realtime/RealtimeSync";
import { cn } from "@/lib/utils";
import type { AdminSessionContext } from "@/lib/auth/permissions";

const NAV_ITEMS = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/orders", label: "Orders", icon: ShoppingBag },
  { href: "/admin/order-status", label: "Order Status View", icon: ClipboardCheck },
  { href: "/admin/orders/offline/new", label: "Offline Order", icon: FolderPlus },
  { href: "/admin/products", label: "Products", icon: Package },
  { href: "/admin/payments", label: "Payments", icon: CreditCard },
  { href: "/admin/whatsapp", label: "WhatsApp", icon: MessageCircle },
  { href: "/admin/reports", label: "Reports", icon: BarChart3 },
  { href: "/admin/users", label: "Logged-In Users", icon: UserCheck },
  { href: "/admin/roles", label: "Admins & Roles", icon: Users },
  { href: "/admin/settings", label: "Settings", icon: Settings },
];

const STATUS_STAFF_NAV_ITEMS = [
  { href: "/admin/order-status", label: "Order Status", icon: ClipboardCheck },
];

export function AdminShell({
  children,
  adminContext,
  integrationStatus,
}: {
  children: React.ReactNode;
  adminContext: AdminSessionContext | null;
  integrationStatus: {
    supabase: boolean;
    supabaseAdmin: boolean;
    razorpay: boolean;
    whatsapp: boolean;
  };
}) {
  const pathname = usePathname();
  const router = useRouter();
  const isStatusStaff = adminContext?.roleSlug === "order_status_staff";
  const navItems = isStatusStaff ? STATUS_STAFF_NAV_ITEMS : NAV_ITEMS;

  useEffect(() => {
    if (isStatusStaff && pathname !== "/admin/order-status") {
      router.replace("/admin/order-status");
    }
  }, [isStatusStaff, pathname, router]);

  const handleSignOut = async () => {
    const supabase = createBrowserSupabaseClient();
    if (supabase) await supabase.auth.signOut();
    router.push("/admin/login");
    router.refresh();
  };

  return (
    <div className="flex min-h-screen bg-brand-light-grey text-brand-black">
      {integrationStatus.supabaseAdmin && (
        <RealtimeSync
          tables={
            isStatusStaff
              ? ["orders"]
              : [
                  "users",
                  "orders",
                  "order_items",
                  "payments",
                  "refunds",
                  "products",
                  "product_images",
                  "whatsapp_logs",
                  "store_settings",
                ]
          }
          pollIntervalMs={20000}
        />
      )}
      {/* Sidebar */}
      <aside className="hidden w-64 flex-col bg-brand-black text-white lg:flex">
        <div className="border-b border-neutral-800 px-6 py-5">
          <Link href={isStatusStaff ? "/admin/order-status" : "/admin"} className="flex items-center gap-3">
            <img
              src="/images/logo.png"
              alt="Global Creations Logo"
              className="h-10 w-auto rounded-lg bg-white px-2 py-1 object-contain ring-1 ring-brand-gold/60"
            />
            <div>
              <p className="text-xs font-bold tracking-wider">GC ADMIN</p>
              <p className="text-[11px] text-brand-gold">
                {adminContext ? adminContext.roleName : "Setup Preview"}
              </p>
            </div>
          </Link>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-4">
          {navItems.map((item) => {
            const active =
              item.href === "/admin"
                ? pathname === "/admin"
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition",
                  active
                    ? "bg-brand-red font-semibold text-white"
                    : "text-neutral-300 hover:bg-brand-dark-grey hover:text-white"
                )}
              >
                <item.icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Honest Integration Readiness Box */}
        <div className="border-t border-neutral-800 p-4 text-xs">
          {!isStatusStaff && (
            <>
              <div className="flex items-center justify-between">
                <p className="font-bold uppercase tracking-wider text-brand-gold">Integrations</p>
                {integrationStatus.supabaseAdmin && (
                  <span className="inline-flex items-center gap-1 text-[10px] text-emerald-400">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> Live Sync
                  </span>
                )}
              </div>
              <ul className="mt-2 space-y-1 text-neutral-300">
                <li>Supabase DB: {integrationStatus.supabaseAdmin ? "Connected" : "Awaiting Keys"}</li>
                <li>Razorpay: {integrationStatus.razorpay ? "Connected" : "Awaiting Keys"}</li>
                <li>WhatsApp API: {integrationStatus.whatsapp ? "Connected" : "Awaiting Keys"}</li>
              </ul>
            </>
          )}
          <div className={cn("flex items-center justify-between", !isStatusStaff && "mt-4 border-t border-neutral-800 pt-3")}>
            {!isStatusStaff ? (
              <Link href="/" className="text-neutral-400 hover:text-white">
                Storefront
              </Link>
            ) : (
              <span className="text-neutral-400">Status Desk</span>
            )}
            {adminContext && (
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-1 text-neutral-400 hover:text-brand-gold"
              >
                <LogOut className="h-3.5 w-3.5" /> Exit
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex flex-1 flex-col">
        {/* Mobile Top Bar */}
        <header className="flex items-center justify-between border-b border-neutral-200 bg-white px-4 py-3 lg:hidden">
          <Link href={isStatusStaff ? "/admin/order-status" : "/admin"} className="font-bold text-brand-black">
            GC ADMIN
          </Link>
          <div className="flex items-center gap-3 text-xs font-semibold">
            {isStatusStaff ? (
              <>
                <Link href="/admin/order-status">Order Status</Link>
                <button type="button" onClick={handleSignOut} className="text-neutral-500">
                  Exit
                </button>
              </>
            ) : (
              <>
                <Link href="/admin/orders">Orders</Link>
                <Link href="/admin/products">Products</Link>
                <Link href="/admin/payments">Payments</Link>
                <Link href="/admin/reports">Reports</Link>
              </>
            )}
          </div>
        </header>

        <main className="flex-1 p-5 sm:p-8">{children}</main>
      </div>
    </div>
  );
}
