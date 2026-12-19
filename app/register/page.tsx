"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/account";

  const [fullName, setFullName] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [acceptedPolicies, setAcceptedPolicies] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [verifyNotice, setVerifyNotice] = useState(false);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!acceptedPolicies) {
      setError("Please agree to the Terms & Conditions and Privacy Policy to continue.");
      return;
    }

    const supabase = createBrowserSupabaseClient();
    if (!supabase) {
      setError("Supabase authentication is awaiting environment credentials in .env.local.");
      return;
    }

    setLoading(true);
    const { data, error: signUpError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/login?next=${encodeURIComponent(nextPath)}`,
        data: {
          full_name: fullName,
          business_name: businessName,
          phone,
        },
      },
    });

    if (signUpError) {
      setLoading(false);
      setError(signUpError.message);
      return;
    }

    if (data.user) {
      await fetch("/api/users/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName, businessName, phone }),
      }).catch(() => {});
    }

    setLoading(false);

    if (!data.session) {
      setVerifyNotice(true);
      return;
    }

    router.push(nextPath.startsWith("/") ? nextPath : "/account");
    router.refresh();
  };

  return (
    <Card className="mx-auto w-full max-w-md border-neutral-200 p-7 shadow-lg">
      <div className="text-center">
        <img
          src="/images/logo.png"
          alt="Global Creations Logo"
          className="mx-auto h-16 w-16 rounded-full bg-white object-contain shadow-sm ring-1 ring-brand-gold/50"
        />
        <h1 className="mt-4 text-2xl font-bold text-brand-black">Create Account</h1>
        <p className="mt-1 text-sm text-neutral-500">
          Register once to place orders, save delivery addresses, and download invoices.
        </p>
      </div>

      {verifyNotice ? (
        <div className="mt-6 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          <p className="font-bold">Verification Email Sent</p>
          <p className="mt-1 text-xs">
            Please check {email} and verify your email address, then sign in to continue to {nextPath}.
          </p>
          <Button asChild className="mt-4 w-full" size="sm">
            <Link href={`/login?next=${encodeURIComponent(nextPath)}`}>Go to Login</Link>
          </Button>
        </div>
      ) : (
        <form onSubmit={handleRegister} className="mt-6 space-y-3.5">
          <div>
            <Label htmlFor="fullName">Full Name *</Label>
            <Input
              id="fullName"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Your name"
              className="mt-1"
            />
          </div>
          <div>
            <Label htmlFor="biz">Business / Organization (Optional)</Label>
            <Input
              id="biz"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              placeholder="Shop or company name"
              className="mt-1"
            />
          </div>
          <div>
            <Label htmlFor="phone">Mobile Number *</Label>
            <Input
              id="phone"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98765 43210"
              className="mt-1"
            />
          </div>
          <div>
            <Label htmlFor="email">Email Address *</Label>
            <Input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              className="mt-1"
            />
          </div>
          <div>
            <Label htmlFor="password">Password *</Label>
            <Input
              id="password"
              type="password"
              minLength={6}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              className="mt-1"
            />
          </div>

          <label className="flex items-start gap-2.5 pt-1 text-xs leading-relaxed text-neutral-600">
            <input
              type="checkbox"
              required
              checked={acceptedPolicies}
              onChange={(e) => setAcceptedPolicies(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-neutral-300 text-brand-black focus:ring-brand-gold"
            />
            <span>
              I agree to the{" "}
              <Link
                href="/terms-and-conditions"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-brand-gold-hover underline-offset-2 hover:underline"
              >
                Terms &amp; Conditions
              </Link>{" "}
              and{" "}
              <Link
                href="/privacy-policy"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-brand-gold-hover underline-offset-2 hover:underline"
              >
                Privacy Policy
              </Link>
              .
            </span>
          </label>

          {error && (
            <p className="rounded-md bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {error}
            </p>
          )}

          <Button type="submit" disabled={loading} className="w-full" size="lg">
            {loading ? "Creating account..." : "Register & Continue"}
          </Button>
        </form>
      )}

      <p className="mt-4 text-center text-xs text-neutral-600">
        Already registered?{" "}
        <Link
          href={`/login?next=${encodeURIComponent(nextPath)}`}
          className="font-semibold text-brand-gold-hover hover:underline"
        >
          Sign in
        </Link>
      </p>
    </Card>
  );
}

export default function RegisterPage() {
  return (
    <div className="flex min-h-screen flex-col justify-center bg-brand-light-grey px-4 py-12">
      <div className="mb-6 text-center">
        <Link href="/" className="text-xs font-semibold text-neutral-600 hover:text-brand-black">
          ← Back to Global Creations Store
        </Link>
      </div>
      <Suspense fallback={<div className="text-center text-sm">Loading...</div>}>
        <RegisterForm />
      </Suspense>
    </div>
  );
}
