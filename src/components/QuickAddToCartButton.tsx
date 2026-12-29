"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Loader2, ShoppingBag } from "lucide-react";
import { useCart } from "@/components/CartContext";
import type { SerializedProduct } from "@/lib/format";

interface QuickAddToCartButtonProps {
  product: SerializedProduct;
}

export function QuickAddToCartButton({ product }: QuickAddToCartButtonProps) {
  const { addToCart } = useCart();
  const [isAdding, setIsAdding] = useState(false);
  const [justAdded, setJustAdded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleQuickAdd = async () => {
    if (!product.inStock || isAdding) return;
    setError(null);
    setIsAdding(true);

    try {
      const result = await addToCart({
        productId: product.id,
        productName: product.name,
        slug: product.slug,
        imageUrl: product.imageUrl,
        basePrice: product.price,
        quantity: 1,
        unitPrice: product.price,
      });

      if (!result.ok) {
        const message = result.error ?? "Could not add item to cart.";
        console.error("[QuickAddToCart] Failed:", message);
        setError(message);
        return;
      }

      setJustAdded(true);
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      timerRef.current = window.setTimeout(() => {
        setJustAdded(false);
      }, 2200);
    } catch (err) {
      console.error("[QuickAddToCart] Unexpected error:", err);
      setError("Could not add item to cart. Please try again.");
    } finally {
      setIsAdding(false);
    }
  };

  return (
    <div className="space-y-1.5">
      <button
        type="button"
        disabled={!product.inStock || isAdding}
        onClick={handleQuickAdd}
        className={`w-full inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-2.5 text-xs sm:text-sm font-semibold transition-all cursor-pointer disabled:cursor-not-allowed disabled:opacity-55 ${
          justAdded
            ? "bg-emerald-700 text-white shadow-xs"
            : "bg-maroon text-beige hover:bg-maroon-dark shadow-xs"
        }`}
      >
        {isAdding ? (
          <>
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Adding...
          </>
        ) : justAdded ? (
          <>
            <Check className="h-4 w-4" />
            Added to Cart ✓
          </>
        ) : !product.inStock ? (
          "Out of Stock"
        ) : (
          <>
            <ShoppingBag className="h-3.5 w-3.5" />
            Add to Cart
          </>
        )}
      </button>

      {error && (
        <p role="alert" className="text-[11px] font-medium text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
