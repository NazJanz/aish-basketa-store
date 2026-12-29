"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { Check, ShoppingBag, X } from "lucide-react";

export interface CartCustomConfig {
  selections?: Record<string, string>;
  addOns?: Array<{ name: string; pricePkr: number }>;
  giftMessage?: string;
}

export interface CartDisplayItem {
  id: string;
  productId: string;
  productName: string;
  slug: string;
  imageUrl: string | null;
  basePrice?: number;
  quantity: number;
  unitPrice: number;
  customConfig?: CartCustomConfig | null;
}

interface AddToCartInput {
  productId: string;
  productName: string;
  slug: string;
  imageUrl: string | null;
  basePrice?: number;
  quantity: number;
  unitPrice: number;
  customConfig?: CartCustomConfig;
}

interface CartToastState {
  type: "success" | "error";
  message: string;
}

interface CartContextValue {
  items: CartDisplayItem[];
  cartCount: number;
  isLoading: boolean;
  isUpdating: boolean;
  addToCart: (input: AddToCartInput) => Promise<{ ok: boolean; error?: string }>;
  updateQuantity: (
    itemId: string,
    quantity: number
  ) => Promise<{ ok: boolean; error?: string }>;
  removeItem: (itemId: string) => Promise<{ ok: boolean; error?: string }>;
  clearCart: () => Promise<void>;
  refreshCart: () => Promise<void>;
}

const GUEST_CART_KEY = "aish_basketa_guest_cart";
const GUEST_CART_COOKIE = "aish_basketa_cart";
const CART_UPDATED_EVENT = "aish-basketa-cart-updated";

const CartContext = createContext<CartContextValue | undefined>(undefined);

function sanitizeCartArray(parsed: unknown): CartDisplayItem[] {
  if (!Array.isArray(parsed)) return [];
  return parsed.filter(
    (entry): entry is CartDisplayItem =>
      Boolean(entry) &&
      typeof entry === "object" &&
      typeof (entry as CartDisplayItem).id === "string" &&
      typeof (entry as CartDisplayItem).productId === "string" &&
      typeof (entry as CartDisplayItem).quantity === "number" &&
      (entry as CartDisplayItem).quantity > 0
  );
}

function readCartFromCookie(): CartDisplayItem[] {
  if (typeof document === "undefined") return [];
  try {
    const match = document.cookie
      .split("; ")
      .find((entry) => entry.startsWith(`${GUEST_CART_COOKIE}=`));
    if (!match) return [];
    const value = decodeURIComponent(match.slice(GUEST_CART_COOKIE.length + 1));
    return sanitizeCartArray(JSON.parse(value));
  } catch {
    return [];
  }
}

function writeCartToCookie(items: CartDisplayItem[]): void {
  if (typeof document === "undefined") return;
  try {
    const encoded = encodeURIComponent(JSON.stringify(items));
    // Keep well within browser 4KB cookie limit
    if (encoded.length > 3600) return;
    const secureAttr =
      typeof window !== "undefined" && window.location.protocol === "https:"
        ? "; Secure"
        : "";
    document.cookie = `${GUEST_CART_COOKIE}=${encoded}; Path=/; Max-Age=604800; SameSite=Lax${secureAttr}`;
  } catch {
    // Ignore cookie write errors
  }
}

function readLocalCart(): CartDisplayItem[] {
  if (typeof window === "undefined") return [];

  // 1. Primary: localStorage
  try {
    const raw = window.localStorage.getItem(GUEST_CART_KEY);
    if (raw) {
      const parsed = sanitizeCartArray(JSON.parse(raw));
      if (parsed.length > 0 || raw === "[]") {
        return parsed;
      }
    }
  } catch (error) {
    console.warn("[Cart] localStorage read unavailable:", error);
  }

  // 2. Fallback: sessionStorage (helpful in restricted mobile WebViews)
  try {
    const raw = window.sessionStorage.getItem(GUEST_CART_KEY);
    if (raw) {
      const parsed = sanitizeCartArray(JSON.parse(raw));
      if (parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // Ignore sessionStorage errors
  }

  // 3. Fallback: client cookie
  return readCartFromCookie();
}

function writeLocalCart(items: CartDisplayItem[]): void {
  if (typeof window === "undefined") return;
  const serialized = JSON.stringify(items);

  try {
    window.localStorage.setItem(GUEST_CART_KEY, serialized);
  } catch (error) {
    console.warn("[Cart] localStorage write unavailable:", error);
  }

  try {
    window.sessionStorage.setItem(GUEST_CART_KEY, serialized);
  } catch {
    // Ignore sessionStorage errors
  }

  writeCartToCookie(items);

  try {
    window.dispatchEvent(new Event(CART_UPDATED_EVENT));
  } catch {
    // Ignore event dispatch errors
  }
}

function stableCustomKey(config: CartCustomConfig | null | undefined): string {
  if (!config) return "";
  try {
    return JSON.stringify(config);
  } catch {
    return "";
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const { status } = useSession();
  const [items, setItems] = useState<CartDisplayItem[]>([]);
  const itemsRef = useRef<CartDisplayItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isUpdating, setIsUpdating] = useState(false);
  const [toast, setToast] = useState<CartToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((nextToast: CartToastState) => {
    setToast(nextToast);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 3500);
  }, []);

  const commitCart = useCallback((nextItems: CartDisplayItem[]) => {
    itemsRef.current = nextItems;
    setItems(nextItems);
    writeLocalCart(nextItems);
  }, []);

  const cartCount = items.reduce((sum, item) => sum + item.quantity, 0);

  // Immediately hydrate from client storage on mount & sync across mobile bfcache/tabs
  useEffect(() => {
    let cancelled = false;

    const hydrate = () => {
      if (cancelled) return;
      const stored = readLocalCart();
      itemsRef.current = stored;
      setItems(stored);
      setIsLoading(false);
    };

    void Promise.resolve().then(hydrate);

    const handleStorage = (e: StorageEvent) => {
      if (e.key === null || e.key === GUEST_CART_KEY) {
        hydrate();
      }
    };

    const handlePageShow = () => {
      hydrate();
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        hydrate();
      }
    };

    window.addEventListener("storage", handleStorage);
    window.addEventListener("pageshow", handlePageShow);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      cancelled = true;
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener("pageshow", handlePageShow);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

  const refreshCart = useCallback(async () => {
    const stored = readLocalCart();
    itemsRef.current = stored;
    setItems(stored);
  }, []);

  const addToCart = useCallback(
    async (input: AddToCartInput): Promise<{ ok: boolean; error?: string }> => {
      if (!input.productId || !input.productName) {
        const message = "Invalid product details. Please refresh and try again.";
        console.error("[Cart] addToCart validation failed:", input);
        showToast({ type: "error", message });
        return { ok: false, error: message };
      }

      const safeQty =
        Number.isInteger(input.quantity) && input.quantity >= 1
          ? Math.min(input.quantity, 50)
          : 1;

      setIsUpdating(true);
      try {
        // Unified local-first cart update (works immediately on localhost & HTTPS tunnels)
        const baseList =
          itemsRef.current.length > 0 ? itemsRef.current : readLocalCart();
        const incomingCustomKey = stableCustomKey(input.customConfig);
        const matchIndex = baseList.findIndex(
          (item) =>
            item.productId === input.productId &&
            item.unitPrice === input.unitPrice &&
            stableCustomKey(item.customConfig) === incomingCustomKey
        );

        let updatedSnapshot: CartDisplayItem[];
        if (matchIndex >= 0) {
          updatedSnapshot = baseList.map((item, idx) =>
            idx === matchIndex
              ? {
                  ...item,
                  quantity: Math.min(50, item.quantity + safeQty),
                }
              : item
          );
        } else {
          const nextItem: CartDisplayItem = {
            id: `cart-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            productId: input.productId,
            productName: input.productName,
            slug: input.slug,
            imageUrl: input.imageUrl,
            basePrice: input.basePrice,
            quantity: safeQty,
            unitPrice: input.unitPrice,
            customConfig: input.customConfig ?? null,
          };
          updatedSnapshot = [nextItem, ...baseList];
        }

        commitCart(updatedSnapshot);
        showToast({
          type: "success",
          message: `Added ${safeQty} × ${input.productName} to Cart`,
        });

        // Best-effort non-blocking server sync if an authenticated session exists
        if (status === "authenticated") {
          void fetch("/api/cart", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              productId: input.productId,
              quantity: safeQty,
              unitPrice: input.unitPrice,
              customConfig: input.customConfig ?? null,
            }),
          })
            .then((res) => {
              if (!res.ok) {
                console.warn(
                  `[Cart] Non-blocking /api/cart sync returned HTTP ${res.status}; keeping local cart state.`
                );
              }
            })
            .catch((syncErr) => {
              console.warn("[Cart] Non-blocking /api/cart sync skipped:", syncErr);
            });
        }

        return { ok: true };
      } catch (error) {
        console.error("[Cart] Failed to add item to cart:", error);
        const message =
          error instanceof Error && error.message
            ? error.message
            : "Could not add item to cart. Please try again.";
        showToast({ type: "error", message });
        return { ok: false, error: message };
      } finally {
        setIsUpdating(false);
      }
    },
    [status, commitCart, showToast]
  );

  const updateQuantity = useCallback(
    async (
      itemId: string,
      quantity: number
    ): Promise<{ ok: boolean; error?: string }> => {
      if (quantity < 1 || quantity > 50) {
        return { ok: false, error: "Quantity must be between 1 and 50." };
      }

      setIsUpdating(true);
      try {
        const baseList =
          itemsRef.current.length > 0 ? itemsRef.current : readLocalCart();
        const updated = baseList.map((item) =>
          item.id === itemId ? { ...item, quantity } : item
        );
        commitCart(updated);
        return { ok: true };
      } catch (error) {
        console.error("[Cart] Failed to update quantity:", error);
        return { ok: false, error: "Could not update quantity." };
      } finally {
        setIsUpdating(false);
      }
    },
    [commitCart]
  );

  const removeItem = useCallback(
    async (itemId: string): Promise<{ ok: boolean; error?: string }> => {
      setIsUpdating(true);
      try {
        const baseList =
          itemsRef.current.length > 0 ? itemsRef.current : readLocalCart();
        const updated = baseList.filter((item) => item.id !== itemId);
        commitCart(updated);
        return { ok: true };
      } catch (error) {
        console.error("[Cart] Failed to remove item:", error);
        return { ok: false, error: "Could not remove item." };
      } finally {
        setIsUpdating(false);
      }
    },
    [commitCart]
  );

  const clearCart = useCallback(async () => {
    setIsUpdating(true);
    try {
      commitCart([]);
      if (status === "authenticated") {
        void fetch("/api/cart", { method: "DELETE" })
          .then((res) => {
            if (!res.ok) {
              console.warn(
                `[Cart] Non-blocking /api/cart clear returned HTTP ${res.status}.`
              );
            }
          })
          .catch((syncErr) => {
            console.warn("[Cart] Non-blocking /api/cart clear skipped:", syncErr);
          });
      }
    } catch (error) {
      console.error("[Cart] Failed to clear cart:", error);
      commitCart([]);
    } finally {
      setIsUpdating(false);
    }
  }, [status, commitCart]);

  return (
    <CartContext.Provider
      value={{
        items,
        cartCount,
        isLoading,
        isUpdating,
        addToCart,
        updateQuantity,
        removeItem,
        clearCart,
        refreshCart,
      }}
    >
      {children}

      {/* Global Mobile-Friendly Cart Confirmation Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-24 sm:bottom-6 left-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 rounded-2xl border px-4 py-3 shadow-2xl flex items-center justify-between gap-3 transition-all ${
            toast.type === "success"
              ? "border-gold/70 bg-maroon-darkest text-beige"
              : "border-red-300 bg-red-50 text-red-900"
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {toast.type === "success" ? (
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white">
                <Check className="h-3.5 w-3.5" />
              </span>
            ) : (
              <ShoppingBag className="h-4 w-4 shrink-0 text-red-700" />
            )}
            <span className="text-xs sm:text-sm font-medium truncate">
              {toast.message}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {toast.type === "success" && (
              <Link
                href="/cart"
                onClick={() => setToast(null)}
                className="rounded-full bg-beige px-3 py-1 text-xs font-semibold text-maroon hover:bg-gold hover:text-maroon-darkest transition-colors"
              >
                View Cart ({cartCount})
              </Link>
            )}
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={() => setToast(null)}
              className="opacity-75 hover:opacity-100 cursor-pointer p-0.5"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error("useCart must be used inside CartProvider");
  }
  return ctx;
}
