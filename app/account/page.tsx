"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogOut, MapPin, Plus, Trash2, User } from "lucide-react";
import { Navbar } from "@/components/storefront/Navbar";
import { Footer } from "@/components/storefront/Footer";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";

interface AddressRow {
  id: string;
  label: string;
  recipient_name: string;
  phone: string;
  address_line: string;
  city: string;
  district: string;
  state: string;
  pin_code: string;
  country: string;
  is_default: boolean;
}

export default function AccountPage() {
  const router = useRouter();
  const [userId, setUserId] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [phone, setPhone] = useState("");
  const [whatsappOptIn, setWhatsappOptIn] = useState(true);
  const [addresses, setAddresses] = useState<AddressRow[]>([]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // New address state
  const [newAddr, setNewAddr] = useState({
    label: "Office",
    recipient_name: "",
    phone: "",
    address_line: "",
    city: "",
    district: "",
    state: "",
    pin_code: "",
    country: "India",
  });

  useEffect(() => {
    const supabase = createBrowserSupabaseClient();
    if (!supabase) {
      setStatusMsg("Supabase is awaiting credentials in .env.local.");
      return;
    }

    supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) {
        router.replace("/login?next=/account");
        return;
      }
      setUserId(data.user.id);
      setEmail(data.user.email || "");

      const { data: profile } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", data.user.id)
        .maybeSingle();

      if (profile) {
        setFullName(profile.full_name || "");
        setBusinessName(profile.business_name || "");
        setPhone(profile.phone || "");
        setWhatsappOptIn(Boolean(profile.whatsapp_opt_in));
      }

      const { data: addrList } = await supabase
        .from("addresses")
        .select("*")
        .eq("user_id", data.user.id)
        .order("created_at", { ascending: false });
      if (addrList) setAddresses(addrList as AddressRow[]);
    });
  }, [router]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = createBrowserSupabaseClient();
    if (!supabase || !userId) return;

    const { error } = await supabase.from("profiles").upsert({
      id: userId,
      full_name: fullName,
      business_name: businessName || null,
      email,
      phone,
      whatsapp_opt_in: whatsappOptIn,
    });
    setStatusMsg(error ? error.message : "Profile updated.");
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = createBrowserSupabaseClient();
    if (!supabase || !userId) return;

    const { data, error } = await supabase
      .from("addresses")
      .insert({ ...newAddr, user_id: userId })
      .select("*")
      .single();

    if (error) {
      setStatusMsg(error.message);
      return;
    }
    setAddresses((prev) => [data as AddressRow, ...prev]);
    setNewAddr({
      label: "Office",
      recipient_name: "",
      phone: "",
      address_line: "",
      city: "",
      district: "",
      state: "",
      pin_code: "",
      country: "India",
    });
    setStatusMsg("Delivery address saved.");
  };

  const handleDeleteAddress = async (id: string) => {
    const supabase = createBrowserSupabaseClient();
    if (!supabase) return;
    await supabase.from("addresses").delete().eq("id", id);
    setAddresses((prev) => prev.filter((a) => a.id !== id));
  };

  const handleSignOut = async () => {
    const supabase = createBrowserSupabaseClient();
    if (supabase) await supabase.auth.signOut();
    router.push("/");
    router.refresh();
  };

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <Navbar />
      <main className="flex-1 bg-brand-light-grey py-10">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-3xl font-bold text-brand-black">My Account</h1>
              <p className="text-sm text-neutral-600">{email}</p>
            </div>
            <div className="flex gap-2">
              <Button asChild variant="outline">
                <Link href="/orders">View My Orders</Link>
              </Button>
              <Button type="button" variant="dark" onClick={handleSignOut}>
                <LogOut className="h-4 w-4" />
                Sign Out
              </Button>
            </div>
          </div>

          {statusMsg && (
            <p className="mt-4 rounded-md border border-brand-gold/40 bg-brand-gold-soft px-4 py-2 text-xs font-semibold text-brand-black">
              {statusMsg}
            </p>
          )}

          <div className="mt-6 grid gap-8 lg:grid-cols-12">
            {/* Profile Form */}
            <Card className="p-6 lg:col-span-5">
              <div className="flex items-center gap-2">
                <User className="h-5 w-5 text-brand-gold-hover" />
                <h2 className="text-lg font-bold">Profile Details</h2>
              </div>

              <form onSubmit={handleSaveProfile} className="mt-4 space-y-3.5">
                <div>
                  <Label htmlFor="fn">Full Name</Label>
                  <Input id="fn" required value={fullName} onChange={(e) => setFullName(e.target.value)} className="mt-1" />
                </div>
                <div>
                  <Label htmlFor="bn">Business Name</Label>
                  <Input id="bn" value={businessName} onChange={(e) => setBusinessName(e.target.value)} className="mt-1" />
                </div>
                <div>
                  <Label htmlFor="ph">Phone Number</Label>
                  <Input id="ph" value={phone} onChange={(e) => setPhone(e.target.value)} className="mt-1" />
                </div>
                <label className="flex items-center gap-2 pt-1 text-sm text-neutral-700">
                  <input
                    type="checkbox"
                    checked={whatsappOptIn}
                    onChange={(e) => setWhatsappOptIn(e.target.checked)}
                    className="h-4 w-4 accent-brand-gold"
                  />
                  Receive WhatsApp order &amp; production updates
                </label>
                <Button type="submit" className="w-full">
                  Save Profile
                </Button>
              </form>
            </Card>

            {/* Saved Addresses */}
            <div className="space-y-6 lg:col-span-7">
              <Card className="p-6">
                <div className="flex items-center gap-2">
                  <MapPin className="h-5 w-5 text-brand-gold-hover" />
                  <h2 className="text-lg font-bold">Saved Delivery Addresses</h2>
                </div>

                <div className="mt-4 space-y-3">
                  {addresses.length === 0 ? (
                    <p className="text-sm text-neutral-500">No saved delivery addresses yet.</p>
                  ) : (
                    addresses.map((a) => (
                      <div
                        key={a.id}
                        className="flex items-start justify-between rounded-lg border border-neutral-200 p-4 text-sm"
                      >
                        <div>
                          <p className="font-bold text-brand-black">
                            {a.label} — {a.recipient_name}
                          </p>
                          <p className="text-neutral-600">
                            {a.address_line}, {a.city}, {a.district}, {a.state} - {a.pin_code}, {a.country}
                          </p>
                          <p className="text-xs text-neutral-500">Phone: {a.phone}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteAddress(a.id)}
                          className="text-neutral-400 hover:text-red-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </Card>

              <Card className="p-6">
                <h3 className="flex items-center gap-2 text-base font-bold">
                  <Plus className="h-4 w-4 text-brand-gold-hover" /> Add New Address
                </h3>
                <form onSubmit={handleAddAddress} className="mt-4 grid gap-3 sm:grid-cols-2">
                  <Input
                    placeholder="Label (Home / Office / Shop)"
                    required
                    value={newAddr.label}
                    onChange={(e) => setNewAddr({ ...newAddr, label: e.target.value })}
                  />
                  <Input
                    placeholder="Recipient Name"
                    required
                    value={newAddr.recipient_name}
                    onChange={(e) => setNewAddr({ ...newAddr, recipient_name: e.target.value })}
                  />
                  <Input
                    placeholder="Phone"
                    required
                    value={newAddr.phone}
                    onChange={(e) => setNewAddr({ ...newAddr, phone: e.target.value })}
                  />
                  <Input
                    placeholder="PIN Code"
                    required
                    value={newAddr.pin_code}
                    onChange={(e) => setNewAddr({ ...newAddr, pin_code: e.target.value })}
                  />
                  <Input
                    placeholder="Address Line"
                    required
                    className="sm:col-span-2"
                    value={newAddr.address_line}
                    onChange={(e) => setNewAddr({ ...newAddr, address_line: e.target.value })}
                  />
                  <Input
                    placeholder="City"
                    required
                    value={newAddr.city}
                    onChange={(e) => setNewAddr({ ...newAddr, city: e.target.value })}
                  />
                  <Input
                    placeholder="District"
                    required
                    value={newAddr.district}
                    onChange={(e) => setNewAddr({ ...newAddr, district: e.target.value })}
                  />
                  <Input
                    placeholder="State"
                    required
                    value={newAddr.state}
                    onChange={(e) => setNewAddr({ ...newAddr, state: e.target.value })}
                  />
                  <Input
                    placeholder="Country"
                    required
                    value={newAddr.country}
                    onChange={(e) => setNewAddr({ ...newAddr, country: e.target.value })}
                  />
                  <Button type="submit" className="sm:col-span-2">
                    Save Address
                  </Button>
                </form>
              </Card>
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
