"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [magicLinkLoading, setMagicLinkLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [magicLinkSent, setMagicLinkSent] = useState(false);

  async function handleSignIn(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) {
      setError("Email is required.");
      return;
    }

    setLoading(true);
    setError(null);

    const supabase = createClient();
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (signInError) {
      setError(signInError.message);
    } else {
      router.push("/projects");
    }

    setLoading(false);
  }

  async function handleMagicLink() {
    if (!email.trim()) {
      setError("Enter your email first.");
      return;
    }

    setMagicLinkLoading(true);
    setError(null);

    const supabase = createClient();
    const { error: otpError } = await supabase.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      },
    });

    if (otpError) {
      setError(otpError.message);
    } else {
      setMagicLinkSent(true);
    }

    setMagicLinkLoading(false);
  }

  if (magicLinkSent) {
    return (
      <div className="text-center">
        <h1 className="text-2xl font-semibold tracking-tight text-bone-50">
          Check your email
        </h1>
        <p className="mt-3 text-sm text-bone-200">
          We sent a magic link to <strong className="text-bone-50">{email}</strong>.
          Click it to sign in.
        </p>
        <button
          type="button"
          onClick={() => setMagicLinkSent(false)}
          className="mt-6 text-sm font-medium text-amber-500 hover:text-amber-600"
        >
          Back to login
        </button>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-8 text-center">
        <Link href="/" className="text-xl font-semibold tracking-tight text-bone-50">
          Shift
        </Link>
        <h1 className="mt-4 text-2xl font-semibold tracking-tight text-bone-50">
          Sign in
        </h1>
        <p className="mt-1 text-sm text-bone-200">
          Welcome back.
        </p>
      </div>

      <form onSubmit={handleSignIn} className="space-y-4">
        <Input
          id="email"
          label="Email"
          type="email"
          placeholder="you@company.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />

        <Input
          id="password"
          label="Password"
          type="password"
          placeholder="Your password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />

        {error && (
          <p className="rounded border border-red-500/30 bg-red-500/5 px-3 py-2 text-sm text-red-500">
            {error}
          </p>
        )}

        <Button type="submit" disabled={loading} className="w-full">
          {loading ? "Signing in..." : "Sign in"}
        </Button>
      </form>

      <div className="mt-4 text-center">
        <button
          type="button"
          onClick={handleMagicLink}
          disabled={magicLinkLoading}
          className="text-sm text-bone-200 hover:text-amber-500"
        >
          {magicLinkLoading ? "Sending..." : "Send magic link instead"}
        </button>
      </div>

      <p className="mt-6 text-center text-sm text-bone-200">
        Don&apos;t have an account?{" "}
        <Link href="/signup" className="font-medium text-amber-500 hover:text-amber-600">
          Sign up
        </Link>
      </p>
    </div>
  );
}
