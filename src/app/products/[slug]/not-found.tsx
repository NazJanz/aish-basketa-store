import Link from "next/link";
import { ArrowLeft, Gift } from "lucide-react";

export default function ProductNotFound() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-24 text-center">
      <div className="rounded-3xl border border-border-beige bg-card p-10 sm:p-14 shadow-[0_12px_30px_-14px_rgba(109,15,31,0.16)]">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-maroon text-gold border border-gold/40">
          <Gift className="h-8 w-8" />
        </span>
        <h1 className="mt-6 font-serif text-3xl sm:text-4xl font-semibold text-maroon">
          Gift Basket Not Found
        </h1>
        <p className="mt-3 text-sm sm:text-base text-muted">
          This hamper may have been retired or its link changed. Explore our
          latest handcrafted baskets instead.
        </p>
        <Link
          href="/products"
          className="mt-8 inline-flex items-center gap-2 rounded-full bg-maroon px-6 py-3 text-sm font-medium text-beige hover:bg-maroon-dark transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Browse All Baskets
        </Link>
      </div>
    </div>
  );
}
