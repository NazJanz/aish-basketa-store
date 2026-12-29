"use client";

import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  ArrowLeft,
  ArrowRight,
  Banknote,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  Gift,
  ImagePlus,
  Loader2,
  Minus,
  Plus,
  ShoppingBag,
  Sparkles,
  Trash2,
  Truck,
  X,
} from "lucide-react";
import { useCart } from "@/components/CartContext";
import { ProductImage } from "@/components/ProductImage";
import { formatPkr } from "@/lib/format";
import {
  calculateShippingPkr,
  FLAT_DELIVERY_CHARGE_PKR,
  PAKISTAN_CITIES,
  parseItemCustomConfig,
  type PaymentMethod,
} from "@/lib/orders";

const PAYMENT_ACCOUNT_TITLE =
  process.env.NEXT_PUBLIC_PAYMENT_ACCOUNT_TITLE || "Aish Basketa";
const PAYMENT_BANK_NAME =
  process.env.NEXT_PUBLIC_PAYMENT_BANK_NAME || "Raast / JazzCash / EasyPaisa";
const PAYMENT_ACCOUNT_NUMBER =
  process.env.NEXT_PUBLIC_PAYMENT_ACCOUNT_NUMBER || "03311278528";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface CheckoutFieldErrors {
  customerName?: string;
  phone?: string;
  customerEmail?: string;
  city?: string;
  address?: string;
  transactionId?: string;
  paymentProof?: string;
}

export default function CartPage() {
  const router = useRouter();
  const { data: session } = useSession();
  const { items, isLoading, isUpdating, updateQuantity, removeItem, clearCart } =
    useCart();

  // Checkout Form State (pre-fills from session without effect setState)
  const [nameInput, setNameInput] = useState<string | null>(null);
  const [emailInput, setEmailInput] = useState<string | null>(null);
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState<string>(PAKISTAN_CITIES[0]);
  const [customCity, setCustomCity] = useState("");
  const [address, setAddress] = useState("");
  const [orderNotes, setOrderNotes] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("COD");
  const [transactionId, setTransactionId] = useState("");
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [proofPreviewUrl, setProofPreviewUrl] = useState<string | null>(null);
  const [copiedAccount, setCopiedAccount] = useState(false);
  const proofInputRef = useRef<HTMLInputElement | null>(null);

  const [isPlacingOrder, setIsPlacingOrder] = useState(false);
  const [isUploadingProof, setIsUploadingProof] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<CheckoutFieldErrors>({});

  const clearFieldError = (field: keyof CheckoutFieldErrors) => {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
    if (error) setError(null);
  };

  useEffect(() => {
    return () => {
      if (proofPreviewUrl) {
        URL.revokeObjectURL(proofPreviewUrl);
      }
    };
  }, [proofPreviewUrl]);

  const handleCopyAccountNumber = async () => {
    try {
      await navigator.clipboard.writeText(PAYMENT_ACCOUNT_NUMBER);
      setCopiedAccount(true);
      window.setTimeout(() => setCopiedAccount(false), 2000);
    } catch {
      setError("Could not copy account number automatically. Please copy it manually.");
    }
  };

  const handleProofFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setError("Please select a valid image file for the payment screenshot.");
      e.target.value = "";
      return;
    }

    if (file.size > 8 * 1024 * 1024) {
      setError("Payment screenshot must be 8MB or smaller.");
      e.target.value = "";
      return;
    }

    setError(null);
    clearFieldError("paymentProof");
    if (proofPreviewUrl) {
      URL.revokeObjectURL(proofPreviewUrl);
    }
    setProofFile(file);
    setProofPreviewUrl(URL.createObjectURL(file));
  };

  const handleRemoveProof = () => {
    if (proofPreviewUrl) {
      URL.revokeObjectURL(proofPreviewUrl);
    }
    setProofFile(null);
    setProofPreviewUrl(null);
    if (proofInputRef.current) {
      proofInputRef.current.value = "";
    }
  };

  const customerName = nameInput ?? session?.user?.name ?? "";
  const customerEmail = emailInput ?? session?.user?.email ?? "";

  const subtotal = items.reduce(
    (sum, item) => sum + item.unitPrice * item.quantity,
    0
  );
  const shippingCost = calculateShippingPkr(subtotal);
  const totalAmount = subtotal + shippingCost;
  const isOnlinePaymentMissingProof =
    paymentMethod === "RAAST_BANK" && (!transactionId.trim() || !proofFile);

  const handlePlaceOrder = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    if (items.length === 0) {
      setError("Your cart is empty.");
      return;
    }

    const trimmedName = customerName.trim();
    const trimmedPhone = phone.trim();
    const trimmedEmail = customerEmail.trim();
    const finalCity = city === "__other__" ? customCity.trim() : city.trim();
    const trimmedAddress = address.trim();

    const nextFieldErrors: CheckoutFieldErrors = {};

    if (!trimmedName) {
      nextFieldErrors.customerName = "Full Name is required.";
    }
    if (!trimmedPhone) {
      nextFieldErrors.phone = "Phone / WhatsApp number is required.";
    }
    if (!trimmedEmail) {
      nextFieldErrors.customerEmail = "Email Address is required.";
    } else if (!EMAIL_REGEX.test(trimmedEmail)) {
      nextFieldErrors.customerEmail = "Please enter a valid email address.";
    }
    if (!finalCity) {
      nextFieldErrors.city = "Delivery City is required.";
    }
    if (!trimmedAddress) {
      nextFieldErrors.address = "Full Delivery Address is required.";
    }

    if (paymentMethod === "RAAST_BANK") {
      if (!transactionId.trim()) {
        nextFieldErrors.transactionId =
          "Transaction ID / Ref # is required for Raast / Bank Transfer.";
      }
      if (!proofFile) {
        nextFieldErrors.paymentProof =
          "Payment screenshot is required for Raast / Bank Transfer.";
      }
    }

    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      const firstError = Object.values(nextFieldErrors)[0];
      setError(
        Object.keys(nextFieldErrors).length > 1
          ? "Please complete all required delivery, contact, and payment fields highlighted below."
          : firstError || "Please fill in all required fields."
      );
      return;
    }

    setFieldErrors({});
    setIsPlacingOrder(true);

    try {
      let uploadedProofUrl: string | undefined;

      if (paymentMethod === "RAAST_BANK" && proofFile) {
        setIsUploadingProof(true);
        const uploadForm = new FormData();
        uploadForm.append("image", proofFile);

        const uploadRes = await fetch("/api/payment-proof", {
          method: "POST",
          body: uploadForm,
        });
        const uploadData = (await uploadRes.json()) as {
          url?: string;
          error?: string;
        };
        setIsUploadingProof(false);

        if (!uploadRes.ok || !uploadData.url) {
          setError(
            uploadData.error ||
              "Could not upload payment screenshot. Please try again."
          );
          return;
        }
        uploadedProofUrl = uploadData.url;
      }

      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName: customerName.trim(),
          customerEmail: customerEmail.trim(),
          customerPhone: phone.trim(),
          city: finalCity,
          address: address.trim(),
          orderNotes: orderNotes.trim() || undefined,
          paymentMethod,
          transactionId:
            paymentMethod === "RAAST_BANK" && transactionId.trim()
              ? transactionId.trim()
              : undefined,
          paymentProofUrl:
            paymentMethod === "RAAST_BANK" ? uploadedProofUrl : undefined,
          items: items.map((item) => ({
            productId: item.productId,
            quantity: item.quantity,
            customConfig: item.customConfig ?? null,
          })),
        }),
      });

      const data = (await res.json()) as {
        order?: { orderNumber: string };
        error?: string;
      };

      if (!res.ok || !data.order) {
        setError(data.error || "Could not place your order. Please try again.");
        return;
      }

      await clearCart();
      router.push(
        `/orders?placed=true&order=${encodeURIComponent(data.order.orderNumber)}`
      );
      router.refresh();
    } catch {
      setError("A network error occurred while placing your order.");
    } finally {
      setIsUploadingProof(false);
      setIsPlacingOrder(false);
    }
  };

  return (
    <div className="min-h-[80vh]">
      {/* Page Header — Alternating Light Beige */}
      <section className="bg-beige-light/90">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
          <Link
            href="/products"
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-maroon hover:text-maroon-dark transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            Continue Shopping
          </Link>
          <h1 className="mt-3 font-serif text-3xl sm:text-4xl font-semibold text-maroon">
            Your Gift Basket Cart &amp; Checkout
          </h1>
          <p className="mt-2 text-sm text-muted">
            Review your customized hampers, confirm delivery details, and pay
            via Cash on Delivery or Raast / Bank Transfer.
          </p>
        </div>
        <div className="section-divider" />
      </section>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
        {isLoading ? (
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="lg:col-span-7 space-y-4">
              {Array.from({ length: 2 }).map((_, i) => (
                <div
                  key={i}
                  className="h-44 animate-pulse rounded-3xl border border-border-beige bg-card"
                />
              ))}
            </div>
            <div className="lg:col-span-5 h-[520px] animate-pulse rounded-3xl border border-border-beige bg-card" />
          </div>
        ) : items.length === 0 ? (
          <div className="mx-auto max-w-xl rounded-3xl border border-dashed border-border-beige bg-card p-12 sm:p-16 text-center shadow-xs">
            <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-maroon-tint text-maroon border border-maroon/25">
              <ShoppingBag className="h-8 w-8" />
            </span>
            <h2 className="mt-6 font-serif text-2xl sm:text-3xl font-semibold text-ink">
              Your Basket Cart is Empty
            </h2>
            <p className="mt-2.5 text-sm sm:text-base text-muted">
              Explore our handmade Pakistani gift hampers, floral bouquets, and
              customized keepsake boxes to start gifting.
            </p>
            <Link
              href="/products"
              className="mt-7 inline-flex items-center gap-2 rounded-full bg-maroon px-7 py-3.5 text-sm font-semibold text-beige shadow-xs transition-colors hover:bg-maroon-dark"
            >
              Shop All Baskets
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
            {/* LEFT COLUMN: Cart Items */}
            <div className="lg:col-span-7 space-y-5">
              {/* Flat Delivery Charges Notice */}
              <div className="flex items-center gap-3 rounded-2xl border border-border-beige bg-card px-5 py-3.5 text-xs sm:text-sm text-ink">
                <Truck className="h-4 w-4 text-gold shrink-0" />
                <span>
                  Flat nationwide delivery across Pakistan:{" "}
                  <strong>
                    Delivery Charges: {formatPkr(FLAT_DELIVERY_CHARGE_PKR)}
                  </strong>
                </span>
              </div>

              {items.map((item) => {
                const parsed = parseItemCustomConfig(item.customConfig);
                const addOnsTotal = parsed.addOns.reduce(
                  (sum, a) => sum + a.pricePkr,
                  0
                );
                const displayBasePrice =
                  typeof item.basePrice === "number"
                    ? item.basePrice
                    : Math.max(0, item.unitPrice - addOnsTotal);
                const lineSubtotal = item.unitPrice * item.quantity;

                return (
                  <article
                    key={item.id}
                    className="flex flex-col sm:flex-row gap-5 rounded-3xl border border-border-beige bg-card p-5 sm:p-6 shadow-xs"
                  >
                    {/* Product Thumbnail */}
                    <Link
                      href={`/products/${item.slug}`}
                      className="relative h-44 sm:h-36 sm:w-36 w-full shrink-0 overflow-hidden rounded-2xl border border-border-beige bg-beige-light"
                    >
                      <ProductImage
                        src={item.imageUrl}
                        alt={item.productName}
                        sizes="180px"
                        className="object-cover transition-transform duration-300 hover:scale-105"
                      />
                    </Link>

                    {/* Details */}
                    <div className="flex flex-1 flex-col justify-between min-w-0">
                      <div>
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <Link
                              href={`/products/${item.slug}`}
                              className="font-serif text-lg sm:text-xl font-semibold text-ink hover:text-maroon transition-colors"
                            >
                              {item.productName}
                            </Link>
                            <p className="mt-0.5 text-xs text-muted">
                              Base Price: {formatPkr(displayBasePrice)}
                            </p>
                          </div>

                          <button
                            type="button"
                            disabled={isUpdating || isPlacingOrder}
                            onClick={() => void removeItem(item.id)}
                            aria-label={`Remove ${item.productName} from cart`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border-beige text-muted transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700 disabled:opacity-40 cursor-pointer shrink-0"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>

                        {/* Customizations Summary */}
                        {(parsed.colourTheme ||
                          parsed.otherSelections.length > 0 ||
                          parsed.addOns.length > 0 ||
                          parsed.giftMessage) && (
                          <div className="mt-3 space-y-2 rounded-2xl bg-beige-light/80 border border-border-beige p-3.5 text-xs">
                            <div className="flex flex-wrap gap-1.5">
                              {parsed.colourTheme && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-maroon-tint px-2.5 py-1 font-medium text-maroon border border-maroon/20">
                                  <Sparkles className="h-3 w-3" />
                                  Colour Theme: {parsed.colourTheme}
                                </span>
                              )}

                              {parsed.otherSelections.map((sel) => (
                                <span
                                  key={sel.label}
                                  className="inline-flex items-center rounded-full bg-card px-2.5 py-1 font-medium text-ink border border-border-beige"
                                >
                                  {sel.label}: {sel.value}
                                </span>
                              ))}

                              {parsed.addOns.map((addOn) => (
                                <span
                                  key={addOn.name}
                                  className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 font-semibold text-amber-900 border border-amber-200"
                                >
                                  {addOn.name} (+ {formatPkr(addOn.pricePkr)})
                                </span>
                              ))}
                            </div>

                            {parsed.giftMessage && (
                              <p className="text-muted italic leading-relaxed">
                                <strong className="not-italic text-ink">
                                  Gift Card:
                                </strong>{" "}
                                &ldquo;{parsed.giftMessage}&rdquo;
                              </p>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Quantity Stepper & Item Subtotal */}
                      <div className="mt-4 pt-4 border-t border-border-beige/80 flex flex-wrap items-center justify-between gap-3">
                        <div className="inline-flex items-center rounded-full border border-border-beige bg-beige-light p-1">
                          <button
                            type="button"
                            aria-label="Decrease quantity"
                            disabled={
                              item.quantity <= 1 || isUpdating || isPlacingOrder
                            }
                            onClick={() =>
                              void updateQuantity(item.id, item.quantity - 1)
                            }
                            className="flex h-7 w-7 items-center justify-center rounded-full text-ink hover:bg-card disabled:opacity-40 cursor-pointer"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-9 text-center text-sm font-semibold text-ink">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            aria-label="Increase quantity"
                            disabled={
                              item.quantity >= 50 ||
                              isUpdating ||
                              isPlacingOrder
                            }
                            onClick={() =>
                              void updateQuantity(item.id, item.quantity + 1)
                            }
                            className="flex h-7 w-7 items-center justify-center rounded-full text-ink hover:bg-card disabled:opacity-40 cursor-pointer"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <div className="text-right">
                          <span className="block text-[11px] uppercase tracking-wider text-muted">
                            Item Subtotal
                          </span>
                          <span className="font-serif text-xl font-semibold text-maroon">
                            {formatPkr(lineSubtotal)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* RIGHT COLUMN: Order Summary & Checkout Form */}
            <div className="lg:col-span-5 lg:sticky lg:top-28">
              <form
                onSubmit={handlePlaceOrder}
                noValidate
                className="rounded-3xl border border-border-beige bg-card p-6 sm:p-8 shadow-sm space-y-6"
              >
                <div className="flex items-center justify-between pb-4 border-b border-border-beige/80">
                  <div>
                    <span className="text-xs font-semibold uppercase tracking-[0.2em] text-maroon">
                      Express Checkout
                    </span>
                    <h2 className="mt-1 font-serif text-2xl font-semibold text-ink">
                      Delivery &amp; Payment
                    </h2>
                  </div>
                  <Gift className="h-6 w-6 text-gold" />
                </div>

                {/* Live PKR Totals */}
                <div className="rounded-2xl bg-beige-light/85 border border-border-beige p-4 space-y-2.5 text-sm">
                  <div className="flex items-center justify-between text-muted">
                    <span>
                      Subtotal ({items.reduce((s, i) => s + i.quantity, 0)}{" "}
                      {items.reduce((s, i) => s + i.quantity, 0) === 1
                        ? "basket"
                        : "baskets"}
                      )
                    </span>
                    <span className="font-medium text-ink">
                      {formatPkr(subtotal)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-muted">
                    <span>Delivery Charges</span>
                    <span className="font-medium text-ink">
                      {formatPkr(shippingCost)}
                    </span>
                  </div>
                  <div className="pt-2.5 border-t border-border-beige flex items-baseline justify-between">
                    <span className="font-semibold text-ink">
                      Total Payable
                    </span>
                    <span className="font-serif text-2xl font-semibold text-maroon">
                      {formatPkr(totalAmount)}
                    </span>
                  </div>
                </div>

                {error && (
                  <div
                    role="alert"
                    className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
                  >
                    {error}
                  </div>
                )}

                {/* Customer Contact & Delivery Fields */}
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="checkout-name"
                      className="block text-xs font-semibold uppercase tracking-wider text-taupe"
                    >
                      Full Name <span className="text-maroon">*</span>
                    </label>
                    <input
                      id="checkout-name"
                      type="text"
                      required
                      aria-invalid={Boolean(fieldErrors.customerName)}
                      value={customerName}
                      onChange={(e) => {
                        setNameInput(e.target.value);
                        clearFieldError("customerName");
                      }}
                      placeholder="Ayesha Khan"
                      className={`w-full rounded-xl border bg-cream/40 px-4 py-3 text-sm text-charcoal placeholder:text-taupe/60 focus:bg-card focus:outline-none focus:ring-2 ${
                        fieldErrors.customerName
                          ? "border-red-400 focus:border-red-500 focus:ring-red-200"
                          : "border-sand focus:border-maroon focus:ring-maroon/20"
                      }`}
                    />
                    {fieldErrors.customerName && (
                      <p role="alert" className="text-xs font-medium text-red-700">
                        {fieldErrors.customerName}
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="space-y-1.5">
                      <label
                        htmlFor="checkout-phone"
                        className="block text-xs font-semibold uppercase tracking-wider text-taupe"
                      >
                        Phone / WhatsApp <span className="text-maroon">*</span>
                      </label>
                      <input
                        id="checkout-phone"
                        type="tel"
                        required
                        aria-invalid={Boolean(fieldErrors.phone)}
                        value={phone}
                        onChange={(e) => {
                          setPhone(e.target.value);
                          clearFieldError("phone");
                        }}
                        placeholder="+92 300 1234567"
                        className={`w-full rounded-xl border bg-cream/40 px-4 py-3 text-sm text-charcoal placeholder:text-taupe/60 focus:bg-card focus:outline-none focus:ring-2 ${
                          fieldErrors.phone
                            ? "border-red-400 focus:border-red-500 focus:ring-red-200"
                            : "border-sand focus:border-maroon focus:ring-maroon/20"
                        }`}
                      />
                      {fieldErrors.phone && (
                        <p role="alert" className="text-xs font-medium text-red-700">
                          {fieldErrors.phone}
                        </p>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="checkout-email"
                        className="block text-xs font-semibold uppercase tracking-wider text-taupe"
                      >
                        Email Address <span className="text-maroon">*</span>
                      </label>
                      <input
                        id="checkout-email"
                        type="email"
                        required
                        aria-invalid={Boolean(fieldErrors.customerEmail)}
                        value={customerEmail}
                        onChange={(e) => {
                          setEmailInput(e.target.value);
                          clearFieldError("customerEmail");
                        }}
                        placeholder="you@example.com"
                        className={`w-full rounded-xl border bg-cream/40 px-4 py-3 text-sm text-charcoal placeholder:text-taupe/60 focus:bg-card focus:outline-none focus:ring-2 ${
                          fieldErrors.customerEmail
                            ? "border-red-400 focus:border-red-500 focus:ring-red-200"
                            : "border-sand focus:border-maroon focus:ring-maroon/20"
                        }`}
                      />
                      {fieldErrors.customerEmail && (
                        <p role="alert" className="text-xs font-medium text-red-700">
                          {fieldErrors.customerEmail}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="checkout-city"
                      className="block text-xs font-semibold uppercase tracking-wider text-taupe"
                    >
                      Delivery City <span className="text-maroon">*</span>
                    </label>
                    <select
                      id="checkout-city"
                      required
                      aria-invalid={Boolean(fieldErrors.city)}
                      value={city}
                      onChange={(e) => {
                        setCity(e.target.value);
                        clearFieldError("city");
                      }}
                      className={`w-full rounded-xl border bg-cream/40 px-4 py-3 text-sm text-charcoal focus:bg-card focus:outline-none focus:ring-2 ${
                        fieldErrors.city && city !== "__other__"
                          ? "border-red-400 focus:border-red-500 focus:ring-red-200"
                          : "border-sand focus:border-maroon focus:ring-maroon/20"
                      }`}
                    >
                      {PAKISTAN_CITIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                      <option value="__other__">Other City in Pakistan...</option>
                    </select>
                    {fieldErrors.city && city !== "__other__" && (
                      <p role="alert" className="text-xs font-medium text-red-700">
                        {fieldErrors.city}
                      </p>
                    )}
                  </div>

                  {city === "__other__" && (
                    <div className="space-y-1.5">
                      <label
                        htmlFor="checkout-custom-city"
                        className="block text-xs font-semibold uppercase tracking-wider text-taupe"
                      >
                        Enter Your City <span className="text-maroon">*</span>
                      </label>
                      <input
                        id="checkout-custom-city"
                        type="text"
                        required
                        aria-invalid={Boolean(fieldErrors.city)}
                        value={customCity}
                        onChange={(e) => {
                          setCustomCity(e.target.value);
                          clearFieldError("city");
                        }}
                        placeholder="e.g., Abbottabad, Sargodha, Mirpur..."
                        className={`w-full rounded-xl border bg-cream/40 px-4 py-3 text-sm text-charcoal placeholder:text-taupe/60 focus:bg-card focus:outline-none focus:ring-2 ${
                          fieldErrors.city
                            ? "border-red-400 focus:border-red-500 focus:ring-red-200"
                            : "border-sand focus:border-maroon focus:ring-maroon/20"
                        }`}
                      />
                      {fieldErrors.city && (
                        <p role="alert" className="text-xs font-medium text-red-700">
                          {fieldErrors.city}
                        </p>
                      )}
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <label
                      htmlFor="checkout-address"
                      className="block text-xs font-semibold uppercase tracking-wider text-taupe"
                    >
                      Full Delivery Address <span className="text-maroon">*</span>
                    </label>
                    <textarea
                      id="checkout-address"
                      rows={3}
                      required
                      aria-invalid={Boolean(fieldErrors.address)}
                      value={address}
                      onChange={(e) => {
                        setAddress(e.target.value);
                        clearFieldError("address");
                      }}
                      placeholder="House / Flat #, Street, Block / Sector, Nearby Landmark"
                      className={`w-full rounded-xl border bg-cream/40 px-4 py-3 text-sm text-charcoal placeholder:text-taupe/60 focus:bg-card focus:outline-none focus:ring-2 ${
                        fieldErrors.address
                          ? "border-red-400 focus:border-red-500 focus:ring-red-200"
                          : "border-sand focus:border-maroon focus:ring-maroon/20"
                      }`}
                    />
                    {fieldErrors.address && (
                      <p role="alert" className="text-xs font-medium text-red-700">
                        {fieldErrors.address}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="checkout-notes"
                      className="block text-xs font-semibold uppercase tracking-wider text-taupe"
                    >
                      Order Notes{" "}
                      <span className="normal-case font-normal">(optional)</span>
                    </label>
                    <textarea
                      id="checkout-notes"
                      rows={2}
                      value={orderNotes}
                      onChange={(e) => setOrderNotes(e.target.value)}
                      placeholder="Preferred delivery date, surprise instructions, or call-before-delivery note..."
                      className="w-full rounded-xl border border-sand bg-cream/40 px-4 py-2.5 text-sm text-charcoal placeholder:text-taupe/60 focus:border-maroon focus:bg-card focus:outline-none focus:ring-2 focus:ring-maroon/20"
                    />
                  </div>
                </div>

                {/* Payment Method Selector */}
                <div className="space-y-2.5">
                  <span className="block text-xs font-semibold uppercase tracking-wider text-taupe">
                    Payment Method *
                  </span>

                  <div className="grid grid-cols-1 gap-2.5">
                    <label
                      className={`flex items-start gap-3 rounded-2xl border p-4 cursor-pointer transition-colors ${
                        paymentMethod === "COD"
                          ? "border-rose-gold bg-blush/50"
                          : "border-sand bg-cream/40 hover:border-rose-gold/50"
                      }`}
                    >
                      <input
                        type="radio"
                        name="paymentMethod"
                        value="COD"
                        checked={paymentMethod === "COD"}
                        onChange={() => setPaymentMethod("COD")}
                        className="mt-1 h-4 w-4 accent-rose-gold"
                      />
                      <div className="flex-1">
                        <span className="flex items-center gap-2 text-sm font-semibold text-charcoal">
                          <Banknote className="h-4 w-4 text-champagne" />
                          Cash on Delivery (COD)
                        </span>
                        <p className="mt-0.5 text-xs text-taupe">
                          Pay in cash when your handmade gift basket arrives at
                          your doorstep.
                        </p>
                      </div>
                    </label>

                    <label
                      className={`flex items-start gap-3 rounded-2xl border p-4 cursor-pointer transition-colors ${
                        paymentMethod === "RAAST_BANK"
                          ? "border-rose-gold bg-blush/50"
                          : "border-sand bg-cream/40 hover:border-rose-gold/50"
                      }`}
                    >
                      <input
                        type="radio"
                        name="paymentMethod"
                        value="RAAST_BANK"
                        checked={paymentMethod === "RAAST_BANK"}
                        onChange={() => setPaymentMethod("RAAST_BANK")}
                        className="mt-1 h-4 w-4 accent-rose-gold"
                      />
                      <div className="flex-1">
                        <span className="flex items-center gap-2 text-sm font-semibold text-charcoal">
                          <Building2 className="h-4 w-4 text-champagne" />
                          Raast / Bank Transfer
                        </span>
                        <p className="mt-0.5 text-xs text-taupe">
                          Ideal for surprise gifts sent directly to someone else
                          across Pakistan.
                        </p>
                      </div>
                    </label>
                  </div>

                  {/* Raast / Bank Transfer Instructions */}
                  {paymentMethod === "RAAST_BANK" && (
                    <div className="rounded-2xl border border-gold/45 bg-beige-light p-4 text-xs text-ink space-y-3">
                      <div className="space-y-1.5">
                        <p className="font-semibold text-ink flex items-center gap-1.5">
                          <CheckCircle2 className="h-4 w-4 text-gold" />
                          Pakistani Raast / Bank Transfer Instructions
                        </p>
                        <p className="text-muted">
                          Transfer{" "}
                          <strong className="text-ink">
                            {formatPkr(totalAmount)}
                          </strong>{" "}
                          to the account below, then enter your{" "}
                          <strong className="text-ink">
                            Transaction ID / Ref #
                          </strong>{" "}
                          and upload your{" "}
                          <strong className="text-ink">
                            transfer screenshot
                          </strong>{" "}
                          (both required) before placing your online order:
                        </p>
                      </div>

                      <div className="rounded-xl bg-card border border-border-beige p-3.5 space-y-2 text-[11px] sm:text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-muted">Account Title</span>
                          <strong className="text-ink text-right">
                            {PAYMENT_ACCOUNT_TITLE}
                          </strong>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-muted">Bank / Wallet</span>
                          <strong className="text-ink text-right">
                            {PAYMENT_BANK_NAME}
                          </strong>
                        </div>
                        <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-border-beige/70">
                          <div>
                            <span className="block text-muted">
                              Account / Raast Number
                            </span>
                            <strong className="font-mono text-sm text-maroon tracking-wide">
                              {PAYMENT_ACCOUNT_NUMBER}
                            </strong>
                          </div>
                          <button
                            type="button"
                            onClick={handleCopyAccountNumber}
                            className="inline-flex items-center gap-1.5 rounded-full border border-maroon bg-transparent px-3 py-1.5 text-[11px] font-semibold text-maroon transition-colors hover:bg-maroon hover:text-beige cursor-pointer shrink-0"
                          >
                            {copiedAccount ? (
                              <>
                                <Check className="h-3.5 w-3.5" />
                                Copied
                              </>
                            ) : (
                              <>
                                <Copy className="h-3.5 w-3.5" />
                                Copy
                              </>
                            )}
                          </button>
                        </div>
                      </div>

                      {/* Required Transaction ID */}
                      <div className="space-y-1">
                        <label
                          htmlFor="checkout-transaction-id"
                          className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-maroon"
                        >
                          <span>Transaction ID / Ref # *</span>
                          <span className="normal-case text-[10px] font-semibold text-maroon/80">
                            Required
                          </span>
                        </label>
                        <input
                          id="checkout-transaction-id"
                          type="text"
                          required={paymentMethod === "RAAST_BANK"}
                          aria-invalid={Boolean(fieldErrors.transactionId)}
                          maxLength={120}
                          value={transactionId}
                          onChange={(e) => {
                            setTransactionId(e.target.value);
                            clearFieldError("transactionId");
                          }}
                          placeholder="e.g., RAAST-98451234 or TID #..."
                          className={`w-full rounded-xl border bg-card px-3.5 py-2.5 text-xs sm:text-sm text-ink placeholder:text-muted/60 focus:outline-none focus:ring-2 ${
                            fieldErrors.transactionId
                              ? "border-red-400 focus:border-red-500 focus:ring-red-200"
                              : "border-border-beige focus:border-maroon focus:ring-maroon/20"
                          }`}
                        />
                        {fieldErrors.transactionId && (
                          <p role="alert" className="text-xs font-medium text-red-700">
                            {fieldErrors.transactionId}
                          </p>
                        )}
                      </div>

                      {/* Required Payment Screenshot Upload */}
                      <div className="space-y-1.5">
                        <label
                          htmlFor="checkout-payment-proof"
                          className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-maroon"
                        >
                          <span>Payment Screenshot *</span>
                          <span className="normal-case text-[10px] font-semibold text-maroon/80">
                            Required
                          </span>
                        </label>

                        {proofPreviewUrl ? (
                          <div className="flex items-center gap-3 rounded-xl border border-border-beige bg-card p-2.5">
                            <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-border-beige bg-beige-light">
                              <Image
                                src={proofPreviewUrl}
                                alt="Payment screenshot preview"
                                fill
                                unoptimized
                                className="object-cover"
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-xs font-semibold text-ink">
                                {proofFile?.name || "Payment screenshot"}
                              </p>
                              <p className="text-[11px] text-emerald-700 font-medium">
                                Attached &amp; ready for verification
                              </p>
                            </div>
                            <button
                              type="button"
                              aria-label="Remove payment screenshot"
                              onClick={handleRemoveProof}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-border-beige text-muted transition-colors hover:border-red-300 hover:bg-red-50 hover:text-red-700 cursor-pointer shrink-0"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : (
                          <label
                            htmlFor="checkout-payment-proof"
                            className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-maroon/55 bg-card/85 px-4 py-3 text-xs font-semibold text-maroon transition-colors hover:bg-maroon-tint/40 cursor-pointer"
                          >
                            <ImagePlus className="h-4 w-4 text-gold" />
                            <span>
                              Upload Transfer Screenshot (JPG / PNG) *
                            </span>
                          </label>
                        )}

                        <input
                          ref={proofInputRef}
                          id="checkout-payment-proof"
                          type="file"
                          accept="image/*"
                          onChange={handleProofFileChange}
                          className="sr-only"
                        />
                        {fieldErrors.paymentProof && (
                          <p role="alert" className="text-xs font-medium text-red-700">
                            {fieldErrors.paymentProof}
                          </p>
                        )}
                      </div>

                      <p className="text-[11px] text-muted">
                        Your online order stays <strong>PENDING</strong> until
                        our team verifies your transfer and marks it{" "}
                        <strong>CONFIRMED</strong>.
                      </p>
                    </div>
                  )}
                </div>

                {isOnlinePaymentMissingProof && (
                  <p className="rounded-xl border border-amber-300/80 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900">
                    Please enter your <strong>Transaction ID / Ref #</strong>{" "}
                    and upload your <strong>Payment Screenshot</strong> above to
                    place an online order.
                  </p>
                )}

                {/* Submit Button */}
                <button
                  type="submit"
                  disabled={
                    isPlacingOrder || isUpdating || isOnlinePaymentMissingProof
                  }
                  className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-maroon px-6 py-4 text-sm sm:text-base font-semibold text-beige shadow-sm transition-colors hover:bg-maroon-dark disabled:opacity-55 disabled:cursor-not-allowed cursor-pointer"
                >
                  {isPlacingOrder ? (
                    <>
                      <Loader2 className="h-5 w-5 animate-spin" />
                      {isUploadingProof
                        ? "Uploading Payment Proof..."
                        : "Placing Your Order..."}
                    </>
                  ) : (
                    <>
                      Place Order &middot; {formatPkr(totalAmount)}
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
