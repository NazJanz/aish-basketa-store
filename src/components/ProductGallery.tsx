"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { ProductImage } from "@/components/ProductImage";

interface ProductGalleryProps {
  images: string[];
  productName: string;
}

export function ProductGallery({ images, productName }: ProductGalleryProps) {
  const [selectedIndex, setSelectedIndex] = useState(0);

  const safeIndex =
    images.length > 0 ? Math.min(selectedIndex, images.length - 1) : 0;
  const activeImage = images[safeIndex] ?? null;
  const hasMultiple = images.length > 1;

  const goPrev = () => {
    if (!hasMultiple) return;
    setSelectedIndex((prev) => (prev - 1 + images.length) % images.length);
  };

  const goNext = () => {
    if (!hasMultiple) return;
    setSelectedIndex((prev) => (prev + 1) % images.length);
  };

  return (
    <div className="space-y-4">
      {/* Main High-Res Viewer */}
      <div className="group relative aspect-[4/4] sm:aspect-[5/4] w-full overflow-hidden rounded-3xl border border-border-beige bg-card shadow-sm">
        <ProductImage
          src={activeImage}
          alt={
            hasMultiple
              ? `${productName} — photo ${safeIndex + 1} of ${images.length}`
              : productName
          }
          priority
          sizes="(max-width: 1024px) 100vw, 50vw"
          className="object-cover transition-opacity duration-300"
        />

        {hasMultiple && (
          <>
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous photo"
              className="absolute left-3.5 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full bg-card/90 text-ink shadow-sm border border-border-beige backdrop-blur-xs transition-all hover:bg-maroon hover:text-beige hover:border-maroon cursor-pointer"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="Next photo"
              className="absolute right-3.5 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full bg-card/90 text-ink shadow-sm border border-border-beige backdrop-blur-xs transition-all hover:bg-maroon hover:text-beige hover:border-maroon cursor-pointer"
            >
              <ChevronRight className="h-5 w-5" />
            </button>

            <span className="absolute bottom-3.5 right-3.5 rounded-full bg-maroon/85 px-3 py-1 text-xs font-medium text-beige backdrop-blur-xs">
              {safeIndex + 1} / {images.length}
            </span>
          </>
        )}
      </div>

      {/* Clickable Thumbnail Strip */}
      {hasMultiple && (
        <div className="grid grid-cols-4 sm:grid-cols-5 gap-3">
          {images.map((url, idx) => {
            const isActive = idx === safeIndex;
            return (
              <button
                key={`${url}-${idx}`}
                type="button"
                onClick={() => setSelectedIndex(idx)}
                aria-label={`View photo ${idx + 1} of ${productName}`}
                aria-pressed={isActive}
                className={`relative aspect-square overflow-hidden rounded-2xl border bg-card transition-all cursor-pointer ${
                  isActive
                    ? "border-maroon ring-2 ring-maroon/35 shadow-xs"
                    : "border-border-beige opacity-80 hover:opacity-100 hover:border-maroon/60"
                }`}
              >
                <ProductImage
                  src={url}
                  alt={`${productName} thumbnail ${idx + 1}`}
                  sizes="120px"
                  className="object-cover"
                />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
