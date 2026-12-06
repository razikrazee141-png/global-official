"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Search, ShieldCheck, UserCheck } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { RealtimeSync } from "@/components/realtime/RealtimeSync";
import { formatStatusLabel } from "@/lib/utils";
import type { UserRecord } from "@/types/database";

export function AdminUsersClient({ initialUsers }: { initialUsers: UserRecord[] }) {
  const [users, setUsers] = useState<UserRecord[]>(initialUsers);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");

  useEffect(() => {
    setUsers(initialUsers);
  }, [initialUsers]);

  const refreshUsers = useCallback(async () => {
    const res = await fetch("/api/admin/users");
    if (!res.ok) return;
    const data = (await res.json()) as { users?: UserRecord[] };
    if (data.users) setUsers(data.users);
  }, []);

  const stats = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const total = users.length;
    const loggedInUsers = users.filter((u) => Boolean(u.last_sign_in_at)).length;
    const loggedInToday = users.filter(
      (u) => u.last_sign_in_at && new Date(u.last_sign_in_at) >= today
    ).length;
    const admins = users.filter((u) => u.role !== "customer").length;
    return { total, loggedInUsers, loggedInToday, admins };
  }, [users]);

  const filtered = useMemo(() => {
    return users.filter((u) => {
      if (roleFilter === "admins" && u.role === "customer") return false;
      if (roleFilter === "customer" && u.role !== "customer") return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const hay = `${u.full_name} ${u.email || ""} ${u.phone || ""} ${u.business_name || ""} ${u.role}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [users, search, roleFilter]);

  return (
    <div className="space-y-6">
      <RealtimeSync
        tables={["users", "profiles", "orders"]}
        onSync={refreshUsers}
        refreshRouter={false}
        pollIntervalMs={15000}
      />

      <div>
        <h1 className="text-2xl font-bold text-brand-black">Users &amp; Login Activity</h1>
        <p className="text-sm text-neutral-600">
          Real-time directory of registered and logged-in customers and staff accounts from <code>public.users</code>.
        </p>
      </div>

      {/* KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <p className="text-xs text-neutral-500">Total Users</p>
          <p className="mt-1 text-2xl font-bold">{stats.total}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-neutral-500">Users Signed In</p>
          <p className="mt-1 text-2xl font-bold text-emerald-700">{stats.loggedInUsers}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-neutral-500">Logged In Today</p>
          <p className="mt-1 text-2xl font-bold">{stats.loggedInToday}</p>
        </Card>
        <Card className="border-brand-gold bg-brand-black p-4 text-white">
          <p className="text-xs text-neutral-300">Admin Accounts</p>
          <p className="mt-1 text-2xl font-bold text-brand-gold">{stats.admins}</p>
        </Card>
      </div>

      {/* Filters */}
      <Card className="grid gap-3 p-4 md:grid-cols-12">
        <div className="relative md:col-span-8">
          <Search className="absolute left-3 top-3 h-4 w-4 text-neutral-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, email, phone, or business..."
            className="pl-9"
          />
        </div>
        <div className="md:col-span-4">
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="h-10 w-full rounded-md border border-neutral-300 bg-white px-3 text-sm"
          >
            <option value="all">All Users (Customers + Staff)</option>
            <option value="customer">Customers Only</option>
            <option value="admins">Admins &amp; Staff Only</option>
          </select>
        </div>
      </Card>

      {/* Users Table */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-neutral-200 bg-brand-light-grey text-xs uppercase text-neutral-600">
              <tr>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Contact</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Logins</th>
                <th className="px-4 py-3">Last Login</th>
                <th className="px-4 py-3">Orders</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-neutral-500">
                    No matching users found.
                  </td>
                </tr>
              ) : (
                filtered.map((u) => (
                  <tr key={u.id} className="hover:bg-neutral-50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        {u.role !== "customer" ? (
                          <ShieldCheck className="h-4 w-4 text-brand-gold-hover" />
                        ) : (
                          <UserCheck className="h-4 w-4 text-neutral-400" />
                        )}
                        <div>
                          <p className="font-bold text-brand-black">{u.full_name}</p>
                          {u.business_name && (
                            <p className="text-xs text-neutral-500">{u.business_name}</p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <p className="text-brand-black">{u.email || "—"}</p>
                      <p className="text-neutral-500">{u.phone || "No phone"}</p>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={u.role === "customer" ? "neutral" : "dark"}>
                        {formatStatusLabel(u.role)}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">{u.login_count}</td>
                    <td className="px-4 py-3 text-xs text-neutral-600">
                      {u.last_sign_in_at
                        ? new Date(u.last_sign_in_at).toLocaleString("en-IN")
                        : "Never"}
                      {u.last_login_ip && (
                        <span className="block font-mono text-[10px] text-neutral-400">
                          IP: {u.last_login_ip}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-semibold">{u.order_count ?? 0}</td>
                    <td className="px-4 py-3">
                      <Badge variant={u.email_verified ? "success" : "warning"}>
                        {u.email_verified ? "Verified" : "Unverified"}
                      </Badge>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
