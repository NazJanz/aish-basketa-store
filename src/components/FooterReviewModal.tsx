"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { Star } from "lucide-react";
import { ReviewModal } from "@/components/ReviewModal";

export function FooterReviewModal() {
  const { data: session, status } = useSession();
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMounted(true);
  }, []);

  const isAdmin =
    mounted &&
    status === "authenticated" &&
    session?.user?.role === "ADMIN";

  if (!mounted || isAdmin) {
    return null;
  }

  return (
    <>
      <li className="pt-1">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-full border border-gold/55 bg-beige/10 px-3.5 py-1.5 text-xs font-semibold text-beige transition-colors hover:bg-gold hover:text-ink cursor-pointer"
        >
          <Star className="h-3.5 w-3.5 fill-gold text-gold" />
          Write a Review
        </button>
      </li>

      <ReviewModal open={open} onClose={() => setOpen(false)} />
    </>
  );
}
