"use client";

import { useEffect } from "react";
import { Sparkles, X } from "lucide-react";
import { ExperienceReviewForm } from "@/components/ExperienceReviewForm";

interface ReviewModalProps {
  open: boolean;
  onClose: () => void;
}

export function ReviewModal({ open, onClose }: ReviewModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="review-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/70 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl border border-border-beige bg-card p-6 sm:p-8 text-ink shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          aria-label="Close review modal"
          onClick={onClose}
          className="absolute right-5 top-5 flex h-8 w-8 items-center justify-center rounded-full border border-border-beige bg-beige-light text-muted hover:border-maroon hover:text-maroon cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mb-5 pr-8">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-maroon">
            <Sparkles className="h-3.5 w-3.5 text-gold" />
            Aish Basketa Studio
          </span>
          <h2
            id="review-modal-title"
            className="mt-1 font-serif text-2xl font-semibold text-ink"
          >
            Share Your Experience
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-muted">
            Rate your browsing and shopping experience on our website.
          </p>
        </div>

        <ExperienceReviewForm compact />
      </div>
    </div>
  );
}
