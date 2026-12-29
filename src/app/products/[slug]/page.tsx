import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Banknote,
  CheckCircle2,
  ShieldCheck,
  Sparkles,
  Truck,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import {
  extractGalleryImages,
  formatPkr,
  resolveProductInStock,
  type SerializedProduct,
} from "@/lib/format";
import { ProductGallery } from "@/components/ProductGallery";
import { ProductPurchasePanel } from "@/components/ProductPurchasePanel";

interface ProductDetailPageProps {
  params: Promise<{ slug: string }>;
}

function ProductDetailSkeleton() {
  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
      <div className="h-5 w-48 animate-pulse rounded bg-ivory mb-8" />
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
        <div className="lg:col-span-6 aspect-square animate-pulse rounded-3xl bg-ivory" />
        <div className="lg:col-span-6 space-y-5">
          <div className="h-6 w-32 animate-pulse rounded-full bg-ivory" />
          <div className="h-10 w-3/4 animate-pulse rounded bg-ivory" />
          <div className="h-8 w-36 animate-pulse rounded bg-ivory" />
          <div className="h-32 w-full animate-pulse rounded-2xl bg-ivory" />
          <div className="h-56 w-full animate-pulse rounded-2xl bg-ivory" />
        </div>
      </div>
    </div>
  );
}

async function ProductDetailContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const product = await prisma.product.findUnique({
    where: { slug },
  });

  if (!product || !product.isActive) {
    notFound();
  }

  const serialized: SerializedProduct = {
    id: product.id,
    name: product.name,
    slug: product.slug,
    description: product.description,
    price: Number(product.price),
    imageUrl: product.imageUrl,
    category: product.category,
    isCustomizable: product.isCustomizable,
    customOptions: product.customOptions,
    inStock: resolveProductInStock(product),
    stock: product.stock,
    isFeatured: product.isFeatured,
    isActive: product.isActive,
  };

  const galleryImages = extractGalleryImages(
    serialized.imageUrl,
    serialized.customOptions
  );

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
      {/* Breadcrumb */}
      <nav className="mb-8 flex flex-wrap items-center gap-2 text-xs sm:text-sm text-muted">
        <Link
          href="/products"
          className="inline-flex items-center gap-1.5 font-medium text-maroon hover:text-maroon-dark transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to All Baskets
        </Link>
        <span>/</span>
        <Link
          href={`/products?category=${encodeURIComponent(serialized.category)}`}
          className="hover:text-maroon transition-colors"
        >
          {serialized.category}
        </Link>
        <span>/</span>
        <span className="text-muted truncate max-w-[220px] sm:max-w-xs">
          {serialized.name}
        </span>
      </nav>

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
        {/* Product Image Gallery Column */}
        <div className="lg:col-span-6 lg:sticky lg:top-28 space-y-4">
          <ProductGallery
            images={galleryImages}
            productName={serialized.name}
          />

          {/* Trust Highlights */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="flex items-center gap-2.5 rounded-2xl border border-border-beige bg-card px-4 py-3 text-xs text-muted shadow-xs">
              <Truck className="h-4 w-4 text-gold shrink-0" />
              <span>Nationwide Pakistan Delivery</span>
            </div>
            <div className="flex items-center gap-2.5 rounded-2xl border border-border-beige bg-card px-4 py-3 text-xs text-muted shadow-xs">
              <Banknote className="h-4 w-4 text-gold shrink-0" />
              <span>COD &amp; Raast / Bank Transfer</span>
            </div>
            <div className="flex items-center gap-2.5 rounded-2xl border border-border-beige bg-card px-4 py-3 text-xs text-muted shadow-xs">
              <ShieldCheck className="h-4 w-4 text-maroon shrink-0" />
              <span>Handcrafted Fresh to Order</span>
            </div>
          </div>
        </div>

        {/* Product Info & Purchase Column */}
        <div className="lg:col-span-6 space-y-6">
          {/* Category & Stock Pills */}
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="rounded-full bg-maroon-tint px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-maroon border border-maroon/25">
              {serialized.category}
            </span>
            {serialized.isCustomizable && (
              <span className="inline-flex items-center gap-1 rounded-full bg-card px-3 py-1 text-xs font-medium text-ink border border-border-beige">
                <Sparkles className="h-3 w-3 text-gold" />
                Customizable Hamper
              </span>
            )}
            <span
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${
                serialized.inStock
                  ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                  : "bg-red-50 text-red-800 border border-red-200"
              }`}
            >
              <CheckCircle2 className="h-3 w-3" />
              {serialized.inStock ? "Available" : "Out of Stock"}
            </span>
          </div>

          {/* Title & Base Price */}
          <div>
            <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-ink leading-tight">
              {serialized.name}
            </h1>
            <div className="mt-3 flex items-baseline gap-2.5">
              <span className="font-serif text-3xl font-semibold text-maroon">
                {formatPkr(serialized.price)}
              </span>
              <span className="text-xs uppercase tracking-wider text-muted">
                Base Hamper Price (PKR)
              </span>
            </div>
          </div>

          {/* Owner-written Description (preserving line breaks & bullet points) */}
          <div className="rounded-2xl border border-border-beige bg-card p-5 sm:p-6 shadow-[0_10px_28px_-14px_rgba(109,15,31,0.14)]">
            <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-maroon mb-2.5">
              What&apos;s Inside &amp; Details
            </h2>
            <p className="whitespace-pre-line text-sm sm:text-base leading-relaxed text-ink/90">
              {serialized.description}
            </p>
          </div>

          {/* Customization, Quantity & Add to Cart */}
          <ProductPurchasePanel product={serialized} />
        </div>
      </div>
    </div>
  );
}

export default function ProductDetailPage({ params }: ProductDetailPageProps) {
  return (
    <div className="min-h-[70vh]">
      <Suspense fallback={<ProductDetailSkeleton />}>
        <ProductDetailContent params={params} />
      </Suspense>
    </div>
  );
}
