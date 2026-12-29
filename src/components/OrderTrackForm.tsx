"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";

interface OrderTrackFormProps {
  initialQuery?: string;
}

export function OrderTrackForm({ initialQuery = "" }: OrderTrackFormProps) {
  const router = useRouter();
  const [query, setQuery] = useState(initialQuery);

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    router.push(`/orders?lookup=${encodeURIComponent(trimmed)}`);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col sm:flex-row gap-2.5 w-full max-w-xl mx-auto"
    >
      <div className="relative flex-1">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted/70" />
        <input
          type="text"
          required
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Enter Email Address, Phone Number, or Order #"
          aria-label="Email address, phone number, or order number"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          className="w-full rounded-full border border-border-beige bg-beige-light/60 py-3 pl-10 pr-4 text-sm text-ink placeholder:text-muted/65 focus:border-maroon focus:bg-card focus:outline-none focus:ring-2 focus:ring-maroon/20"
        />
      </div>
      <button
        type="submit"
        className="rounded-full bg-maroon px-6 py-3 text-sm font-semibold text-beige transition-colors hover:bg-maroon-dark cursor-pointer shrink-0"
      >
        Track Order
      </button>
    </form>
  );
}
