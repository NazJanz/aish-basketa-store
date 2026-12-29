"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import type { OrderStatus, Prisma } from "@prisma/client";
import {
  Banknote,
  Building2,
  CheckCircle2,
  ClipboardList,
  Clock,
  ExternalLink,
  Gift,
  ImagePlus,
  Loader2,
  LogOut,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  X,
} from "lucide-react";
import {
  extractGalleryImages,
  formatPkr,
  PRODUCT_CATEGORIES,
} from "@/lib/format";
import {
  PAYMENT_STATUS_BADGE_STYLES,
  PAYMENT_STATUS_LABELS,
  resolveOrderPaymentMeta,
  type OrderPaymentStatus,
  type PaymentMethod,
} from "@/lib/orders";
import { ProductImage } from "@/components/ProductImage";

export interface AdminProduct {
  id: string;
  name: string;
  slug: string;
  description: string;
  price: number;
  imageUrl: string | null;
  category: string;
  isCustomizable: boolean;
  customOptions: Prisma.JsonValue | null;
  inStock: boolean;
  stock: number;
  isFeatured: boolean;
  isActive: boolean;
  createdAt: string;
}

export interface AdminOrderItem {
  id: string;
  productId: string | null;
  productName: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  customConfig: Prisma.JsonValue | null;
}

export interface AdminOrder {
  id: string;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string | null;
  shippingAddress: string;
  giftNote: string | null;
  subtotal: number;
  shippingCost: number;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  paymentStatus: OrderPaymentStatus;
  transactionId?: string | null;
  paymentProofUrl?: string | null;
  status: OrderStatus;
  createdAt: string;
  items: AdminOrderItem[];
}

export interface AdminReview {
  id: string;
  customerName: string;
  customerEmail: string | null;
  rating: number;
  message: string;
  createdAt: string;
}

type GalleryDraftItem =
  | { id: string; kind: "existing"; url: string }
  | { id: string; kind: "new"; file: File; previewUrl: string };

interface AdminDashboardClientProps {
  adminName: string;
  initialProducts: AdminProduct[];
  initialOrders: AdminOrder[];
  initialReviews: AdminReview[];
}

const ORDER_STATUSES: OrderStatus[] = [
  "PENDING",
  "CONFIRMED",
  "PREPARING",
  "SHIPPED",
  "DELIVERED",
  "CANCELLED",
];

const STATUS_BADGE_STYLES: Record<OrderStatus, string> = {
  PENDING: "bg-amber-50 text-amber-800 border-amber-200",
  CONFIRMED: "bg-sky-50 text-sky-800 border-sky-200",
  PREPARING: "bg-purple-50 text-purple-800 border-purple-200",
  SHIPPED: "bg-indigo-50 text-indigo-800 border-indigo-200",
  DELIVERED: "bg-emerald-50 text-emerald-800 border-emerald-200",
  CANCELLED: "bg-red-50 text-red-800 border-red-200",
};

function formatDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat("en-PK", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

const DEFAULT_COLOR_SLOT_COUNT = 4;

function createEmptyColorSlots(): string[] {
  return Array.from({ length: DEFAULT_COLOR_SLOT_COUNT }, () => "");
}

function extractColorThemeSlots(
  customOptions: Prisma.JsonValue | null
): string[] {
  if (
    !customOptions ||
    typeof customOptions !== "object" ||
    Array.isArray(customOptions)
  ) {
    return createEmptyColorSlots();
  }
  const record = customOptions as Record<string, unknown>;
  const raw =
    "colorThemes" in record
      ? record.colorThemes
      : "boxColors" in record
        ? record.boxColors
        : record.ribbonColors;
  const parsed = Array.isArray(raw)
    ? raw
        .filter((c): c is string => typeof c === "string" && c.trim().length > 0)
        .map((c) => c.trim())
    : [];

  if (parsed.length >= DEFAULT_COLOR_SLOT_COUNT) {
    return parsed;
  }

  return [
    ...parsed,
    ...Array.from(
      { length: DEFAULT_COLOR_SLOT_COUNT - parsed.length },
      () => ""
    ),
  ];
}

function renderCustomConfigSummary(config: Prisma.JsonValue | null): string[] {
  if (!config || typeof config !== "object" || Array.isArray(config)) {
    return [];
  }
  const lines: string[] = [];
  const rec = config as Record<string, unknown>;

  if (
    rec.selections &&
    typeof rec.selections === "object" &&
    !Array.isArray(rec.selections)
  ) {
    for (const [k, v] of Object.entries(
      rec.selections as Record<string, unknown>
    )) {
      if (typeof v === "string" && v.trim()) {
        lines.push(`${k}: ${v}`);
      }
    }
  }

  if (Array.isArray(rec.addOns) && rec.addOns.length > 0) {
    const names = rec.addOns
      .map((a) =>
        a && typeof a === "object" && "name" in a
          ? String((a as { name: unknown }).name)
          : ""
      )
      .filter(Boolean);
    if (names.length > 0) {
      lines.push(`Add-ons: ${names.join(", ")}`);
    }
  }

  if (typeof rec.giftMessage === "string" && rec.giftMessage.trim()) {
    lines.push(`Gift Card: "${rec.giftMessage.trim()}"`);
  }

  return lines;
}

export function AdminDashboardClient({
  adminName,
  initialProducts,
  initialOrders,
  initialReviews,
}: AdminDashboardClientProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"baskets" | "orders" | "reviews">(
    "baskets"
  );
  const [products, setProducts] = useState<AdminProduct[]>(initialProducts);
  const [orders, setOrders] = useState<AdminOrder[]>(initialOrders);
  const [reviews, setReviews] = useState<AdminReview[]>(initialReviews);
  const [isRefreshingOrders, setIsRefreshingOrders] = useState(false);
  const [isRefreshingReviews, setIsRefreshingReviews] = useState(false);
  const [togglingStockId, setTogglingStockId] = useState<string | null>(null);

  // Add / Edit Basket Form State
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [category, setCategory] = useState<string>(PRODUCT_CATEGORIES[0]);
  const [price, setPrice] = useState("");
  const [isAvailable, setIsAvailable] = useState(true);
  const [description, setDescription] = useState("");
  const [isCustomizable, setIsCustomizable] = useState(true);
  const [isFeatured, setIsFeatured] = useState(true);
  const [colorSlots, setColorSlots] = useState<string[]>(createEmptyColorSlots);

  // Multi-Image Upload State
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [galleryItems, setGalleryItems] = useState<GalleryDraftItem[]>([]);
  const galleryItemsRef = useRef<GalleryDraftItem[]>([]);

  useEffect(() => {
    galleryItemsRef.current = galleryItems;
  }, [galleryItems]);

  // UI Feedback State
  const [isSaving, setIsSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [banner, setBanner] = useState<{
    type: "success" | "error";
    message: string;
    slug?: string;
  } | null>(null);

  const refreshOrders = useCallback(async () => {
    setIsRefreshingOrders(true);
    try {
      const res = await fetch("/api/admin/orders", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as { orders?: AdminOrder[] };
        if (Array.isArray(data.orders)) {
          setOrders(data.orders);
        }
      }
    } catch {
      // Ignore transient network errors
    } finally {
      setIsRefreshingOrders(false);
    }
  }, []);

  const refreshReviews = useCallback(async () => {
    setIsRefreshingReviews(true);
    try {
      const res = await fetch("/api/reviews", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as { reviews?: AdminReview[] };
        if (Array.isArray(data.reviews)) {
          setReviews(data.reviews);
        }
      }
    } catch {
      // Ignore transient network errors
    } finally {
      setIsRefreshingReviews(false);
    }
  }, []);

  // Fetch fresh orders with cache: "no-store" on mount so newly placed orders show immediately
  useEffect(() => {
    let cancelled = false;
    const loadFreshOrders = async () => {
      try {
        const res = await fetch("/api/admin/orders", { cache: "no-store" });
        if (!cancelled && res.ok) {
          const data = (await res.json()) as { orders?: AdminOrder[] };
          if (Array.isArray(data.orders)) {
            setOrders(data.orders);
          }
        }
      } catch {
        // Keep initial server-loaded orders
      }
    };
    void loadFreshOrders();
    return () => {
      cancelled = true;
    };
  }, []);

  // Revoke any created object URLs on unmount
  useEffect(() => {
    return () => {
      for (const item of galleryItemsRef.current) {
        if (item.kind === "new" && item.previewUrl.startsWith("blob:")) {
          URL.revokeObjectURL(item.previewUrl);
        }
      }
    };
  }, []);

  const revokeDraftUrls = (items: GalleryDraftItem[]) => {
    for (const item of items) {
      if (item.kind === "new" && item.previewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(item.previewUrl);
      }
    }
  };

  const resetForm = () => {
    revokeDraftUrls(galleryItems);
    setEditingProductId(null);
    setName("");
    setCategory(PRODUCT_CATEGORIES[0]);
    setPrice("");
    setIsAvailable(true);
    setDescription("");
    setIsCustomizable(true);
    setIsFeatured(true);
    setColorSlots(createEmptyColorSlots());
    setGalleryItems([]);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files ? Array.from(e.target.files) : [];
    if (files.length === 0) return;

    const validItems: GalleryDraftItem[] = [];
    let skippedNonImage = false;

    for (const file of files) {
      if (!file.type.startsWith("image/")) {
        skippedNonImage = true;
        continue;
      }
      validItems.push({
        id: `new-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        kind: "new",
        file,
        previewUrl: URL.createObjectURL(file),
      });
    }

    if (skippedNonImage) {
      setBanner({
        type: "error",
        message:
          "Some files were skipped. Please choose valid image files (JPG, PNG, WebP, or AVIF).",
      });
    } else {
      setBanner(null);
    }

    if (validItems.length > 0) {
      setGalleryItems((prev) => [...prev, ...validItems]);
    }

    // Reset input so admin can keep appending additional photos
    e.target.value = "";
  };

  const removeGalleryItem = (itemId: string) => {
    setGalleryItems((prev) => {
      const target = prev.find((item) => item.id === itemId);
      if (target && target.kind === "new" && target.previewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter((item) => item.id !== itemId);
    });
  };

  const makeCoverItem = (itemId: string) => {
    setGalleryItems((prev) => {
      const target = prev.find((item) => item.id === itemId);
      if (!target) return prev;
      return [target, ...prev.filter((item) => item.id !== itemId)];
    });
  };

  const startEditing = (product: AdminProduct) => {
    revokeDraftUrls(galleryItems);

    setEditingProductId(product.id);
    setName(product.name);
    setCategory(
      (PRODUCT_CATEGORIES as readonly string[]).includes(product.category)
        ? product.category
        : PRODUCT_CATEGORIES[0]
    );
    setPrice(String(product.price));
    setIsAvailable(product.inStock);
    setDescription(product.description);
    setIsCustomizable(product.isCustomizable);
    setIsFeatured(product.isFeatured);
    setColorSlots(extractColorThemeSlots(product.customOptions));

    const existingUrls = extractGalleryImages(
      product.imageUrl,
      product.customOptions
    );
    setGalleryItems(
      existingUrls.map((url, idx) => ({
        id: `existing-${product.id}-${idx}`,
        kind: "existing",
        url,
      }))
    );

    setBanner(null);
    setActiveTab("baskets");

    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleSubmitBasket = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBanner(null);

    const finalCategory = category.trim();
    const numericPrice = Number(price);

    if (!name.trim()) {
      setBanner({ type: "error", message: "Please enter a basket name." });
      return;
    }
    if (!finalCategory) {
      setBanner({
        type: "error",
        message: "Please select or enter a category.",
      });
      return;
    }
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      setBanner({
        type: "error",
        message: "Please enter a valid price in PKR.",
      });
      return;
    }
    if (!description.trim()) {
      setBanner({
        type: "error",
        message: "Please write a description listing the basket contents.",
      });
      return;
    }

    setIsSaving(true);

    try {
      // 1. Upload all newly selected images in order via /api/admin/upload
      const uploadedGalleryUrls: string[] = [];

      for (const item of galleryItems) {
        if (item.kind === "existing") {
          uploadedGalleryUrls.push(item.url);
          continue;
        }

        const formData = new FormData();
        formData.append("image", item.file);

        const uploadRes = await fetch("/api/admin/upload", {
          method: "POST",
          body: formData,
        });

        const uploadData = (await uploadRes.json()) as {
          url?: string;
          error?: string;
        };

        if (!uploadRes.ok || !uploadData.url) {
          setBanner({
            type: "error",
            message: uploadData.error || "Image upload failed.",
          });
          return;
        }

        uploadedGalleryUrls.push(uploadData.url);
      }

      const imageUrl: string | null = uploadedGalleryUrls[0] ?? null;

      // Build customOptions JSON preserving galleryImages + available colours ([] if empty)
      const parsedColorThemes = colorSlots
        .map((c) => c.trim())
        .filter(Boolean);

      const customOptionsPayload: Record<string, unknown> = {
        galleryImages: uploadedGalleryUrls,
        colorThemes: parsedColorThemes,
        addOns: [{ name: "Extra Warm Fairy Lights", pricePkr: 180 }],
        allowGiftMessage: true,
      };

      const payload = {
        name: name.trim(),
        category: finalCategory,
        price: numericPrice,
        inStock: isAvailable,
        stock: isAvailable ? 99 : 0,
        available: isAvailable,
        description: description.trim(),
        imageUrl,
        galleryImages: uploadedGalleryUrls,
        isCustomizable,
        isFeatured,
        customOptions: customOptionsPayload,
      };

      // 2. Create or update product in MySQL
      const endpoint = editingProductId
        ? `/api/admin/products/${editingProductId}`
        : "/api/admin/products";
      const method = editingProductId ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await res.json()) as {
        product?: AdminProduct;
        error?: string;
      };

      if (!res.ok || !data.product) {
        setBanner({
          type: "error",
          message: data.error || "Could not save gift basket.",
        });
        return;
      }

      const savedProduct = data.product;

      if (editingProductId) {
        setProducts((prev) =>
          prev.map((item) =>
            item.id === savedProduct.id ? savedProduct : item
          )
        );
        setBanner({
          type: "success",
          message: `Updated "${savedProduct.name}" successfully.`,
          slug: savedProduct.slug,
        });
      } else {
        setProducts((prev) => [savedProduct, ...prev]);
        setBanner({
          type: "success",
          message: `Added "${savedProduct.name}" to your live catalog!`,
          slug: savedProduct.slug,
        });
      }

      resetForm();
    } catch {
      setBanner({
        type: "error",
        message: "A network error occurred while saving. Please try again.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleStock = async (product: AdminProduct) => {
    const nextInStock = !product.inStock;
    setTogglingStockId(product.id);
    setBanner(null);

    try {
      const res = await fetch(`/api/admin/products/${product.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ inStock: nextInStock }),
      });

      let data: { product?: AdminProduct; error?: string } = {};
      try {
        data = (await res.json()) as { product?: AdminProduct; error?: string };
      } catch {
        // Non-JSON response
      }

      if (!res.ok || !data.product) {
        setBanner({
          type: "error",
          message:
            data.error || `Failed to update stock status (HTTP ${res.status}).`,
        });
        return;
      }

      const persistedInStock = Boolean(data.product.inStock);
      const persistedStock =
        typeof data.product.stock === "number"
          ? data.product.stock
          : persistedInStock
            ? 99
            : 0;

      setProducts((prev) =>
        prev.map((item) =>
          item.id === product.id
            ? {
                ...item,
                inStock: persistedInStock,
                stock: persistedStock,
              }
            : item
        )
      );
      router.refresh();
      setBanner({
        type: "success",
        message: `"${product.name}" marked as ${
          persistedInStock ? "Available" : "Out of Stock"
        }.`,
      });
    } catch {
      setBanner({
        type: "error",
        message: "Could not update stock status. Please try again.",
      });
    } finally {
      setTogglingStockId(null);
    }
  };

  const handleDeleteProduct = async (product: AdminProduct) => {
    const confirmed = window.confirm(
      `Delete "${product.name}" from Aish Basketa? This cannot be undone.`
    );
    if (!confirmed) return;

    setDeletingId(product.id);
    setBanner(null);

    try {
      const res = await fetch(`/api/admin/products/${product.id}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as { error?: string };

      if (!res.ok) {
        setBanner({
          type: "error",
          message: data.error || "Failed to delete gift basket.",
        });
        return;
      }

      setProducts((prev) => prev.filter((item) => item.id !== product.id));
      if (editingProductId === product.id) {
        resetForm();
      }
      setBanner({
        type: "success",
        message: `Removed "${product.name}" from the catalog.`,
      });
    } catch {
      setBanner({
        type: "error",
        message: "Could not delete gift basket. Please try again.",
      });
    } finally {
      setDeletingId(null);
    }
  };

  const handleOrderStatusChange = async (
    orderId: string,
    newStatus: OrderStatus
  ) => {
    setUpdatingOrderId(orderId);
    setBanner(null);

    try {
      const res = await fetch(`/api/admin/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });

      const data = (await res.json()) as {
        order?: {
          id: string;
          status: OrderStatus;
          paymentStatus?: OrderPaymentStatus;
        };
        error?: string;
      };

      if (!res.ok || !data.order) {
        setBanner({
          type: "error",
          message: data.error || "Failed to update order status.",
        });
        return;
      }

      const updatedOrder = data.order;
      setOrders((prev) =>
        prev.map((order) =>
          order.id === orderId
            ? {
                ...order,
                status: updatedOrder.status,
                paymentStatus:
                  updatedOrder.paymentStatus ?? order.paymentStatus,
              }
            : order
        )
      );
      router.refresh();
      setBanner({
        type: "success",
        message: `Order status updated to ${updatedOrder.status}.`,
      });
    } catch {
      setBanner({
        type: "error",
        message: "Could not update order status. Please try again.",
      });
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const handleMarkOrderPaid = async (orderId: string) => {
    setUpdatingOrderId(orderId);
    setBanner(null);

    try {
      const res = await fetch(`/api/admin/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentStatus: "PAID", markAsPaid: true }),
      });

      const data = (await res.json()) as {
        order?: {
          id: string;
          orderNumber: string;
          status: OrderStatus;
          paymentStatus: OrderPaymentStatus;
        };
        error?: string;
      };

      if (!res.ok || !data.order) {
        setBanner({
          type: "error",
          message: data.error || "Failed to mark payment as verified.",
        });
        return;
      }

      const updatedOrder = data.order;
      setOrders((prev) =>
        prev.map((order) =>
          order.id === orderId
            ? {
                ...order,
                status: updatedOrder.status,
                paymentStatus: updatedOrder.paymentStatus,
              }
            : order
        )
      );
      router.refresh();
      setBanner({
        type: "success",
        message: `Order #${updatedOrder.orderNumber} marked as Paid / Verified (Status: ${updatedOrder.status}).`,
      });
    } catch {
      setBanner({
        type: "error",
        message: "Could not verify payment. Please try again.",
      });
    } finally {
      setUpdatingOrderId(null);
    }
  };

  // Dashboard Metrics
  const confirmedOrdersCount = orders.filter(
    (o) => o.status === "CONFIRMED"
  ).length;
  const pendingVerificationCount = orders.filter(
    (o) =>
      o.status === "PENDING" || o.paymentStatus === "PENDING_VERIFICATION"
  ).length;
  const totalRevenue = orders
    .filter((o) => o.status !== "CANCELLED")
    .reduce((sum, o) => sum + o.totalAmount, 0);
  const averageRating =
    reviews.length > 0
      ? Number(
          (
            reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
          ).toFixed(1)
        )
      : 0;

  const hasNewUploads = galleryItems.some((item) => item.kind === "new");

  return (
    <div className="min-h-[80vh]">
      {/* Header Banner — Alternating Light Beige */}
      <section className="bg-beige-light/90">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-maroon">
                <ShieldCheck className="h-4 w-4 text-gold" />
                Owner Studio &middot; {adminName}
              </span>
              <h1 className="mt-1.5 font-serif text-3xl sm:text-4xl font-semibold text-maroon">
                Aish Basketa Admin Dashboard
              </h1>
              <p className="mt-1.5 text-sm text-muted">
                Upload real gift basket photos, manage PKR pricing &amp;
                descriptions, and update customer orders.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
              <Link
                href="/products"
                className="inline-flex items-center gap-2 rounded-full border border-maroon bg-transparent px-5 py-2.5 text-sm font-semibold text-maroon transition-colors hover:bg-maroon hover:text-beige"
              >
                View Live Storefront
                <ExternalLink className="h-4 w-4" />
              </Link>
              <button
                type="button"
                onClick={() => signOut({ callbackUrl: "/" })}
                className="inline-flex items-center gap-2 rounded-full border border-gold bg-[#5C1D24] px-5 py-2.5 text-sm font-semibold text-beige shadow-xs transition-colors hover:bg-maroon-darkest cursor-pointer"
              >
                <LogOut className="h-4 w-4 text-gold" />
                Logout
              </button>
            </div>
          </div>

          {/* KPI Strip */}
          <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div className="rounded-2xl border border-border-beige bg-card p-4 sm:p-5 shadow-[0_8px_22px_-12px_rgba(109,15,31,0.16)]">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted">
                Live Gift Baskets
              </span>
              <p className="mt-2 font-serif text-2xl sm:text-3xl font-semibold text-maroon">
                {products.length}
              </p>
            </div>
            <div className="rounded-2xl border border-border-beige bg-card p-4 sm:p-5 shadow-[0_8px_22px_-12px_rgba(109,15,31,0.16)]">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted">
                Total Orders
              </span>
              <p className="mt-2 font-serif text-2xl sm:text-3xl font-semibold text-maroon">
                {orders.length}
              </p>
            </div>
            <div className="rounded-2xl border border-border-beige bg-card p-4 sm:p-5 shadow-[0_8px_22px_-12px_rgba(109,15,31,0.16)]">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted">
                Confirmed Orders
              </span>
              <p className="mt-2 font-serif text-2xl sm:text-3xl font-semibold text-maroon">
                {confirmedOrdersCount}
              </p>
            </div>
            <div className="rounded-2xl border border-border-beige bg-card p-4 sm:p-5 shadow-[0_8px_22px_-12px_rgba(109,15,31,0.16)]">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted">
                Total Revenue
              </span>
              <p className="mt-2 font-serif text-2xl sm:text-3xl font-semibold text-maroon">
                {formatPkr(totalRevenue)}
              </p>
            </div>
          </div>

          {/* Tabs */}
          <div className="mt-8 flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => setActiveTab("baskets")}
              className={`inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold transition-all border cursor-pointer ${
                activeTab === "baskets"
                  ? "bg-maroon text-beige border-maroon shadow-xs"
                  : "bg-transparent text-maroon border-maroon/40 hover:bg-maroon hover:text-beige"
              }`}
            >
              <Gift className="h-4 w-4" />
              Gift Baskets ({products.length})
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab("orders");
                void refreshOrders();
              }}
              className={`inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold transition-all border cursor-pointer ${
                activeTab === "orders"
                  ? "bg-maroon text-beige border-maroon shadow-xs"
                  : "bg-transparent text-maroon border-maroon/40 hover:bg-maroon hover:text-beige"
              }`}
            >
              <ClipboardList className="h-4 w-4" />
              Orders Overview ({orders.length})
              {pendingVerificationCount > 0 ? (
                <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[11px] font-bold text-maroon-darkest">
                  {pendingVerificationCount} pending
                </span>
              ) : confirmedOrdersCount > 0 ? (
                <span className="rounded-full bg-gold px-2 py-0.5 text-[11px] font-bold text-maroon-darkest">
                  {confirmedOrdersCount} confirmed
                </span>
              ) : null}
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab("reviews");
                void refreshReviews();
              }}
              className={`inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold transition-all border cursor-pointer ${
                activeTab === "reviews"
                  ? "bg-maroon text-beige border-maroon shadow-xs"
                  : "bg-transparent text-maroon border-maroon/40 hover:bg-maroon hover:text-beige"
              }`}
            >
              <Star className="h-4 w-4 text-gold" />
              Customer Reviews ({reviews.length})
            </button>
          </div>
        </div>
        <div className="section-divider" />
      </section>

      {/* Main Content */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 space-y-8">
        {/* Global Status Toast / Banner */}
        {banner && (
          <div
            role="status"
            className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-5 py-4 text-sm ${
              banner.type === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                : "border-red-200 bg-red-50 text-red-800"
            }`}
          >
            <div className="flex items-center gap-2.5">
              {banner.type === "success" && (
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
              )}
              <span>{banner.message}</span>
              {banner.slug && (
                <Link
                  href={`/products/${banner.slug}`}
                  className="font-semibold underline underline-offset-4 hover:text-emerald-700"
                >
                  View Basket
                </Link>
              )}
            </div>
            <button
              type="button"
              aria-label="Dismiss message"
              onClick={() => setBanner(null)}
              className="text-current opacity-60 hover:opacity-100 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* TAB 1: GIFT BASKETS */}
        {activeTab === "baskets" && (
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
            {/* Add / Edit Gift Basket Form */}
            <div className="lg:col-span-5 rounded-3xl border border-sand bg-card p-6 sm:p-8 shadow-xs">
              <div className="flex items-center justify-between gap-2 pb-5 border-b border-sand/70">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-rose-gold">
                    <Sparkles className="h-3.5 w-3.5 text-champagne" />
                    {editingProductId ? "Edit Basket" : "New Listing"}
                  </span>
                  <h2 className="mt-1 font-serif text-2xl font-semibold text-charcoal">
                    {editingProductId
                      ? "Update Gift Basket"
                      : "Add New Gift Basket"}
                  </h2>
                </div>
                {editingProductId && (
                  <button
                    type="button"
                    onClick={resetForm}
                    className="rounded-full border border-sand px-3 py-1.5 text-xs font-medium text-taupe hover:border-charcoal hover:text-charcoal cursor-pointer"
                  >
                    Cancel Edit
                  </button>
                )}
              </div>

              <form onSubmit={handleSubmitBasket} className="mt-6 space-y-5">
                {/* Multi-Image Upload & Thumbnail Preview Grid */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="basket-image-upload"
                      className="block text-xs font-semibold uppercase tracking-wider text-taupe"
                    >
                      Gift Basket Photos
                    </label>
                    {galleryItems.length > 0 && (
                      <span className="text-[11px] font-medium text-taupe">
                        {galleryItems.length}{" "}
                        {galleryItems.length === 1 ? "photo" : "photos"} selected
                      </span>
                    )}
                  </div>

                  {galleryItems.length > 0 ? (
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {galleryItems.map((item, idx) => {
                          const src =
                            item.kind === "new" ? item.previewUrl : item.url;
                          const isCover = idx === 0;
                          return (
                            <div
                              key={item.id}
                              className={`group relative aspect-square overflow-hidden rounded-2xl border bg-ivory ${
                                isCover
                                  ? "border-rose-gold ring-2 ring-rose-gold/25"
                                  : "border-sand"
                              }`}
                            >
                              <Image
                                src={src}
                                alt={`Basket photo ${idx + 1}`}
                                fill
                                unoptimized
                                className="object-cover"
                              />

                              {isCover ? (
                                <span className="absolute left-2 top-2 rounded-full bg-charcoal/90 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-cream shadow-xs">
                                  Cover
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => makeCoverItem(item.id)}
                                  className="absolute left-2 bottom-2 rounded-full bg-cream/90 px-2 py-0.5 text-[10px] font-semibold text-charcoal opacity-0 transition-opacity group-hover:opacity-100 hover:bg-charcoal hover:text-cream cursor-pointer"
                                >
                                  Set Cover
                                </button>
                              )}

                              <button
                                type="button"
                                aria-label={`Remove photo ${idx + 1}`}
                                onClick={() => removeGalleryItem(item.id)}
                                className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-charcoal/85 text-cream transition-colors hover:bg-red-600 cursor-pointer"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          );
                        })}
                      </div>

                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-rose-gold/60 bg-blush/40 px-4 py-2 text-xs font-semibold text-rose-deep transition-colors hover:bg-blush cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add More Photos
                      </button>
                    </div>
                  ) : (
                    <label
                      htmlFor="basket-image-upload"
                      className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-sand bg-cream/50 px-6 py-8 text-center transition-colors hover:border-rose-gold hover:bg-blush/30 cursor-pointer"
                    >
                      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-blush text-rose-gold">
                        <ImagePlus className="h-6 w-6" />
                      </span>
                      <span className="mt-3 text-sm font-semibold text-charcoal">
                        Click to choose basket photos
                      </span>
                      <span className="mt-1 text-xs text-taupe">
                        Select one or multiple angles (JPG, PNG, WebP, or AVIF)
                      </span>
                    </label>
                  )}

                  <input
                    ref={fileInputRef}
                    id="basket-image-upload"
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleFileChange}
                    className="sr-only"
                  />
                </div>

                {/* Basket Name */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="basket-name"
                    className="block text-xs font-semibold uppercase tracking-wider text-taupe"
                  >
                    Basket Name *
                  </label>
                  <input
                    id="basket-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g., Velvet Maroon Bridal Bangles Hamper"
                    className="w-full rounded-xl border border-sand bg-cream/40 px-4 py-3 text-sm text-charcoal placeholder:text-taupe/60 focus:border-maroon focus:bg-card focus:outline-none focus:ring-2 focus:ring-maroon/20"
                  />
                </div>

                {/* Category + Price + Stock */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="basket-category"
                      className="block text-xs font-semibold uppercase tracking-wider text-taupe"
                    >
                      Category *
                    </label>
                    <select
                      id="basket-category"
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="w-full rounded-xl border border-sand bg-cream/40 px-3.5 py-3 text-sm text-charcoal focus:border-maroon focus:bg-card focus:outline-none focus:ring-2 focus:ring-maroon/20"
                    >
                      {PRODUCT_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="basket-price"
                      className="block text-xs font-semibold uppercase tracking-wider text-taupe"
                    >
                      Price in PKR (Rs.) *
                    </label>
                    <input
                      id="basket-price"
                      type="number"
                      min="1"
                      step="1"
                      required
                      value={price}
                      onChange={(e) => setPrice(e.target.value)}
                      placeholder="e.g., 5500"
                      className="w-full rounded-xl border border-sand bg-cream/40 px-4 py-3 text-sm text-charcoal placeholder:text-taupe/60 focus:border-maroon focus:bg-card focus:outline-none focus:ring-2 focus:ring-maroon/20"
                    />
                  </div>
                </div>

                {/* Available in Colours (Optional) */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="block text-xs font-semibold uppercase tracking-wider text-taupe">
                      Available in Colours{" "}
                      <span className="normal-case font-normal">(optional)</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setColorSlots((prev) => [...prev, ""])}
                      className="inline-flex items-center gap-1 rounded-full border border-dashed border-rose-gold/60 bg-blush/40 px-3 py-1 text-[11px] font-semibold text-rose-deep transition-colors hover:bg-blush cursor-pointer"
                    >
                      <Plus className="h-3 w-3" />
                      Add Colour
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {colorSlots.map((slotValue, idx) => (
                      <div key={idx} className="relative flex items-center">
                        <input
                          type="text"
                          value={slotValue}
                          onChange={(e) => {
                            const nextValue = e.target.value;
                            setColorSlots((prev) =>
                              prev.map((val, i) => (i === idx ? nextValue : val))
                            );
                          }}
                          placeholder={`Colour ${idx + 1}`}
                          aria-label={`Colour ${idx + 1}`}
                          className="w-full rounded-xl border border-sand bg-cream/40 py-2.5 pl-3.5 pr-9 text-sm text-charcoal placeholder:text-taupe/55 focus:border-maroon focus:bg-card focus:outline-none focus:ring-2 focus:ring-maroon/20"
                        />
                        {(slotValue.length > 0 ||
                          colorSlots.length > DEFAULT_COLOR_SLOT_COUNT) && (
                          <button
                            type="button"
                            aria-label={
                              colorSlots.length > DEFAULT_COLOR_SLOT_COUNT
                                ? `Remove Colour ${idx + 1}`
                                : `Clear Colour ${idx + 1}`
                            }
                            onClick={() => {
                              setColorSlots((prev) => {
                                if (prev.length > DEFAULT_COLOR_SLOT_COUNT) {
                                  return prev.filter((_, i) => i !== idx);
                                }
                                return prev.map((val, i) =>
                                  i === idx ? "" : val
                                );
                              });
                            }}
                            className="absolute right-2.5 flex h-5 w-5 items-center justify-center rounded-full text-taupe/70 transition-colors hover:bg-blush hover:text-rose-deep cursor-pointer"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                  <p className="text-[11px] text-taupe">
                    Leave empty if customers can request any custom colour theme.
                  </p>
                </div>

                {/* Detailed Description */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="basket-description"
                    className="block text-xs font-semibold uppercase tracking-wider text-taupe"
                  >
                    Detailed Description &amp; Basket Contents *
                  </label>
                  <textarea
                    id="basket-description"
                    rows={5}
                    required
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder={
                      "List everything inside this basket:\n- 1 Pair Handmade Kundan Jhumkas\n- Velvet Bangles Set\n- Warm Copper Fairy Lights\n- Personalized Gift Card"
                    }
                    className="w-full rounded-xl border border-sand bg-cream/40 px-4 py-3 text-sm text-charcoal placeholder:text-taupe/60 focus:border-maroon focus:bg-card focus:outline-none focus:ring-2 focus:ring-maroon/20"
                  />
                  <p className="text-[11px] text-taupe">
                    Line breaks and bullet points are preserved on the product
                    page.
                  </p>
                </div>

                {/* Availability & Display Toggles */}
                <div className="space-y-2.5 pt-1">
                  <label className="flex items-center justify-between gap-3 rounded-xl border border-emerald-300 bg-emerald-50/60 px-4 py-3 text-sm text-charcoal cursor-pointer">
                    <span className="flex items-center gap-3">
                      <input
                        type="checkbox"
                        checked={isAvailable}
                        onChange={(e) => setIsAvailable(e.target.checked)}
                        className="h-4 w-4 rounded accent-emerald-600"
                      />
                      <span className="font-semibold text-charcoal">
                        Available
                      </span>
                    </span>
                    <span
                      className={`rounded-full border px-3 py-0.5 text-xs font-semibold ${
                        isAvailable
                          ? "bg-emerald-100 text-emerald-800 border-emerald-300"
                          : "bg-red-50 text-red-700 border-red-200"
                      }`}
                    >
                      {isAvailable ? "Available" : "Out of Stock"}
                    </span>
                  </label>

                  <label className="flex items-center gap-3 rounded-xl border border-sand bg-cream/40 px-4 py-3 text-sm text-charcoal cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isCustomizable}
                      onChange={(e) => setIsCustomizable(e.target.checked)}
                      className="h-4 w-4 rounded accent-rose-gold"
                    />
                    <span>
                      <strong className="font-medium">
                        Allow Customization
                      </strong>{" "}
                      <span className="text-xs text-taupe">
                        (colour theme, fairy lights, gift card note)
                      </span>
                    </span>
                  </label>

                  <label className="flex items-center gap-3 rounded-xl border border-sand bg-cream/40 px-4 py-3 text-sm text-charcoal cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isFeatured}
                      onChange={(e) => setIsFeatured(e.target.checked)}
                      className="h-4 w-4 rounded accent-rose-gold"
                    />
                    <span>
                      <strong className="font-medium">
                        Feature on Home Page
                      </strong>
                    </span>
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={isSaving}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-maroon px-6 py-3.5 text-sm font-semibold text-beige shadow-xs transition-colors hover:bg-maroon-dark disabled:opacity-60 cursor-pointer"
                >
                  {isSaving ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      {hasNewUploads
                        ? "Uploading Photos & Saving..."
                        : "Saving Basket..."}
                    </>
                  ) : editingProductId ? (
                    "Save Changes"
                  ) : (
                    <>
                      <Plus className="h-4 w-4" />
                      Publish Gift Basket
                    </>
                  )}
                </button>
              </form>
            </div>

            {/* Manage Existing Baskets List */}
            <div className="lg:col-span-7 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-serif text-2xl font-semibold text-maroon">
                    Manage Existing Baskets
                  </h2>
                  <p className="text-xs sm:text-sm text-muted">
                    Edit details or remove sample baskets as you upload your
                    real Aish Basketa collection.
                  </p>
                </div>
              </div>

              {products.length === 0 ? (
                <div className="rounded-3xl border border-dashed border-sand bg-card p-12 text-center">
                  <Package className="mx-auto h-10 w-10 text-rose-gold/70" />
                  <h3 className="mt-3 font-serif text-xl font-semibold text-charcoal">
                    No baskets in your store yet
                  </h3>
                  <p className="mt-1.5 text-sm text-taupe">
                    Use the form on the left to upload your first handmade gift
                    basket photo and publish it immediately.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {products.map((product) => {
                    const photoCount = extractGalleryImages(
                      product.imageUrl,
                      product.customOptions
                    ).length;
                    return (
                    <div
                      key={product.id}
                      className="flex flex-col sm:flex-row gap-4 rounded-2xl border border-sand bg-card p-4 shadow-xs transition-colors hover:border-rose-gold/40"
                    >
                      {/* Thumbnail */}
                      <div className="relative h-36 sm:h-28 sm:w-32 w-full shrink-0 overflow-hidden rounded-xl bg-ivory border border-sand/60">
                        <ProductImage
                          src={product.imageUrl}
                          alt={product.name}
                          sizes="160px"
                          className="object-cover"
                        />
                        {photoCount > 1 && (
                          <span className="absolute bottom-1.5 right-1.5 rounded-full bg-charcoal/85 px-2 py-0.5 text-[10px] font-semibold text-cream">
                            {photoCount} photos
                          </span>
                        )}
                      </div>

                      {/* Details */}
                      <div className="flex flex-1 flex-col justify-between min-w-0">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-full bg-blush px-2.5 py-0.5 text-[11px] font-semibold text-rose-deep">
                              {product.category}
                            </span>
                            {product.isCustomizable && (
                              <span className="rounded-full bg-ivory px-2.5 py-0.5 text-[11px] font-medium text-charcoal border border-sand">
                                Customizable
                              </span>
                            )}
                            <button
                              type="button"
                              role="switch"
                              aria-checked={product.inStock}
                              disabled={togglingStockId === product.id}
                              onClick={() => void handleToggleStock(product)}
                              title="Click to toggle Available / Out of Stock"
                              className={`inline-flex items-center gap-2 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-all cursor-pointer disabled:opacity-60 ${
                                product.inStock
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                                  : "bg-red-50 text-red-700 border-red-200 hover:bg-red-100"
                              }`}
                            >
                              {togglingStockId === product.id ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <span
                                  className={`relative inline-flex h-3.5 w-6 items-center rounded-full transition-colors ${
                                    product.inStock
                                      ? "bg-emerald-500"
                                      : "bg-red-400"
                                  }`}
                                >
                                  <span
                                    className={`inline-block h-2.5 w-2.5 transform rounded-full bg-white shadow-xs transition-transform ${
                                      product.inStock
                                        ? "translate-x-3"
                                        : "translate-x-0.5"
                                    }`}
                                  />
                                </span>
                              )}
                              {product.inStock ? "Available" : "Out of Stock"}
                            </button>
                          </div>

                          <h3 className="mt-1.5 font-serif text-lg font-semibold text-charcoal truncate">
                            {product.name}
                          </h3>
                          <p className="mt-1 text-xs text-taupe line-clamp-2">
                            {product.description}
                          </p>
                        </div>

                        <div className="mt-3 pt-3 border-t border-sand/60 flex flex-wrap items-center justify-between gap-3">
                          <span className="font-serif text-lg font-semibold text-rose-deep">
                            {formatPkr(product.price)}
                          </span>

                          <div className="flex items-center gap-2">
                            <Link
                              href={`/products/${product.slug}`}
                              className="inline-flex items-center gap-1 rounded-full border border-sand px-3 py-1.5 text-xs font-medium text-charcoal hover:border-charcoal"
                            >
                              View
                              <ExternalLink className="h-3 w-3" />
                            </Link>

                            <button
                              type="button"
                              onClick={() => startEditing(product)}
                              className="inline-flex items-center gap-1 rounded-full border border-sand bg-cream/60 px-3 py-1.5 text-xs font-medium text-charcoal hover:border-rose-gold hover:text-rose-gold cursor-pointer"
                            >
                              <Pencil className="h-3 w-3" />
                              Edit
                            </button>

                            <button
                              type="button"
                              disabled={deletingId === product.id}
                              onClick={() => handleDeleteProduct(product)}
                              className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100 disabled:opacity-50 cursor-pointer"
                            >
                              {deletingId === product.id ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <Trash2 className="h-3 w-3" />
                              )}
                              Delete
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: ORDERS OVERVIEW */}
        {activeTab === "orders" && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-serif text-2xl font-semibold text-maroon">
                  Customer Orders
                </h2>
                <p className="text-sm text-muted">
                  Review delivery details, gift card notes, and update order
                  progress in real time.
                </p>
              </div>
              <button
                type="button"
                disabled={isRefreshingOrders}
                onClick={() => void refreshOrders()}
                className="inline-flex items-center gap-2 rounded-full border border-maroon bg-transparent px-4 py-2 text-xs sm:text-sm font-semibold text-maroon transition-colors hover:bg-maroon hover:text-beige disabled:opacity-60 cursor-pointer"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${
                    isRefreshingOrders ? "animate-spin" : ""
                  }`}
                />
                {isRefreshingOrders ? "Refreshing..." : "Refresh Orders"}
              </button>
            </div>

            {orders.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-sand bg-card p-14 text-center">
                <ClipboardList className="mx-auto h-10 w-10 text-rose-gold/70" />
                <h3 className="mt-4 font-serif text-xl font-semibold text-charcoal">
                  No customer orders yet
                </h3>
                <p className="mt-2 text-sm text-taupe max-w-md mx-auto">
                  When customers place orders for your gift baskets, they will
                  appear here with full delivery details, custom basket notes,
                  and status controls.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {orders.map((order) => {
                  const paymentMeta = resolveOrderPaymentMeta(order);
                  const canMarkPaid =
                    paymentMeta.paymentStatus === "PENDING_VERIFICATION" &&
                    order.status !== "CANCELLED";

                  return (
                  <div
                    key={order.id}
                    className="rounded-2xl border border-sand bg-card p-5 sm:p-6 shadow-xs space-y-4"
                  >
                    {/* Top Row: Order Number, Date, Total & Status Dropdown */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-sand/70">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-serif text-lg font-semibold text-charcoal">
                            Order #{order.orderNumber}
                          </span>
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                              STATUS_BADGE_STYLES[order.status]
                            }`}
                          >
                            {order.status}
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-full border border-border-beige bg-beige-light px-2.5 py-0.5 text-[11px] font-medium text-ink">
                            {paymentMeta.isOnlinePayment ? (
                              <Building2 className="h-3 w-3 text-gold" />
                            ) : (
                              <Banknote className="h-3 w-3 text-gold" />
                            )}
                            {paymentMeta.paymentMethodLabel}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                              PAYMENT_STATUS_BADGE_STYLES[
                                paymentMeta.paymentStatus
                              ]
                            }`}
                          >
                            {paymentMeta.paymentStatus ===
                            "PENDING_VERIFICATION" ? (
                              <Clock className="h-3 w-3" />
                            ) : paymentMeta.paymentStatus === "PAID" ? (
                              <CheckCircle2 className="h-3 w-3" />
                            ) : null}
                            {PAYMENT_STATUS_LABELS[paymentMeta.paymentStatus]}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-taupe">
                          Placed on {formatDateTime(order.createdAt)}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <div className="text-left sm:text-right mr-2">
                          <span className="block text-[11px] uppercase tracking-wider text-taupe">
                            Order Total
                          </span>
                          <span className="font-serif text-xl font-semibold text-rose-deep">
                            {formatPkr(order.totalAmount)}
                          </span>
                        </div>

                        {canMarkPaid && (
                          <button
                            type="button"
                            disabled={updatingOrderId === order.id}
                            onClick={() => handleMarkOrderPaid(order.id)}
                            className="inline-flex items-center gap-1.5 rounded-full bg-emerald-700 px-4 py-2 text-xs sm:text-sm font-semibold text-white shadow-xs transition-colors hover:bg-emerald-800 disabled:opacity-60 cursor-pointer"
                          >
                            <CheckCircle2 className="h-4 w-4" />
                            Mark as Paid / Verified
                          </button>
                        )}

                        <div className="flex items-center gap-2">
                          <label
                            htmlFor={`status-${order.id}`}
                            className="sr-only"
                          >
                            Order status
                          </label>
                          <select
                            id={`status-${order.id}`}
                            value={order.status}
                            disabled={updatingOrderId === order.id}
                            onChange={(e) =>
                              handleOrderStatusChange(
                                order.id,
                                e.target.value as OrderStatus
                              )
                            }
                            className="rounded-full border border-sand bg-cream px-4 py-2 text-xs sm:text-sm font-semibold text-charcoal focus:border-rose-gold focus:outline-none focus:ring-2 focus:ring-rose-gold/20 disabled:opacity-60 cursor-pointer"
                          >
                            {ORDER_STATUSES.map((status) => (
                              <option key={status} value={status}>
                                {status}
                              </option>
                            ))}
                          </select>
                          {updatingOrderId === order.id && (
                            <Loader2 className="h-4 w-4 animate-spin text-rose-gold" />
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Customer & Shipping Info */}
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 text-sm">
                      <div className="rounded-xl bg-cream/60 p-4 border border-sand/60 space-y-1">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-taupe">
                          Customer &amp; Delivery
                        </span>
                        <p className="font-semibold text-charcoal">
                          {order.customerName}
                        </p>
                        <p className="text-xs text-taupe">
                          {order.customerEmail}
                          {order.customerPhone ? ` · ${order.customerPhone}` : ""}
                        </p>
                        <p className="text-xs text-charcoal/90 pt-1 whitespace-pre-line">
                          {order.shippingAddress}
                        </p>
                        {order.giftNote && (
                          <p className="mt-2 rounded-lg bg-blush/50 px-3 py-2 text-xs text-rose-deep italic">
                            Gift Note: &ldquo;{order.giftNote}&rdquo;
                          </p>
                        )}
                        {(order.transactionId || order.paymentProofUrl) && (
                          <div className="mt-2.5 rounded-lg border border-gold/40 bg-beige-light p-3 space-y-2 text-xs">
                            <span className="block text-[10px] font-semibold uppercase tracking-wider text-maroon">
                              Online Payment Proof
                            </span>
                            {order.transactionId && (
                              <p className="text-ink">
                                <strong>Transaction ID / Ref #:</strong>{" "}
                                <span className="font-mono">
                                  {order.transactionId}
                                </span>
                              </p>
                            )}
                            {order.paymentProofUrl && (
                              <div className="flex items-center gap-3 pt-0.5">
                                <a
                                  href={order.paymentProofUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-border-beige bg-card"
                                >
                                  <Image
                                    src={order.paymentProofUrl}
                                    alt={`Payment proof for order #${order.orderNumber}`}
                                    fill
                                    unoptimized
                                    className="object-cover"
                                  />
                                </a>
                                <a
                                  href={order.paymentProofUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 font-semibold text-maroon underline underline-offset-4 hover:text-maroon-dark"
                                >
                                  Open Full Screenshot
                                  <ExternalLink className="h-3.5 w-3.5" />
                                </a>
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Ordered Items */}
                      <div className="rounded-xl bg-cream/60 p-4 border border-sand/60 space-y-2.5">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-taupe">
                          Items ({order.items.length})
                        </span>
                        <ul className="space-y-2">
                          {order.items.map((item) => {
                            const customLines = renderCustomConfigSummary(
                              item.customConfig
                            );
                            return (
                              <li
                                key={item.id}
                                className="border-b border-sand/50 last:border-0 pb-2 last:pb-0"
                              >
                                <div className="flex items-center justify-between gap-2 text-xs sm:text-sm">
                                  <span className="font-medium text-charcoal">
                                    {item.quantity} &times; {item.productName}
                                  </span>
                                  <span className="font-semibold text-charcoal shrink-0">
                                    {formatPkr(item.totalPrice)}
                                  </span>
                                </div>
                                {customLines.length > 0 && (
                                  <div className="mt-1 space-y-0.5 text-[11px] text-taupe">
                                    {customLines.map((line, i) => (
                                      <p key={i}>&bull; {line}</p>
                                    ))}
                                  </div>
                                )}
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    </div>
                  </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: CUSTOMER REVIEWS */}
        {activeTab === "reviews" && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-serif text-2xl font-semibold text-maroon">
                  Customer Reviews
                </h2>
                <p className="text-sm text-muted">
                  Website and shopping experience feedback submitted by Aish
                  Basketa customers.
                </p>
              </div>
              <button
                type="button"
                disabled={isRefreshingReviews}
                onClick={() => void refreshReviews()}
                className="inline-flex items-center gap-2 rounded-full border border-maroon bg-transparent px-4 py-2 text-xs sm:text-sm font-semibold text-maroon transition-colors hover:bg-maroon hover:text-beige disabled:opacity-60 cursor-pointer"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${
                    isRefreshingReviews ? "animate-spin" : ""
                  }`}
                />
                {isRefreshingReviews ? "Refreshing..." : "Refresh Reviews"}
              </button>
            </div>

            {/* Summary Strip */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-border-beige bg-card p-5">
                <span className="text-xs font-semibold uppercase tracking-wider text-taupe">
                  Total Reviews
                </span>
                <p className="mt-2 font-serif text-3xl font-semibold text-charcoal">
                  {reviews.length}
                </p>
              </div>
              <div className="rounded-2xl border border-border-beige bg-card p-5">
                <span className="text-xs font-semibold uppercase tracking-wider text-taupe">
                  Average Rating
                </span>
                <div className="mt-2 flex items-center gap-3">
                  <span className="font-serif text-3xl font-semibold text-charcoal">
                    {reviews.length > 0 ? averageRating.toFixed(1) : "—"}
                  </span>
                  <div className="flex items-center gap-0.5">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        className={`h-4 w-4 ${
                          star <= Math.round(averageRating)
                            ? "fill-champagne text-champagne"
                            : "text-sand"
                        }`}
                      />
                    ))}
                  </div>
                  {reviews.length > 0 && (
                    <span className="text-xs text-taupe">out of 5.0</span>
                  )}
                </div>
              </div>
            </div>

            {/* Reviews List */}
            {reviews.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-sand bg-card p-14 text-center">
                <Star className="mx-auto h-10 w-10 text-champagne/70" />
                <h3 className="mt-4 font-serif text-xl font-semibold text-charcoal">
                  No customer reviews yet
                </h3>
                <p className="mt-2 text-sm text-taupe max-w-md mx-auto">
                  When logged-in customers share their shopping experience on
                  Aish Basketa, their star ratings and comments will appear
                  here.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {reviews.map((review) => (
                  <article
                    key={review.id}
                    className="rounded-2xl border border-sand bg-card p-5 sm:p-6 shadow-xs space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-sand/60">
                      <div>
                        <h3 className="font-serif text-lg font-semibold text-charcoal">
                          {review.customerName}
                        </h3>
                        {review.customerEmail && (
                          <p className="text-xs text-taupe">
                            {review.customerEmail}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-3">
                        <div
                          className="inline-flex items-center gap-0.5 rounded-full bg-amber-50/80 border border-champagne/30 px-3 py-1"
                          aria-label={`${review.rating} out of 5 stars`}
                        >
                          {[1, 2, 3, 4, 5].map((star) => (
                            <Star
                              key={star}
                              className={`h-3.5 w-3.5 ${
                                star <= review.rating
                                  ? "fill-champagne text-champagne"
                                  : "text-sand"
                              }`}
                            />
                          ))}
                          <span className="ml-1.5 text-xs font-semibold text-charcoal">
                            {review.rating}/5
                          </span>
                        </div>
                        <span className="text-xs text-taupe">
                          {formatDateTime(review.createdAt)}
                        </span>
                      </div>
                    </div>

                    <p className="whitespace-pre-line text-sm leading-relaxed text-charcoal/90">
                      {review.message}
                    </p>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
