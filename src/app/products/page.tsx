import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Gift, Sparkles } from "lucide-react";
import { prisma } from "@/lib/prisma";
import {
  PRODUCT_CATEGORIES,
  resolveProductInStock,
  type SerializedProduct,
} from "@/lib/format";
import { ProductCard } from "@/components/ProductCard";
import { ProductGridSkeleton } from "@/components/ProductGridSkeleton";

export const metadata: Metadata = {
  title: "Shop All Gift Baskets",
  description:
    "Browse handmade Pakistani gift baskets, bridal hampers, bouquet boxes, Eid hampers, and customizable keepsakes in PKR.",
};

interface ProductsPageProps {
  searchParams: Promise<{ category?: string }>;
}

async function ProductsCatalog({
  searchParams,
}: {
  searchParams: Promise<{ category?: string }>;
}) {
  const resolvedParams = await searchParams;

  const activeCategory =
    typeof resolvedParams.category === "string" &&
    resolvedParams.category.trim().length > 0
      ? resolvedParams.category.trim()
      : null;

  const products = await prisma.product.findMany({
    where: {
      isActive: true,
      ...(activeCategory ? { category: activeCategory } : {}),
    },
    orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }],
  });

  const categories = PRODUCT_CATEGORIES;

  const serialized: SerializedProduct[] = products.map((p) => ({
    id: p.id,
    name: p.name,
    slug: p.slug,
    description: p.description,
    price: Number(p.price),
    imageUrl: p.imageUrl,
    category: p.category,
    isCustomizable: p.isCustomizable,
    customOptions: p.customOptions,
    inStock: resolveProductInStock(p),
    stock: p.stock,
    isFeatured: p.isFeatured,
    isActive: p.isActive,
  }));

  return (
    <>
      {/* Category Filter Pills */}
      {categories.length > 0 && (
        <div className="mb-10 flex flex-wrap items-center gap-2.5">
          <Link
            href="/products"
            className={`rounded-full px-4 py-2 text-xs sm:text-sm font-semibold transition-all border ${
              !activeCategory
                ? "bg-maroon text-beige border-maroon shadow-xs"
                : "bg-transparent text-maroon border-maroon/40 hover:bg-maroon hover:text-beige"
            }`}
          >
            All Baskets
          </Link>

          {categories.map((category) => {
            const selected = activeCategory === category;
            return (
              <Link
                key={category}
                href={`/products?category=${encodeURIComponent(category)}`}
                className={`rounded-full px-4 py-2 text-xs sm:text-sm font-semibold transition-all border ${
                  selected
                    ? "bg-maroon text-beige border-maroon shadow-xs"
                    : "bg-transparent text-maroon border-maroon/40 hover:bg-maroon hover:text-beige"
                }`}
              >
                {category}
              </Link>
            );
          })}
        </div>
      )}

      {/* Product Grid */}
      {serialized.length === 0 ? (
        <div className="rounded-2xl border border-border-beige bg-card p-14 text-center shadow-[0_10px_28px_-14px_rgba(109,15,31,0.16)]">
          <Gift className="mx-auto h-10 w-10 text-maroon/80" />
          <h2 className="mt-4 font-serif text-2xl font-semibold text-maroon">
            No gift baskets found
          </h2>
          <p className="mt-2 text-sm text-muted max-w-md mx-auto">
            {activeCategory
              ? `There are currently no active baskets in "${activeCategory}".`
              : "Our catalog is currently being refreshed with new handcrafted hampers."}
          </p>
          {activeCategory && (
            <Link
              href="/products"
              className="mt-6 inline-flex items-center rounded-full bg-maroon px-6 py-2.5 text-sm font-medium text-beige hover:bg-maroon-dark transition-colors"
            >
              Show All Baskets
            </Link>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-7 sm:grid-cols-2 lg:grid-cols-3">
          {serialized.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </>
  );
}

export default function ProductsPage({ searchParams }: ProductsPageProps) {
  return (
    <div>
      {/* Header Banner — Alternating Light Beige */}
      <section className="bg-beige-light/90">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-maroon">
            <Sparkles className="h-3.5 w-3.5 text-gold" />
            Handmade in Pakistan
          </span>
          <h1 className="mt-2 font-serif text-3xl sm:text-5xl font-semibold text-maroon">
            Shop Gift Baskets &amp; Hampers
          </h1>
          <p className="mt-3 text-sm sm:text-base text-muted max-w-2xl">
            Every basket is crafted fresh to order and can be personalized with
            gift card messages, colour themes, and add-ons. Cash on Delivery
            &amp; Raast / Bank Transfer available nationwide.
          </p>
        </div>
        <div className="section-divider" />
      </section>

      {/* Catalog */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        <Suspense fallback={<ProductGridSkeleton count={6} />}>
          <ProductsCatalog searchParams={searchParams} />
        </Suspense>
      </section>
    </div>
  );
}
