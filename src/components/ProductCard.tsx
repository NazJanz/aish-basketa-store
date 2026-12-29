import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";
import { ProductImage } from "@/components/ProductImage";
import { QuickAddToCartButton } from "@/components/QuickAddToCartButton";
import { formatPkr, type SerializedProduct } from "@/lib/format";

interface ProductCardProps {
  product: SerializedProduct;
}

export function ProductCard({ product }: ProductCardProps) {
  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-border-beige bg-card shadow-[0_10px_28px_-14px_rgba(109,15,31,0.18)] transition-all duration-300 hover:-translate-y-1 hover:border-gold hover:shadow-[0_18px_36px_-14px_rgba(109,15,31,0.28)]">
      {/* Image */}
      <Link
        href={`/products/${product.slug}`}
        className="relative aspect-[4/3] w-full overflow-hidden bg-beige"
      >
        <ProductImage
          src={product.imageUrl}
          alt={product.name}
          className="object-cover transition-transform duration-500 group-hover:scale-105"
        />

        {/* Category Badge */}
        <span className="absolute left-3.5 top-3.5 rounded-full bg-beige-light/95 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-maroon shadow-xs backdrop-blur-xs border border-gold/50">
          {product.category}
        </span>

        {product.isCustomizable && (
          <span className="absolute right-3.5 top-3.5 inline-flex items-center gap-1 rounded-full bg-maroon-darkest/90 px-2.5 py-1 text-[11px] font-medium text-beige border border-gold/40 backdrop-blur-xs">
            <Sparkles className="h-3 w-3 text-gold" />
            Customizable
          </span>
        )}
      </Link>

      {/* Details */}
      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <div className="mb-2 flex items-center justify-between gap-2">
          <span
            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold border ${
              product.inStock
                ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                : "bg-red-50 text-red-800 border-red-200"
            }`}
          >
            {product.inStock ? "Available" : "Out of Stock"}
          </span>
        </div>

        <Link href={`/products/${product.slug}`} className="group/title">
          <h3 className="font-serif text-lg sm:text-xl font-semibold text-maroon leading-snug line-clamp-2 transition-colors group-hover/title:text-maroon-light">
            {product.name}
          </h3>
        </Link>

        <p className="mt-2.5 text-sm leading-relaxed text-muted line-clamp-2 flex-1">
          {product.description}
        </p>

        <div className="mt-5 pt-4 border-t border-border-beige space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <span className="block text-[11px] uppercase tracking-wider text-muted">
                Starting at
              </span>
              <span className="font-serif text-xl font-semibold text-maroon">
                {formatPkr(product.price)}
              </span>
            </div>

            <Link
              href={`/products/${product.slug}`}
              className="inline-flex items-center gap-1.5 rounded-full border border-maroon bg-transparent px-3.5 py-2 text-xs sm:text-sm font-medium text-maroon transition-all hover:bg-maroon hover:text-beige"
            >
              View Details
              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </div>

          <QuickAddToCartButton product={product} />
        </div>
      </div>
    </article>
  );
}
