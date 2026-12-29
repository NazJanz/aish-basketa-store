"use client";

import { useState, type FormEvent } from "react";
import { useSession } from "next-auth/react";
import { CheckCircle2, Loader2, Sparkles, Star } from "lucide-react";

const RATING_LABELS: Record<number, string> = {
  1: "Needs improvement",
  2: "Fair experience",
  3: "Good experience",
  4: "Great experience!",
  5: "Loved Aish Basketa!",
};

interface ExperienceReviewFormProps {
  onSuccess?: () => void;
  compact?: boolean;
}

export function ExperienceReviewForm({
  onSuccess,
  compact = false,
}: ExperienceReviewFormProps) {
  const { data: session } = useSession();

  const [nameInput, setNameInput] = useState<string | null>(null);
  const [rating, setRating] = useState<number>(5);
  const [hoveredRating, setHoveredRating] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const customerName = nameInput ?? session?.user?.name ?? "";
  const activeStars = hoveredRating ?? rating;

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    if (!customerName.trim()) {
      setError("Please enter your name.");
      return;
    }

    if (rating < 1 || rating > 5) {
      setError("Please choose a star rating from 1 to 5.");
      return;
    }

    if (message.trim().length < 3) {
      setError("Please write at least 3 characters in your review.");
      return;
    }

    setIsSubmitting(true);

    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName: customerName.trim() || undefined,
          customerEmail: session?.user?.email || undefined,
          rating,
          message: message.trim(),
        }),
      });

      let data: { error?: string } = {};
      try {
        data = (await res.json()) as { error?: string };
      } catch {
        // Non-JSON response
      }

      if (!res.ok) {
        setError(
          data.error ||
            `Review submission failed (HTTP ${res.status}). Please try again.`
        );
        return;
      }

      setSubmitted(true);
      setMessage("");
      onSuccess?.();
    } catch {
      setError("A network error occurred. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50/90 p-6 text-center space-y-3">
        <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
          <CheckCircle2 className="h-6 w-6" />
        </span>
        <h3 className="font-serif text-xl font-semibold text-emerald-950">
          Thank You for Sharing Your Experience!
        </h3>
        <p className="text-sm text-emerald-900/80 max-w-md mx-auto">
          Your review has been sent directly to the Aish Basketa team and helps
          us make every handmade gift basket even better.
        </p>
        <button
          type="button"
          onClick={() => setSubmitted(false)}
          className="mt-1 inline-flex items-center rounded-full border border-emerald-300 bg-white px-4 py-2 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 transition-colors cursor-pointer"
        >
          Write Another Review
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {!compact && (
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-maroon">
            <Sparkles className="h-3.5 w-3.5 text-gold" />
            Customer Feedback
          </span>
          <h2 className="mt-1.5 font-serif text-2xl sm:text-3xl font-semibold text-ink">
            Share Your Experience
          </h2>
          <p className="mt-1.5 text-sm text-muted">
            How was browsing, customizing, and ordering on Aish Basketa? Your
            feedback means the world to our small studio.
          </p>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {error}
        </div>
      )}

      {/* 1-5 Star Selector */}
      <div className="space-y-2">
        <span className="block text-xs font-semibold uppercase tracking-wider text-muted">
          Your Rating *
        </span>
        <div className="flex flex-wrap items-center gap-3">
          <div
            className="inline-flex items-center gap-1.5"
            onMouseLeave={() => setHoveredRating(null)}
          >
            {[1, 2, 3, 4, 5].map((star) => {
              const filled = star <= activeStars;
              return (
                <button
                  key={star}
                  type="button"
                  aria-label={`Rate ${star} out of 5 stars`}
                  aria-pressed={rating === star}
                  onMouseEnter={() => setHoveredRating(star)}
                  onClick={() => setRating(star)}
                  className="p-1 transition-transform hover:scale-110 cursor-pointer focus:outline-none"
                >
                  <Star
                    className={`h-7 w-7 transition-colors ${
                      filled
                        ? "fill-gold text-gold"
                        : "text-border-beige hover:text-gold/70"
                    }`}
                  />
                </button>
              );
            })}
          </div>
          <span className="rounded-full bg-maroon-tint px-3 py-1 text-xs font-semibold text-maroon">
            {activeStars} / 5 &middot; {RATING_LABELS[activeStars]}
          </span>
        </div>
      </div>

      {/* Name Input */}
      <div className="space-y-1.5">
        <label
          htmlFor="review-customer-name"
          className="block text-xs font-semibold uppercase tracking-wider text-muted"
        >
          Your Name *
        </label>
        <input
          id="review-customer-name"
          type="text"
          required
          maxLength={80}
          value={customerName}
          onChange={(e) => setNameInput(e.target.value)}
          placeholder="Your name (e.g., Ayesha Khan)"
          className="w-full rounded-xl border border-border-beige bg-beige-light/60 px-4 py-2.5 text-sm text-ink placeholder:text-muted/65 focus:border-maroon focus:bg-card focus:outline-none focus:ring-2 focus:ring-maroon/20"
        />
      </div>

      {/* Review Message */}
      <div className="space-y-1.5">
        <label
          htmlFor="review-message"
          className="block text-xs font-semibold uppercase tracking-wider text-muted"
        >
          Your Website &amp; Shopping Experience *
        </label>
        <textarea
          id="review-message"
          rows={4}
          required
          minLength={3}
          maxLength={1000}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Tell us what you loved about Aish Basketa or how we can make your experience even sweeter..."
          className="w-full rounded-xl border border-border-beige bg-beige-light/60 px-4 py-3 text-sm text-ink placeholder:text-muted/65 focus:border-maroon focus:bg-card focus:outline-none focus:ring-2 focus:ring-maroon/20"
        />
        <p className="text-right text-[11px] text-muted">
          {message.length}/1000 characters
        </p>
      </div>

      <button
        type="submit"
        disabled={isSubmitting}
        className="inline-flex items-center justify-center gap-2 rounded-full bg-maroon px-7 py-3 text-sm font-semibold text-beige shadow-xs transition-colors hover:bg-maroon-dark disabled:opacity-60 cursor-pointer"
      >
        {isSubmitting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            Submitting Review...
          </>
        ) : (
          "Submit Review"
        )}
      </button>
    </form>
  );
}
