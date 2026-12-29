"use client";

import { useState } from "react";
import Image from "next/image";

const FALLBACK_IMAGE = "/images/basket-placeholder.svg";

interface ProductImageProps {
  src: string | null | undefined;
  alt: string;
  className?: string;
  priority?: boolean;
  sizes?: string;
}

export function ProductImage({
  src,
  alt,
  className = "object-cover",
  priority = false,
  sizes = "(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw",
}: ProductImageProps) {
  const sanitizedSrc =
    src && src.trim().length > 0 ? src.trim() : FALLBACK_IMAGE;
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  const imgSrc = failedSrc === sanitizedSrc ? FALLBACK_IMAGE : sanitizedSrc;

  return (
    <Image
      src={imgSrc}
      alt={alt}
      fill
      priority={priority}
      sizes={sizes}
      unoptimized
      className={className}
      onError={() => {
        if (sanitizedSrc !== FALLBACK_IMAGE) {
          setFailedSrc(sanitizedSrc);
        }
      }}
    />
  );
}
