import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";
import { ExperienceReviewForm } from "@/components/ExperienceReviewForm";

export const metadata: Metadata = {
  title: "Write a Review",
  description:
    "Share your shopping and gifting experience with Aish Basketa — no account or sign-in required.",
};

export default function ReviewsPage() {
  return (
    <div className="min-h-[80vh]">
      {/* Page Header — Alternating Light Beige */}
      <section className="bg-beige-light/90">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-maroon">
            <Sparkles className="h-3.5 w-3.5 text-gold" />
            Customer Feedback
          </span>
          <h1 className="mt-2 font-serif text-3xl sm:text-4xl font-semibold text-maroon">
            Write a Review
          </h1>
          <p className="mt-2 text-sm text-muted">
            We love hearing from our customers across Pakistan. Rate your
            experience and share a quick note — no sign-in needed.
          </p>
        </div>
        <div className="section-divider" />
      </section>

      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-8">
        <div className="rounded-3xl border border-border-beige bg-card p-6 sm:p-9 shadow-[0_14px_34px_-14px_rgba(109,15,31,0.16)]">
          <ExperienceReviewForm />
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 text-sm">
          <Link
            href="/products"
            className="inline-flex items-center gap-2 rounded-full bg-maroon px-6 py-3 font-semibold text-beige shadow-xs transition-colors hover:bg-maroon-dark"
          >
            Explore Gift Baskets
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href="/orders"
            className="inline-flex items-center gap-2 rounded-full border border-maroon bg-transparent px-6 py-3 font-semibold text-maroon transition-colors hover:bg-maroon hover:text-beige"
          >
            Track My Order
          </Link>
        </div>
      </div>
    </div>
  );
}
