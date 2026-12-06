"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Lock, Mail } from "lucide-react";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/account";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resetSent, setResetSent] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const supabase = createBrowserSupabaseClient();
    if (!supabase) {
      setError("Supabase authentication is awaiting environment credentials in .env.local.");
      return;
    }

    setLoading(true);
    const { error: authError } = await supabase.auth.signInWithPassword({ email, password });

    if (authError) {
      setLoading(false);
      setError(authError.message);
      return;
    }

    await fetch("/api/users/sync", { method: "POST" }).catch(() => {});
    setLoading(false);

    router.push(nextPath.startsWith("/") ? nextPath : "/account");
    router.refresh();
  };

  const handlePasswordReset = async () => {
    setError(null);
    if (!email.trim()) {
      setError("Enter your email address above to receive a password reset link.");
      return;
    }
    const supabase = createBrowserSupabaseClient();
    if (!supabase) {
      setError("Supabase authentication is awaiting environment credentials.");
      return;
    }
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/login`,
    });
    if (resetError) {
      setError(resetError.message);
      return;
    }
    setResetSent(true);
  };

  return (
    <Card className="mx-auto w-full max-w-md border-neutral-200 p-7 shadow-lg">
      <div className="text-center">
        <img
          src="/images/logo.png"
          alt="Global Creations Logo"
          className="mx-auto h-16 w-16 rounded-full bg-white object-contain shadow-sm ring-1 ring-brand-gold/50"
        />
        <h1 className="mt-4 text-2xl font-bold text-brand-black">Customer Sign In</h1>
        <p className="mt-1 text-sm text-neutral-500">
          {nextPath === "/checkout"
            ? "Sign in to complete your Global Creations checkout."
            : "Access your saved addresses, orders, and invoices."}
        </p>
      </div>

      <form onSubmit={handleLogin} className="mt-6 space-y-4">
        <div>
          <Label htmlFor="email">Email Address</Label>
          <div className="relative mt-1">
            <Mail className="absolute left-3 top-3 h-4 w-4 text-neutral-400" />
            <Input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              className="pl-9"
            />
          </div>
        </div>

        <div>
          <Label htmlFor="password">Password</Label>
          <div className="relative mt-1">
            <Lock className="absolute left-3 top-3 h-4 w-4 text-neutral-400" />
            <Input
              id="password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="pl-9"
            />
          </div>
        </div>

        {error && (
          <p className="rounded-md bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
            {error}
          </p>
        )}

        {resetSent && (
          <p className="rounded-md bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700">
            Password reset link sent to {email}.
          </p>
        )}

        <Button type="submit" disabled={loading} className="w-full" size="lg">
          {loading ? "Signing in..." : "Sign In"}
        </Button>
      </form>

      <div className="mt-4 flex items-center justify-between text-xs text-neutral-600">
        <button type="button" onClick={handlePasswordReset} className="hover:text-brand-black hover:underline">
          Forgot password?
        </button>
        <Link
          href={`/register?next=${encodeURIComponent(nextPath)}`}
          className="font-semibold text-brand-gold-hover hover:underline"
        >
          Create new account
        </Link>
      </div>
    </Card>
  );
}

export default function LoginPage() {
  return (
    <div className="flex min-h-screen flex-col justify-center bg-brand-light-grey px-4 py-12">
      <div className="mb-6 text-center">
        <Link href="/" className="text-xs font-semibold text-neutral-600 hover:text-brand-black">
          ← Back to Global Creations Store
        </Link>
      </div>
      <Suspense fallback={<div className="text-center text-sm">Loading...</div>}>
        <LoginForm />
      </Suspense>
    </div>
  );
}
