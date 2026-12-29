"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn, useSession } from "next-auth/react";
import { Gift, Loader2, Lock, Mail, Phone, User } from "lucide-react";

export default function RegisterPage() {
  const router = useRouter();
  const { update: updateSession } = useSession();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    const trimmedName = name.trim();
    const normalizedEmail = email.trim().toLowerCase();

    if (!trimmedName) {
      setError("Please enter your full name.");
      return;
    }

    if (!normalizedEmail) {
      setError("Please enter your email address.");
      return;
    }

    if (password.length < 6) {
      setError("Password must be at least 6 characters long.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setIsSubmitting(true);

    try {
      const res = await fetch("/api/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmedName,
          email: normalizedEmail,
          phone: phone.trim() || undefined,
          password,
        }),
      });

      const data = (await res.json()) as { error?: string };

      if (!res.ok) {
        setError(data.error || "Unable to create account.");
        return;
      }

      // Automatically sign the new customer in
      const signInResult = await signIn("credentials", {
        email: normalizedEmail,
        password,
        redirect: false,
      });

      if (!signInResult || signInResult.error) {
        router.push("/login?registered=true");
        router.refresh();
        return;
      }

      await updateSession();
      router.refresh();
      router.push("/products");
      router.refresh();
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-[75vh] px-4 py-14 sm:py-20 flex items-center justify-center">
      <div className="w-full max-w-md rounded-3xl border border-border-beige bg-card p-7 sm:p-10 shadow-[0_14px_34px_-14px_rgba(109,15,31,0.18)]">
        <div className="text-center">
          <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full bg-maroon border border-gold/50 text-gold">
            <Gift className="h-6 w-6" />
          </span>
          <h1 className="mt-4 font-serif text-3xl font-semibold text-maroon">
            Create Your Account
          </h1>
          <p className="mt-2 text-sm text-muted">
            Join Aish Basketa to save custom gift baskets, check out faster, and
            track your deliveries across Pakistan.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-7 space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="register-name"
              className="block text-xs font-semibold uppercase tracking-wider text-maroon"
            >
              Full Name
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted/70" />
              <input
                id="register-name"
                type="text"
                required
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ayesha Khan"
                className="w-full rounded-xl border border-border-beige bg-beige-light/60 py-3 pl-10 pr-4 text-sm text-ink placeholder:text-muted/65 focus:border-maroon focus:bg-card focus:outline-none focus:ring-2 focus:ring-maroon/20"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="register-email"
              className="block text-xs font-semibold uppercase tracking-wider text-maroon"
            >
              Email Address
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted/70" />
              <input
                id="register-email"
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
              htmlFor="register-phone"
              className="block text-xs font-semibold uppercase tracking-wider text-maroon"
            >
              WhatsApp / Phone <span className="normal-case font-normal">(optional)</span>
            </label>
            <div className="relative">
              <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted/70" />
              <input
                id="register-phone"
                type="tel"
                autoComplete="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+92 300 1234567"
                className="w-full rounded-xl border border-border-beige bg-beige-light/60 py-3 pl-10 pr-4 text-sm text-ink placeholder:text-muted/65 focus:border-maroon focus:bg-card focus:outline-none focus:ring-2 focus:ring-maroon/20"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="register-password"
              className="block text-xs font-semibold uppercase tracking-wider text-maroon"
            >
              Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted/70" />
              <input
                id="register-password"
                type="password"
                required
                minLength={6}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="w-full rounded-xl border border-border-beige bg-beige-light/60 py-3 pl-10 pr-4 text-sm text-ink placeholder:text-muted/65 focus:border-maroon focus:bg-card focus:outline-none focus:ring-2 focus:ring-maroon/20"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="register-confirm-password"
              className="block text-xs font-semibold uppercase tracking-wider text-maroon"
            >
              Confirm Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted/70" />
              <input
                id="register-confirm-password"
                type="password"
                required
                minLength={6}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter your password"
                className="w-full rounded-xl border border-border-beige bg-beige-light/60 py-3 pl-10 pr-4 text-sm text-ink placeholder:text-muted/65 focus:border-maroon focus:bg-card focus:outline-none focus:ring-2 focus:ring-maroon/20"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-2 w-full inline-flex items-center justify-center gap-2 rounded-full bg-maroon px-6 py-3.5 text-sm font-semibold text-beige shadow-xs transition-colors hover:bg-maroon-dark disabled:opacity-60 cursor-pointer"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Creating Account...
              </>
            ) : (
              "Create Account"
            )}
          </button>
        </form>

        <p className="mt-7 text-center text-sm text-muted">
          Already have an account?{" "}
          <Link
            href="/login"
            className="font-semibold text-maroon hover:text-maroon-dark underline underline-offset-4"
          >
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
