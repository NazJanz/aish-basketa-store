import Link from "next/link";
import { Gift, Heart, MapPin, ShieldCheck, Truck } from "lucide-react";

export function Footer() {
  return (
    <footer className="relative z-20 mt-auto bg-maroon-darkest text-beige/95">
      <div className="section-divider" />
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-3">
          {/* Brand */}
          <div className="space-y-4">
            <Link href="/" className="inline-flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-beige/10 border border-gold/45 text-gold">
                <Gift className="h-5 w-5" />
              </span>
              <span className="font-serif text-2xl font-semibold text-beige">
                Aish Basketa
              </span>
            </Link>
            <p className="text-sm leading-relaxed text-beige/80 max-w-sm">
              Bespoke handmade gift baskets, bridal bangles hampers, fairy-light
              bouquet boxes, and self-care keepsakes thoughtfully assembled with
              love in Pakistan.
            </p>
          </div>

          {/* Quick Links */}
          <div>
            <h3 className="font-serif text-base font-semibold text-beige tracking-wide mb-4">
              Explore
            </h3>
            <ul className="space-y-2.5 text-sm text-beige/85">
              <li>
                <Link
                  href="/"
                  className="hover:text-gold transition-colors"
                >
                  Home
                </Link>
              </li>
              <li>
                <Link
                  href="/products"
                  className="hover:text-gold transition-colors"
                >
                  Shop All Baskets
                </Link>
              </li>
              <li>
                <Link
                  href="/orders"
                  className="hover:text-gold transition-colors"
                >
                  Track My Order
                </Link>
              </li>
              <li>
                <Link
                  href="/reviews"
                  className="hover:text-gold transition-colors"
                >
                  Write a Review
                </Link>
              </li>
            </ul>
          </div>

          {/* Delivery & Payments */}
          <div className="space-y-3">
            <h3 className="font-serif text-base font-semibold text-beige tracking-wide mb-4">
              Delivery &amp; Payment
            </h3>
            <div className="flex items-start gap-2.5 text-sm text-beige/85">
              <Truck className="h-4 w-4 text-gold mt-0.5 shrink-0" />
              <span>
                Nationwide Pakistan delivery — Lahore, Karachi, Islamabad,
                Rawalpindi, Faisalabad &amp; beyond.
              </span>
            </div>
            <div className="flex items-start gap-2.5 text-sm text-beige/85">
              <ShieldCheck className="h-4 w-4 text-gold mt-0.5 shrink-0" />
              <span>
                Cash on Delivery (COD), Raast Instant Transfer &amp; Bank
                Transfer accepted.
              </span>
            </div>
            <div className="flex items-start gap-2.5 text-sm text-beige/85">
              <MapPin className="h-4 w-4 text-gold mt-0.5 shrink-0" />
              <span>Handcrafted to order in Pakistan</span>
            </div>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-beige/15 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-beige/75">
          <div className="flex items-center gap-4">
            <p>&copy; 2026 Aish Basketa. All rights reserved.</p>
            <Link
              href="/login?callbackUrl=/admin"
              className="text-beige/45 hover:text-gold transition-colors"
            >
              Admin
            </Link>
          </div>
          <p className="inline-flex items-center gap-1">
            Made with <Heart className="h-3.5 w-3.5 text-gold fill-gold" /> for
            unforgettable gifting across Pakistan
          </p>
        </div>
      </div>
    </footer>
  );
}
