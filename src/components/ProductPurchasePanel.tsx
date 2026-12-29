"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Check,
  Loader2,
  Minus,
  Plus,
  ShoppingBag,
  Sparkles,
} from "lucide-react";
import {
  formatPkr,
  parseCustomOptions,
  type ProductAddOn,
  type SerializedProduct,
} from "@/lib/format";
import { useCart } from "@/components/CartContext";
import { WhatsAppIcon } from "@/components/WhatsAppButton";
import { getWhatsAppUrl } from "@/lib/whatsapp";

interface ProductPurchasePanelProps {
  product: SerializedProduct;
}

export function ProductPurchasePanel({ product }: ProductPurchasePanelProps) {
  const { addToCart, isUpdating } = useCart();

  const parsedOptions = useMemo(
    () => parseCustomOptions(product.customOptions),
    [product.customOptions]
  );

  // Initialize default selection (first choice) for each dynamic option group
  const [selections, setSelections] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    for (const group of parsedOptions.optionGroups) {
      if (group.choices.length > 0) {
        initial[group.label] = group.choices[0];
      }
    }
    return initial;
  });

  const [colourTheme, setColourTheme] = useState("");
  const [selectedAddOns, setSelectedAddOns] = useState<ProductAddOn[]>([]);
  const [giftMessage, setGiftMessage] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [justAdded, setJustAdded] = useState(false);
  const addedTimerRef = useRef<number | null>(null);
  const [statusMessage, setStatusMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    return () => {
      if (addedTimerRef.current !== null) {
        window.clearTimeout(addedTimerRef.current);
      }
    };
  }, []);

  const maxQuantity = product.stock > 0 ? Math.min(product.stock, 20) : 10;
  const isOutOfStock = !product.inStock;

  const addOnsTotal = selectedAddOns.reduce(
    (sum, item) => sum + item.pricePkr,
    0
  );
  const unitPrice = product.price + addOnsTotal;
  const lineTotal = unitPrice * quantity;

  const trimmedColourTheme = colourTheme.trim();
  const whatsappProductMessage = [
    `Assalam-o-Alaikum Aish Basketa! I'd like to ask about / customize "${product.name}" (${formatPkr(unitPrice)}).`,
    trimmedColourTheme ? `Selected Colour Theme: ${trimmedColourTheme}.` : "",
  ]
    .filter(Boolean)
    .join(" ");
  const whatsappProductHref = getWhatsAppUrl(whatsappProductMessage);

  const toggleAddOn = (addOn: ProductAddOn) => {
    setSelectedAddOns((prev) => {
      const exists = prev.some((item) => item.name === addOn.name);
      if (exists) {
        return prev.filter((item) => item.name !== addOn.name);
      }
      return [...prev, addOn];
    });
  };

  const handleAddToCart = async () => {
    setStatusMessage(null);

    try {
      const trimmedTheme = colourTheme.trim();
      const trimmedMessage = giftMessage.trim();
      const mergedSelections: Record<string, string> = {
        ...selections,
        ...(trimmedTheme ? { "Choose Colour Theme": trimmedTheme } : {}),
      };

      const customConfig = {
        ...(Object.keys(mergedSelections).length > 0
          ? { selections: mergedSelections }
          : {}),
        ...(selectedAddOns.length > 0 ? { addOns: selectedAddOns } : {}),
        ...(trimmedMessage ? { giftMessage: trimmedMessage } : {}),
      };

      const result = await addToCart({
        productId: product.id,
        productName: product.name,
        slug: product.slug,
        imageUrl: product.imageUrl,
        basePrice: product.price,
        quantity,
        unitPrice,
        customConfig:
          Object.keys(customConfig).length > 0 ? customConfig : undefined,
      });

      if (result.ok) {
        setJustAdded(true);
        if (addedTimerRef.current !== null) {
          window.clearTimeout(addedTimerRef.current);
        }
        addedTimerRef.current = window.setTimeout(() => {
          setJustAdded(false);
        }, 2500);

        setStatusMessage({
          type: "success",
          text: `Added ${quantity} × ${product.name} to your cart!`,
        });
      } else {
        const message = result.error ?? "Could not add item to cart.";
        console.error("[ProductPurchasePanel] Add to cart failed:", message);
        setStatusMessage({
          type: "error",
          text: message,
        });
      }
    } catch (err) {
      console.error("[ProductPurchasePanel] Unexpected add to cart error:", err);
      setStatusMessage({
        type: "error",
        text: "Could not add item to cart. Please try again.",
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Optional Customization Section */}
      <div className="rounded-2xl border border-border-beige bg-card p-5 sm:p-6 space-y-5 shadow-[0_10px_28px_-14px_rgba(109,15,31,0.14)]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-gold" />
            <h2 className="font-serif text-lg font-semibold text-ink">
              Personalize Your Basket
            </h2>
          </div>
          <span className="text-xs text-muted">Optional</span>
        </div>

        {/* Choose Colour Theme (Admin Available Colours + Free-Text Input) */}
        <div className="space-y-2.5">
          <label
            htmlFor="choose-colour-theme"
            className="block text-xs font-semibold uppercase tracking-wider text-muted"
          >
            Choose Colour Theme
          </label>

          {parsedOptions.availableColors.length > 0 && (
            <div className="space-y-1.5">
              <span className="block text-[11px] font-medium text-muted">
                Available in:
              </span>
              <div className="flex flex-wrap gap-2">
                {parsedOptions.availableColors.map((color) => {
                  const isSelected =
                    colourTheme.trim().toLowerCase() === color.toLowerCase();
                  return (
                    <button
                      key={color}
                      type="button"
                      onClick={() =>
                        setColourTheme(isSelected ? "" : color)
                      }
                      aria-pressed={isSelected}
                      className={`rounded-full px-3.5 py-1.5 text-xs sm:text-sm font-medium transition-all border cursor-pointer ${
                        isSelected
                          ? "bg-maroon text-beige border-maroon shadow-xs"
                          : "bg-beige-light text-ink border-border-beige hover:border-maroon hover:text-maroon"
                      }`}
                    >
                      {color}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <input
            id="choose-colour-theme"
            type="text"
            maxLength={120}
            value={colourTheme}
            onChange={(e) => setColourTheme(e.target.value)}
            placeholder={
              parsedOptions.availableColors.length > 0
                ? "Select an available colour above or type your own preference..."
                : "Type your preferred colour theme (e.g., Sage Green, Ivory & Gold)..."
            }
            className="w-full rounded-xl border border-border-beige bg-beige-light/60 px-4 py-3 text-sm text-ink placeholder:text-muted/65 focus:border-maroon focus:bg-card focus:outline-none focus:ring-2 focus:ring-maroon/20"
          />
        </div>

        {/* Additional Dynamic Option Groups from Product.customOptions (if any) */}
        {parsedOptions.optionGroups.map((group) => (
          <div key={group.key} className="space-y-2.5">
            <label className="block text-xs font-semibold uppercase tracking-wider text-muted">
              {group.label}
            </label>
            <div className="flex flex-wrap gap-2">
              {group.choices.map((choice) => {
                const active = selections[group.label] === choice;
                return (
                  <button
                    key={choice}
                    type="button"
                    onClick={() =>
                      setSelections((prev) => ({
                        ...prev,
                        [group.label]: choice,
                      }))
                    }
                    className={`rounded-full px-3.5 py-1.5 text-xs sm:text-sm font-medium transition-all border cursor-pointer ${
                      active
                        ? "bg-maroon text-beige border-maroon shadow-xs"
                        : "bg-beige-light text-ink border-border-beige hover:border-maroon hover:text-maroon"
                    }`}
                  >
                    {choice}
                  </button>
                );
              })}
            </div>
          </div>
        ))}

        {/* Optional Add-Ons (e.g., Extra Warm Fairy Lights) */}
        {parsedOptions.addOns.length > 0 && (
          <div className="space-y-2.5">
            <span className="block text-xs font-semibold uppercase tracking-wider text-muted">
              Optional Add-Ons
            </span>
            <div className="space-y-2">
              {parsedOptions.addOns.map((addOn) => {
                const checked = selectedAddOns.some(
                  (item) => item.name === addOn.name
                );
                return (
                  <label
                    key={addOn.name}
                    className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm cursor-pointer transition-colors ${
                      checked
                        ? "border-maroon bg-maroon-tint/60 text-ink"
                        : "border-border-beige bg-beige-light/50 text-ink hover:border-maroon/50"
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleAddOn(addOn)}
                        className="h-4 w-4 rounded border-border-beige accent-maroon"
                      />
                      <span className="font-medium">{addOn.name}</span>
                    </span>
                    <span className="text-xs font-semibold text-maroon shrink-0">
                      + {formatPkr(addOn.pricePkr)}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
        )}

        {/* Gift Card Message */}
        {parsedOptions.allowGiftMessage && (
          <div className="space-y-2">
            <label
              htmlFor="gift-card-message"
              className="block text-xs font-semibold uppercase tracking-wider text-muted"
            >
              Complimentary Gift Card Message
            </label>
            <textarea
              id="gift-card-message"
              rows={3}
              maxLength={280}
              value={giftMessage}
              onChange={(e) => setGiftMessage(e.target.value)}
              placeholder="Write a heartfelt note we will handwrite on your gift card..."
              className="w-full rounded-xl border border-border-beige bg-beige-light/60 px-4 py-3 text-sm text-ink placeholder:text-muted/65 focus:border-maroon focus:bg-card focus:outline-none focus:ring-2 focus:ring-maroon/20"
            />
            <p className="text-right text-[11px] text-muted">
              {giftMessage.length}/280 characters
            </p>
          </div>
        )}
      </div>

      {/* Quantity + Total + Add to Cart */}
      <div className="rounded-2xl border border-border-beige bg-card p-5 sm:p-6 space-y-5 shadow-[0_10px_28px_-14px_rgba(109,15,31,0.14)]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          {/* Quantity Selector */}
          <div>
            <span className="block text-xs font-semibold uppercase tracking-wider text-muted mb-2">
              Quantity
            </span>
            <div className="inline-flex items-center rounded-full border border-border-beige bg-beige-light p-1">
              <button
                type="button"
                aria-label="Decrease quantity"
                disabled={quantity <= 1 || isOutOfStock}
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="flex h-8 w-8 items-center justify-center rounded-full text-ink hover:bg-card disabled:opacity-40 cursor-pointer"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="w-10 text-center text-sm font-semibold text-ink">
                {quantity}
              </span>
              <button
                type="button"
                aria-label="Increase quantity"
                disabled={quantity >= maxQuantity || isOutOfStock}
                onClick={() => setQuantity((q) => Math.min(maxQuantity, q + 1))}
                className="flex h-8 w-8 items-center justify-center rounded-full text-ink hover:bg-card disabled:opacity-40 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Live Price Summary */}
          <div className="text-right">
            <span className="block text-xs uppercase tracking-wider text-muted">
              Total Price
            </span>
            <span className="font-serif text-2xl sm:text-3xl font-semibold text-maroon">
              {formatPkr(lineTotal)}
            </span>
            {addOnsTotal > 0 && (
              <span className="block text-xs text-maroon-light">
                Includes {formatPkr(addOnsTotal)} in add-ons per basket
              </span>
            )}
          </div>
        </div>

        <button
          type="button"
          disabled={isOutOfStock || isUpdating}
          onClick={handleAddToCart}
          className={`w-full inline-flex items-center justify-center gap-2.5 rounded-full px-6 py-4 text-sm sm:text-base font-semibold shadow-sm transition-all disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer ${
            justAdded
              ? "bg-emerald-700 text-white hover:bg-emerald-800"
              : "bg-maroon text-beige hover:bg-maroon-dark"
          }`}
        >
          {isUpdating ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin" />
              Adding to Cart...
            </>
          ) : isOutOfStock ? (
            "Currently Out of Stock"
          ) : justAdded ? (
            <>
              <Check className="h-5 w-5" />
              Added to Cart ✓
            </>
          ) : (
            <>
              <ShoppingBag className="h-5 w-5" />
              Add to Cart &middot; {formatPkr(lineTotal)}
            </>
          )}
        </button>

        <a
          href={whatsappProductHref}
          target="_blank"
          rel="noopener noreferrer"
          className="w-full inline-flex items-center justify-center gap-2 rounded-full border border-maroon bg-transparent px-6 py-3 text-xs sm:text-sm font-semibold text-maroon transition-all hover:bg-maroon hover:text-beige"
        >
          <WhatsAppIcon className="h-4 w-4 text-gold" />
          Ask / Customize on WhatsApp
        </a>

        {statusMessage && (
          <div
            role="status"
            className={`flex flex-wrap items-center justify-between gap-2 rounded-xl px-4 py-3 text-sm ${
              statusMessage.type === "success"
                ? "bg-emerald-50 border border-emerald-200 text-emerald-900"
                : "bg-red-50 border border-red-200 text-red-800"
            }`}
          >
            <span className="inline-flex items-center gap-2">
              {statusMessage.type === "success" && (
                <Check className="h-4 w-4 text-emerald-600 shrink-0" />
              )}
              {statusMessage.text}
            </span>
            {statusMessage.type === "success" && (
              <Link
                href="/cart"
                className="font-semibold underline underline-offset-2 hover:text-emerald-700"
              >
                View Cart
              </Link>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
