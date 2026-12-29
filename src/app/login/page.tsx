"use client";

import { Suspense, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { signIn, useSession } from "next-auth/react";
import { Gift, Loader2, Lock, Mail } from "lucide-react";

function sanitizeCallbackUrl(raw: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return trimmed;
  }
  return null;
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { update: updateSession } = useSession();
  const requestedCallbackUrl = sanitizeCallbackUrl(
    searchParams.get("callbackUrl")
  );
  const justRegistered = searchParams.get("registered") === "true";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !password) {
      setError("Please enter both your email and password.");
      return;
    }

    setIsSubmitting(true);

    try {
      const result = await signIn("credentials", {
        email: normalizedEmail,
        password,
        redirect: false,
      });

      if (!result || result.error) {
        const friendlyError =
          !result?.error || result.error === "CredentialsSignin"
            ? "Invalid email or password"
            : result.error;
        setError(friendlyError);
        return;
      }

      const freshSession = await updateSession();
      const defaultDestination =
        freshSession?.user?.role === "ADMIN" ? "/admin" : "/products";
      const destination = requestedCallbackUrl || defaultDestination;

      router.refresh();
      router.push(destination);
      router.refresh();
    } catch {
      setError("Something went wrong while signing in. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="w-full max-w-md rounded-3xl border border-border-beige bg-card p-7 sm:p-10 shadow-[0_14px_34px_-14px_rgba(109,15,31,0.18)]">
      <div className="text-center">
        <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full bg-maroon border border-gold/50 text-gold">
          <Gift className="h-6 w-6" />
        </span>
        <h1 className="mt-4 font-serif text-3xl font-semibold text-maroon">
          Welcome Back
        </h1>
        <p className="mt-2 text-sm text-muted">
          Sign in to your Aish Basketa account to view your cart, track orders,
          or manage the store.
        </p>
      </div>

      {justRegistered && (
        <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          Your account has been created! Please sign in below.
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-7 space-y-5">
        <div className="space-y-1.5">
          <label
            htmlFor="login-email"
            className="block text-xs font-semibold uppercase tracking-wider text-maroon"
          >
            Email Address
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted/70" />
            <input
              id="login-email"
              type="email"
              required
              autoComplete="email"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-xl border border-border-beige bg-beige-light/60 py-3 pl-10 pr-4 text-sm text-ink placeholder:text-muted/65 focus:border-maroon focus:bg-card focus:outline-none focus:ring-2 focus:ring-maroon/20"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="login-password"
            className="block text-xs font-semibold uppercase tracking-wider text-maroon"
          >
            Password
          </label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted/70" />
            <input
              id="login-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="w-full rounded-xl border border-border-beige bg-beige-light/60 py-3 pl-10 pr-4 text-sm text-ink placeholder:text-muted/65 focus:border-maroon focus:bg-card focus:outline-none focus:ring-2 focus:ring-maroon/20"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-maroon px-6 py-3.5 text-sm font-semibold text-beige shadow-xs transition-colors hover:bg-maroon-dark disabled:opacity-60 cursor-pointer"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Signing In...
            </>
          ) : (
            "Sign In"
          )}
        </button>
      </form>

      <p className="mt-7 text-center text-sm text-muted">
        New to Aish Basketa?{" "}
        <Link
          href="/register"
          className="font-semibold text-maroon hover:text-maroon-dark underline underline-offset-4"
        >
          Create an account
        </Link>
      </p>
    </div>
  );
}

export default function LoginPage() {
  return (
    <div className="min-h-[75vh] px-4 py-14 sm:py-20 flex items-center justify-center">
      <Suspense
        fallback={
          <div className="w-full max-w-md h-[460px] animate-pulse rounded-3xl border border-border-beige bg-card" />
        }
      >
        <LoginForm />
      </Suspense>
    </div>
  );
}
