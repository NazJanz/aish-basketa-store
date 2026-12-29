import Link from "next/link";
import {
  ArrowRight,
  Banknote,
  Gift,
  Heart,
  ShieldCheck,
  Sparkles,
  Truck,
} from "lucide-react";
import { CornerDecor } from "@/components/CornerDecor";

export default function HomePage() {
  return (
    <div>
      {/* Hero Section — Rich Maroon Gradient Bookend */}
      <section className="hero-maroon-bg relative z-20 overflow-hidden">
        {/* Adaptive Gold & Beige Mughal Corner Filigree over Maroon */}
        <CornerDecor variant="maroon" />

        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 right-0 h-[420px] w-[420px] rounded-full bg-gold/10 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 left-0 h-[360px] w-[360px] rounded-full bg-maroon-light/20 blur-3xl"
        />

        <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-16 pb-24 sm:pt-24 sm:pb-32 lg:pt-28 lg:pb-36">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-7 space-y-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-gold bg-transparent px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-gold">
                <Sparkles className="h-3.5 w-3.5 text-gold" />
                Handcrafted Luxury Gifting &middot; Pakistan
              </div>

              <h1 className="font-serif text-4xl sm:text-5xl lg:text-6xl font-semibold tracking-tight text-beige leading-[1.12]">
                Thoughtful Handmade{" "}
                <span className="italic text-gold">Gift Baskets</span> Wrapped
                With Love
              </h1>

              <p className="text-base sm:text-lg leading-relaxed text-beige-muted max-w-2xl">
                From bridal bangles &amp; jhumka hampers to midnight fairy-light
                bouquet boxes and personalized keepsakes — every Aish Basketa
                hamper is ready-to-ship or custom-curated and delivered across
                Pakistan.
              </p>

              <div className="flex flex-wrap items-center gap-3.5 pt-1">
                <Link
                  href="/products"
                  className="inline-flex items-center gap-2 rounded-full bg-beige px-7 py-3.5 text-sm font-semibold text-maroon shadow-md transition-all hover:bg-gold hover:text-maroon-darkest"
                >
                  Shop All Baskets
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>

              {/* Payment & Delivery Trust Pills */}
              <div className="pt-4 flex flex-wrap items-center gap-x-6 gap-y-2.5 text-xs sm:text-sm text-beige-muted">
                <span className="inline-flex items-center gap-2">
                  <Truck className="h-4 w-4 text-gold" />
                  Nationwide Pakistan Delivery
                </span>
                <span className="inline-flex items-center gap-2">
                  <Banknote className="h-4 w-4 text-gold" />
                  Cash on Delivery (COD)
                </span>
                <span className="inline-flex items-center gap-2">
                  <Heart className="h-4 w-4 text-gold" />
                  Raast &amp; Bank Transfer Accepted
                </span>
              </div>
            </div>

            {/* Editorial Showcase Card — Cream Card Popping Against Maroon */}
            <div className="lg:col-span-5">
              <div className="relative rounded-3xl border border-gold/70 bg-beige-light p-6 sm:p-8 shadow-[0_20px_50px_-15px_rgba(30,4,9,0.55)]">
                <div className="rounded-2xl bg-gradient-to-br from-beige-light via-beige to-maroon-tint/70 p-7 sm:p-8 border border-gold/40">
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-maroon">
                    The Aish Basketa Promise
                  </p>
                  <h2 className="mt-3 font-serif text-2xl sm:text-3xl font-semibold text-maroon leading-snug">
                    Every Ribbon, Petal &amp; Handwritten Note Matters
                  </h2>
                  <p className="mt-3 text-sm leading-relaxed text-muted">
                    Choose a curated ready-to-ship hamper or personalize your
                    box with warm fairy lights, handwritten gift cards, colour
                    themes, and signature Pakistani touches.
                  </p>

                  <div className="mt-6 grid grid-cols-2 gap-3.5">
                    <div className="rounded-xl bg-card p-4 border border-border-beige">
                      <span className="font-serif text-2xl font-semibold text-maroon">
                        100%
                      </span>
                      <p className="mt-1 text-xs text-muted">
                        Handmade &amp; packed fresh to order
                      </p>
                    </div>
                    <div className="rounded-xl bg-card p-4 border border-border-beige">
                      <span className="font-serif text-2xl font-semibold text-maroon">
                        PKR
                      </span>
                      <p className="mt-1 text-xs text-muted">
                        COD, Raast &amp; Bank Transfer
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Smooth Curved Wave Transition from Maroon Hero into Beige Body */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 z-10 leading-none"
        >
          <svg
            viewBox="0 0 1440 72"
            fill="none"
            preserveAspectRatio="none"
            className="block h-10 w-full sm:h-14 lg:h-16"
          >
            <path
              d="M0 32 C360 76 1080 0 1440 44 L1440 72 L0 72 Z"
              fill="var(--beige)"
            />
            <path
              d="M0 32 C360 76 1080 0 1440 44"
              stroke="var(--gold)"
              strokeOpacity="0.45"
              strokeWidth="1.5"
              fill="none"
            />
          </svg>
        </div>
      </section>

      {/* Warm Beige Section — Brand Highlights */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 sm:py-20">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          <div className="rounded-3xl border border-border-beige bg-card p-7 shadow-[0_12px_30px_-14px_rgba(109,15,31,0.16)] transition-all hover:border-gold">
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-maroon text-beige border border-gold/45">
              <Gift className="h-5 w-5" />
            </span>
            <h2 className="mt-5 font-serif text-xl font-semibold text-maroon">
              Handcrafted to Order
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-ink/85">
              Every hamper and floral bouquet is assembled by hand with premium
              wrapping, delicate finishes, and attention to every detail.
            </p>
          </div>

          <div className="rounded-3xl border border-border-beige bg-card p-7 shadow-[0_12px_30px_-14px_rgba(109,15,31,0.16)] transition-all hover:border-gold">
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-maroon text-gold border border-gold/45">
              <Sparkles className="h-5 w-5" />
            </span>
            <h2 className="mt-5 font-serif text-xl font-semibold text-maroon">
              Personal Colour Themes &amp; Notes
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-ink/85">
              Tailor your gift with your favourite colour palette, extra warm
              fairy lights, and a complimentary handwritten gift card message.
            </p>
          </div>

          <div className="rounded-3xl border border-border-beige bg-card p-7 shadow-[0_12px_30px_-14px_rgba(109,15,31,0.16)] transition-all hover:border-gold">
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-maroon text-gold border border-gold/45">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <h2 className="mt-5 font-serif text-xl font-semibold text-maroon">
              Trusted Nationwide Delivery
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-ink/85">
              Flat Rs. 250 delivery across Pakistan with Cash on Delivery (COD)
              and Raast / Bank Transfer for seamless surprise gifting.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
