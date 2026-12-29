import { Suspense } from "react";
import type { Metadata } from "next";
import { Playfair_Display, Plus_Jakarta_Sans } from "next/font/google";
import { Providers } from "@/components/Providers";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { WhatsAppButton } from "@/components/WhatsAppButton";
import { CornerDecor } from "@/components/CornerDecor";
import "./globals.css";

const playfair = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: {
    default: "Aish Basketa | Handmade Luxury Gift Baskets & Hampers Pakistan",
    template: "%s | Aish Basketa",
  },
  description:
    "Discover handcrafted Pakistani gift baskets, bridal hampers, fairy-light bouquet boxes, and customized keepsakes with Cash on Delivery & Raast nationwide.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${playfair.variable} ${jakarta.variable} h-full antialiased`}
    >
      <body
        suppressHydrationWarning
        className="min-h-full flex flex-col bg-beige text-ink"
      >
        <Providers>
          <CornerDecor variant="beige" />
          <Suspense
            fallback={
              <header className="sticky top-0 z-50 border-b border-gold bg-beige">
                <div className="h-8 bg-maroon-darkest" />
                <div className="mx-auto max-w-7xl h-20 px-4 sm:px-6 lg:px-8" />
              </header>
            }
          >
            <Navbar />
          </Suspense>
          <main className="relative z-10 flex-1">{children}</main>
          <Footer />
          <Suspense fallback={null}>
            <WhatsAppButton />
          </Suspense>
        </Providers>
      </body>
    </html>
  );
}
