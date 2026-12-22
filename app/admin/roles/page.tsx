"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

interface AdminMembershipRow {
  id: string;
  is_active: boolean;
  profile?: { full_name: string; email: string } | null;
  role?: { id: string; slug: string; name: string } | null;
}

export default function AdminRolesPage() {
  const [memberships, setMemberships] = useState<AdminMembershipRow[]>([]);
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [roleSlug, setRoleSlug] = useState("order_manager");
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadRoles = async () => {
    const res = await fetch("/api/admin/roles");
    const data = (await res.json()) as { memberships?: AdminMembershipRow[]; error?: string };
    if (res.ok) setMemberships(data.memberships || []);
    else setFeedback(data.error || "Super Admin access required.");
  };

  useEffect(() => {
    loadRoles();
  }, []);

  const handleCreateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const res = await fetch("/api/admin/roles", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, fullName, password, roleSlug }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      setFeedback(data.error || "Failed to create admin user.");
      return;
    }
    setEmail("");
    setFullName("");
    setPassword("");
    setFeedback("Admin account created.");
    await loadRoles();
  };

  const toggleActive = async (m: AdminMembershipRow) => {
    await fetch("/api/admin/roles", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ membershipId: m.id, isActive: !m.is_active }),
    });
    await loadRoles();
  };

  return (
    <div className="min-h-screen bg-brand-light-grey px-4 py-8 sm:px-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <div>
          <Link href="/admin" className="text-xs font-semibold text-brand-gold-hover hover:underline">
            ← Back to Admin Dashboard
          </Link>
          <h1 className="mt-1 text-2xl font-bold text-brand-black">Multi-Admin Accounts &amp; Role Management</h1>
        </div>

        {feedback && <Card className="border-brand-gold bg-brand-gold-soft p-3 text-xs font-semibold">{feedback}</Card>}

        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="p-6 lg:col-span-5">
            <h2 className="flex items-center gap-2 text-base font-bold">
              <UserPlus className="h-4 w-4 text-brand-gold-hover" /> Create Staff Admin
            </h2>
            <form onSubmit={handleCreateAdmin} className="mt-4 space-y-3">
              <div>
                <Label>Full Name *</Label>
                <Input required value={fullName} onChange={(e) => setFullName(e.target.value)} className="mt-1" />
              </div>
              <div>
                <Label>Email *</Label>
                <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1" />
              </div>
              <div>
                <Label>Temporary Password (min 8 chars) *</Label>
                <Input type="password" minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} className="mt-1" />
              </div>
              <div>
                <Label>Assigned Role</Label>
                <select
                  value={roleSlug}
                  onChange={(e) => setRoleSlug(e.target.value)}
                  className="mt-1 h-10 w-full rounded-md border border-neutral-300 bg-white px-3 text-sm"
                >
                  <option value="super_admin">Super Admin</option>
                  <option value="order_manager">Order Manager</option>
                  <option value="production_manager">Production Manager</option>
                  <option value="accounts_manager">Accounts Manager</option>
                  <option value="product_manager">Product Manager</option>
                  <option value="support_staff">Support Staff</option>
                  <option value="order_status_staff">Order Status Staff (Status Only)</option>
                </select>
              </div>
              <Button type="submit" className="w-full">Create Admin Account</Button>
            </form>
          </Card>

          <Card className="p-6 lg:col-span-7">
            <h2 className="text-base font-bold">Active &amp; Suspended Admin Accounts</h2>
            <div className="mt-4 divide-y divide-neutral-100">
              {memberships.map((m) => (
                <div key={m.id} className="flex items-center justify-between py-3 text-sm">
                  <div>
                    <p className="font-bold text-brand-black">{m.profile?.full_name || "Admin"}</p>
                    <p className="text-xs text-neutral-500">
                      {m.profile?.email} • Role: <strong>{m.role?.name}</strong>
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={m.is_active ? "success" : "danger"}>
                      {m.is_active ? "Active" : "Disabled"}
                    </Badge>
                    <Button type="button" size="sm" variant="outline" onClick={() => toggleActive(m)}>
                      {m.is_active ? "Disable" : "Enable"}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
