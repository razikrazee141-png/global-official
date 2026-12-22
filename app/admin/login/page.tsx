"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";

function AdminLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/admin";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const supabase = createBrowserSupabaseClient();
    if (!supabase) {
      setError("Supabase credentials are awaiting configuration in .env.local.");
      return;
    }

    setLoading(true);
    const { error: authErr } = await supabase.auth.signInWithPassword({ email, password });

    if (authErr) {
      setLoading(false);
      setError(authErr.message);
      return;
    }

    await fetch("/api/users/sync", { method: "POST" }).catch(() => {});
    setLoading(false);

    router.push(nextPath.startsWith("/admin") ? nextPath : "/admin");
    router.refresh();
  };

  return (
    <Card className="mx-auto w-full max-w-md border-brand-gold/40 bg-brand-black p-8 text-white shadow-2xl">
      <div className="text-center">
        <img
          src="/images/logo.png"
          alt="Global Creations Logo"
          className="mx-auto h-16 w-auto rounded-xl bg-white px-4 py-2 object-contain shadow-md ring-2 ring-brand-gold"
        />
        <h1 className="mt-4 text-2xl font-bold text-white">GC Admin Portal</h1>
        <p className="mt-1 text-xs text-neutral-400">
          Role-based staff authentication for Global Creations operations.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <div>
          <Label htmlFor="admin-email" className="text-neutral-300">Admin Email</Label>
          <Input
            id="admin-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="admin@globalcreations.in"
            className="mt-1 border-neutral-700 bg-brand-dark-grey text-white placeholder:text-neutral-500"
          />
        </div>
        <div>
          <Label htmlFor="admin-pass" className="text-neutral-300">Password</Label>
          <Input
            id="admin-pass"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            className="mt-1 border-neutral-700 bg-brand-dark-grey text-white placeholder:text-neutral-500"
          />
        </div>

        {error && (
          <p className="rounded-md bg-red-950/70 px-3 py-2 text-xs text-red-300">{error}</p>
        )}

        <Button type="submit" disabled={loading} className="w-full" size="lg">
          {loading ? "Signing in..." : "Sign In to Admin"}
        </Button>
      </form>

      <div className="mt-5 text-center">
        <Link href="/" className="text-xs text-neutral-400 hover:text-brand-gold">
          ← Return to Public Website
        </Link>
      </div>
    </Card>
  );
}

export default function AdminLoginPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-neutral-950 px-4 py-12">
      <Suspense fallback={<div className="text-sm text-white">Loading...</div>}>
        <AdminLoginForm />
      </Suspense>
    </div>
  );
}
