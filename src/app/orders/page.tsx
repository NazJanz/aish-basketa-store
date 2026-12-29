import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { getServerSession } from "next-auth";
import { Role } from "@prisma/client";
import {
  ArrowRight,
  Banknote,
  Building2,
  CheckCircle2,
  ClipboardList,
  Clock,
  MapPin,
  Package,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatPkr } from "@/lib/format";
import {
  ORDER_STATUS_BADGE_STYLES,
  PAYMENT_ACCOUNT_NUMBER,
  PAYMENT_ACCOUNT_TITLE,
  PAYMENT_BANK_NAME,
  PAYMENT_STATUS_BADGE_STYLES,
  PAYMENT_STATUS_LABELS,
  parseItemCustomConfig,
  parseOrderGiftNote,
  resolveOrderPaymentMeta,
} from "@/lib/orders";
import { OrderTrackForm } from "@/components/OrderTrackForm";
import { ExperienceReviewForm } from "@/components/ExperienceReviewForm";

export const metadata: Metadata = {
  title: "Track My Order",
  description:
    "Track your handmade Aish Basketa gift basket order status and payment verification using your email, phone number, or order number.",
};

interface OrdersPageProps {
  searchParams: Promise<{ placed?: string; order?: string; lookup?: string }>;
}

function formatOrderDate(date: Date): string {
  return new Intl.DateTimeFormat("en-PK", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function normalizePhoneDigits(value: string | null | undefined): string {
  const digits = (value ?? "").replace(/\D/g, "");
  if (digits.startsWith("92") && digits.length === 12) {
    return `0${digits.slice(2)}`;
  }
  if (digits.startsWith("0092") && digits.length === 14) {
    return `0${digits.slice(4)}`;
  }
  return digits;
}

function OrdersLoadingSkeleton() {
  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-12 space-y-5">
      {Array.from({ length: 3 }).map((_, i) => (
        <div
          key={i}
          className="h-52 animate-pulse rounded-3xl border border-border-beige bg-card"
        />
      ))}
    </div>
  );
}

async function OrdersContent({
  searchParams,
}: {
  searchParams: Promise<{ placed?: string; order?: string; lookup?: string }>;
}) {
  const [resolvedParams, session] = await Promise.all([
    searchParams,
    getServerSession(authOptions),
  ]);

  if (session?.user?.role === Role.ADMIN) {
    return (
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
        <div className="rounded-3xl border border-border-beige bg-card p-10 sm:p-14 text-center shadow-xs space-y-5">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-maroon-tint border border-gold/40 text-maroon">
            <ShieldCheck className="h-7 w-7" />
          </span>
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-ink">
            Manage Customer Orders in the Admin Dashboard
          </h2>
          <p className="text-sm sm:text-base text-muted max-w-md mx-auto">
            You&apos;re signed in as an Aish Basketa store administrator. View
            all incoming customer orders, payment proofs, and status controls
            directly in your Admin Dashboard.
          </p>
          <div className="pt-2">
            <Link
              href="/admin"
              className="inline-flex items-center gap-2 rounded-full bg-maroon px-7 py-3.5 text-sm font-semibold text-beige shadow-xs transition-colors hover:bg-maroon-dark"
            >
              Go to Admin Dashboard
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const justPlaced = resolvedParams.placed === "true";
  const queriedOrderNumber = resolvedParams.order?.trim() || "";
  const lookupQuery = resolvedParams.lookup?.trim() || "";
  const activeQuery = lookupQuery || queriedOrderNumber;

  let orders: Array<{
    id: string;
    orderNumber: string;
    customerName: string;
    customerEmail: string;
    customerPhone: string | null;
    shippingAddress: string;
    giftNote: string | null;
    subtotal: unknown;
    shippingCost: unknown;
    totalAmount: unknown;
    paymentMethod?: string | null;
    paymentStatus?: string | null;
    transactionId?: string | null;
    status:
      | "PENDING"
      | "CONFIRMED"
      | "PREPARING"
      | "SHIPPED"
      | "DELIVERED"
      | "CANCELLED";
    createdAt: Date;
    items: Array<{
      id: string;
      productId: string | null;
      productName: string;
      quantity: number;
      unitPrice: unknown;
      totalPrice: unknown;
      customConfig: unknown;
    }>;
  }> = [];

  if (queriedOrderNumber) {
    orders = await prisma.order.findMany({
      where: { orderNumber: queriedOrderNumber },
      include: {
        items: {
          orderBy: { createdAt: "asc" },
        },
      },
      orderBy: { createdAt: "desc" },
    });
  } else if (lookupQuery) {
    const normalizedEmail = lookupQuery.toLowerCase();
    const normalizedPhone = normalizePhoneDigits(lookupQuery);

    if (lookupQuery.includes("@")) {
      orders = await prisma.order.findMany({
        where: { customerEmail: normalizedEmail },
        include: {
          items: {
            orderBy: { createdAt: "asc" },
          },
        },
        orderBy: { createdAt: "desc" },
      });
    } else if (lookupQuery.toUpperCase().startsWith("AB-")) {
      orders = await prisma.order.findMany({
        where: { orderNumber: lookupQuery.toUpperCase() },
        include: {
          items: {
            orderBy: { createdAt: "asc" },
          },
        },
        orderBy: { createdAt: "desc" },
      });
    } else if (normalizedPhone.length >= 7) {
      // Match phone numbers regardless of formatting (+92 / 0 / spaces / dashes)
      const tailDigits = normalizedPhone.slice(-7);
      const candidates = await prisma.order.findMany({
        where: {
          OR: [
            { customerPhone: { contains: tailDigits } },
            { customerPhone: { contains: lookupQuery } },
            { orderNumber: lookupQuery },
          ],
        },
        include: {
          items: {
            orderBy: { createdAt: "asc" },
          },
        },
        orderBy: { createdAt: "desc" },
      });

      orders = candidates.filter((candidate) => {
        if (candidate.orderNumber.toLowerCase() === lookupQuery.toLowerCase()) {
          return true;
        }
        const storedDigits = normalizePhoneDigits(candidate.customerPhone);
        return (
          storedDigits === normalizedPhone ||
          storedDigits.endsWith(normalizedPhone) ||
          normalizedPhone.endsWith(storedDigits)
        );
      });
    } else {
      orders = await prisma.order.findMany({
        where: {
          OR: [
            { orderNumber: lookupQuery },
            { customerEmail: normalizedEmail },
            { customerPhone: lookupQuery },
          ],
        },
        include: {
          items: {
            orderBy: { createdAt: "asc" },
          },
        },
        orderBy: { createdAt: "desc" },
      });
    }
  } else if (session?.user?.id) {
    orders = await prisma.order.findMany({
      where: { userId: session.user.id },
      include: {
        items: {
          orderBy: { createdAt: "asc" },
        },
      },
      orderBy: { createdAt: "desc" },
    });
  }

  const rawPaymentRows =
    orders.length > 0
      ? await prisma.$queryRaw<
          Array<{
            id: string;
            paymentMethod: string | null;
            paymentStatus: string | null;
            transactionId: string | null;
          }>
        >`SELECT id, paymentMethod, paymentStatus, transactionId FROM \`Order\``
      : [];
  const rawPaymentById = new Map(rawPaymentRows.map((row) => [row.id, row]));

  const highlightedOrder = queriedOrderNumber
    ? orders.find((o) => o.orderNumber === queriedOrderNumber) ?? orders[0]
    : orders[0];

  const highlightedRawPayment = highlightedOrder
    ? rawPaymentById.get(highlightedOrder.id)
    : undefined;
  const highlightedPaymentMeta = highlightedOrder
    ? resolveOrderPaymentMeta({
        paymentMethod:
          highlightedOrder.paymentMethod ?? highlightedRawPayment?.paymentMethod,
        paymentStatus:
          highlightedOrder.paymentStatus ?? highlightedRawPayment?.paymentStatus,
        giftNote: highlightedOrder.giftNote,
      })
    : null;
  const isHighlightedPending =
    highlightedOrder?.status === "PENDING" ||
    highlightedPaymentMeta?.paymentStatus === "PENDING_VERIFICATION";

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-8">
      {/* Order Placed Confirmation Banner */}
      {justPlaced && (
        <div
          role="status"
          className="rounded-3xl border border-emerald-200 bg-emerald-50/90 p-6 sm:p-7 text-emerald-950 shadow-xs space-y-3"
        >
          <div className="flex items-start gap-3.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 shrink-0">
              <CheckCircle2 className="h-6 w-6" />
            </span>
            <div className="space-y-1">
              <h2 className="font-serif text-xl sm:text-2xl font-semibold text-emerald-950">
                Thank You! Your Order Has Been Placed
              </h2>
              <p className="text-sm text-emerald-900/85">
                {queriedOrderNumber ? (
                  isHighlightedPending ? (
                    <>
                      Your order{" "}
                      <strong className="font-semibold">
                        #{queriedOrderNumber}
                      </strong>{" "}
                      has been received and is currently{" "}
                      <strong>PENDING</strong> payment verification. Once our
                      team verifies your transfer, your order will be marked{" "}
                      <strong>CONFIRMED</strong>.
                    </>
                  ) : (
                    <>
                      Your order{" "}
                      <strong className="font-semibold">
                        #{queriedOrderNumber}
                      </strong>{" "}
                      has been received by Aish Basketa Studio and is{" "}
                      <strong>{highlightedOrder?.status ?? "CONFIRMED"}</strong>.
                    </>
                  )
                ) : (
                  "Your handmade gift basket order has been received by Aish Basketa Studio."
                )}
              </p>
              {highlightedPaymentMeta?.isOnlinePayment && highlightedOrder && (
                <p className="pt-1 text-xs sm:text-sm text-emerald-900">
                  <strong>Raast / Bank Transfer details:</strong>{" "}
                  <strong>{PAYMENT_ACCOUNT_TITLE}</strong> ({PAYMENT_BANK_NAME}
                  : <strong>{PAYMENT_ACCOUNT_NUMBER}</strong>). You can return
                  here anytime and enter your email or phone number to check
                  when your payment is marked <strong>Paid / Verified</strong>.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Always-available Guest Order Tracking Lookup Card */}
      <div className="rounded-3xl border border-border-beige bg-card p-7 sm:p-10 text-center shadow-[0_12px_30px_-14px_rgba(109,15,31,0.14)] space-y-5">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-maroon-tint border border-gold/40 text-maroon">
          <ClipboardList className="h-6 w-6" />
        </span>

        <div className="space-y-1.5">
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-maroon">
            Track Your Order
          </h2>
          <p className="text-sm text-muted max-w-lg mx-auto">
            No account needed — enter the <strong>Email Address</strong>,{" "}
            <strong>Phone Number</strong>, or <strong>Order Number</strong> you
            used at checkout to view your live order &amp; payment verification
            status.
          </p>
        </div>

        <OrderTrackForm initialQuery={activeQuery} />
      </div>

      {/* Empty Search Result State */}
      {activeQuery && orders.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-border-beige bg-card p-10 sm:p-14 text-center shadow-xs space-y-4">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-maroon-tint border border-maroon/25 text-maroon">
            <Package className="h-6 w-6" />
          </span>
          <h3 className="font-serif text-xl sm:text-2xl font-semibold text-ink">
            No Orders Found for &ldquo;{activeQuery}&rdquo;
          </h3>
          <p className="text-sm text-muted max-w-md mx-auto">
            Please double-check the email address, phone number, or order number
            you entered at checkout and try again.
          </p>
          <div className="pt-1">
            <Link
              href="/products"
              className="inline-flex items-center gap-2 rounded-full bg-maroon px-6 py-3 text-sm font-semibold text-beige transition-colors hover:bg-maroon-dark"
            >
              Browse Gift Baskets
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      ) : orders.length > 0 ? (
        /* Orders List */
        <div className="space-y-6">
          {activeQuery && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted px-1">
              <span>
                Showing{" "}
                <strong className="text-ink">
                  {orders.length} {orders.length === 1 ? "order" : "orders"}
                </strong>{" "}
                matching <strong className="text-maroon">{activeQuery}</strong>
              </span>
              <Link
                href="/orders"
                className="text-xs font-semibold text-maroon hover:text-maroon-dark underline underline-offset-4"
              >
                Clear search
              </Link>
            </div>
          )}

          {orders.map((order) => {
            const { notes } = parseOrderGiftNote(order.giftNote);
            const rawPayment = rawPaymentById.get(order.id);
            const paymentMeta = resolveOrderPaymentMeta({
              paymentMethod: order.paymentMethod ?? rawPayment?.paymentMethod,
              paymentStatus: order.paymentStatus ?? rawPayment?.paymentStatus,
              giftNote: order.giftNote,
            });
            const resolvedTransactionId =
              order.transactionId ?? rawPayment?.transactionId ?? null;

            return (
              <article
                key={order.id}
                className="rounded-3xl border border-sand bg-card p-6 sm:p-7 shadow-xs space-y-5"
              >
                {/* Order Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-sand/70">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-serif text-xl font-semibold text-charcoal">
                        Order #{order.orderNumber}
                      </h2>
                      <span
                        className={`rounded-full border px-3 py-0.5 text-xs font-semibold ${
                          ORDER_STATUS_BADGE_STYLES[order.status]
                        }`}
                      >
                        {order.status}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-ivory px-3 py-0.5 text-xs font-medium text-charcoal border border-sand">
                        {paymentMeta.isOnlinePayment ? (
                          <Building2 className="h-3 w-3 text-champagne" />
                        ) : (
                          <Banknote className="h-3 w-3 text-champagne" />
                        )}
                        {paymentMeta.paymentMethodLabel}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-3 py-0.5 text-xs font-semibold ${
                          PAYMENT_STATUS_BADGE_STYLES[paymentMeta.paymentStatus]
                        }`}
                      >
                        {paymentMeta.paymentStatus === "PENDING_VERIFICATION" ? (
                          <Clock className="h-3 w-3" />
                        ) : paymentMeta.paymentStatus === "PAID" ? (
                          <CheckCircle2 className="h-3 w-3" />
                        ) : null}
                        {PAYMENT_STATUS_LABELS[paymentMeta.paymentStatus]}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-taupe">
                      Placed on {formatOrderDate(order.createdAt)}
                      {resolvedTransactionId ? (
                        <>
                          {" "}
                          &middot; Ref #{" "}
                          <span className="font-mono text-ink">
                            {resolvedTransactionId}
                          </span>
                        </>
                      ) : null}
                    </p>
                  </div>

                  <div className="sm:text-right">
                    <span className="block text-[11px] uppercase tracking-wider text-taupe">
                      Total Amount
                    </span>
                    <span className="font-serif text-2xl font-semibold text-rose-deep">
                      {formatPkr(Number(order.totalAmount))}
                    </span>
                  </div>
                </div>

                {/* Ordered Items */}
                <div className="space-y-3">
                  <span className="block text-xs font-semibold uppercase tracking-wider text-taupe">
                    Items Ordered ({order.items.length})
                  </span>
                  <div className="divide-y divide-sand/60 rounded-2xl border border-sand/70 bg-cream/50 px-4 sm:px-5">
                    {order.items.map((item) => {
                      const parsed = parseItemCustomConfig(item.customConfig);
                      return (
                        <div key={item.id} className="py-4 space-y-2">
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <p className="font-serif text-base sm:text-lg font-semibold text-charcoal">
                                {item.quantity} &times; {item.productName}
                              </p>
                              <p className="text-xs text-taupe">
                                {formatPkr(Number(item.unitPrice))} each
                              </p>
                            </div>
                            <span className="font-semibold text-sm sm:text-base text-charcoal shrink-0">
                              {formatPkr(Number(item.totalPrice))}
                            </span>
                          </div>

                          {(parsed.colourTheme ||
                            parsed.otherSelections.length > 0 ||
                            parsed.addOns.length > 0 ||
                            parsed.giftMessage) && (
                            <div className="space-y-1.5 pt-1 text-xs">
                              <div className="flex flex-wrap gap-1.5">
                                {parsed.colourTheme && (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-blush px-2.5 py-0.5 font-medium text-rose-deep border border-rose-gold/25">
                                    <Sparkles className="h-3 w-3" />
                                    Colour Theme: {parsed.colourTheme}
                                  </span>
                                )}
                                {parsed.otherSelections.map((sel) => (
                                  <span
                                    key={sel.label}
                                    className="rounded-full bg-white px-2.5 py-0.5 font-medium text-charcoal border border-sand"
                                  >
                                    {sel.label}: {sel.value}
                                  </span>
                                ))}
                                {parsed.addOns.map((addOn) => (
                                  <span
                                    key={addOn.name}
                                    className="rounded-full bg-amber-50 px-2.5 py-0.5 font-semibold text-amber-900 border border-amber-200"
                                  >
                                    {addOn.name} (+ {formatPkr(addOn.pricePkr)})
                                  </span>
                                ))}
                              </div>
                              {parsed.giftMessage && (
                                <p className="text-taupe italic">
                                  <strong className="not-italic text-charcoal">
                                    Gift Card:
                                  </strong>{" "}
                                  &ldquo;{parsed.giftMessage}&rdquo;
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Delivery & Price Breakdown Footer */}
                <div className="grid grid-cols-1 gap-4 md:grid-cols-12 pt-1 text-xs sm:text-sm">
                  <div className="md:col-span-7 rounded-2xl bg-cream/60 border border-sand/60 p-4 space-y-1">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-taupe">
                      <MapPin className="h-3.5 w-3.5 text-champagne" />
                      Delivery Details
                    </span>
                    <p className="font-semibold text-charcoal">
                      {order.customerName}
                      {order.customerPhone ? ` · ${order.customerPhone}` : ""}
                    </p>
                    <p className="text-taupe whitespace-pre-line">
                      {order.shippingAddress}
                    </p>
                    {notes && (
                      <p className="pt-1 text-taupe italic">
                        <strong className="not-italic text-charcoal">
                          Notes:
                        </strong>{" "}
                        {notes}
                      </p>
                    )}
                  </div>

                  <div className="md:col-span-5 rounded-2xl bg-cream/60 border border-sand/60 p-4 space-y-1.5 flex flex-col justify-center">
                    <div className="flex items-center justify-between text-taupe">
                      <span>Subtotal</span>
                      <span className="font-medium text-charcoal">
                        {formatPkr(Number(order.subtotal))}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-taupe">
                      <span>Delivery Charges</span>
                      <span className="font-medium text-charcoal">
                        {formatPkr(Number(order.shippingCost))}
                      </span>
                    </div>
                    <div className="pt-2 border-t border-sand flex items-center justify-between font-semibold text-charcoal">
                      <span>Total</span>
                      <span className="font-serif text-lg text-rose-deep">
                        {formatPkr(Number(order.totalAmount))}
                      </span>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : null}

      {/* Public Website Experience Review Card */}
      <section className="rounded-3xl border border-border-beige bg-card p-6 sm:p-8 shadow-xs">
        <ExperienceReviewForm />
      </section>
    </div>
  );
}

export default function OrdersPage({ searchParams }: OrdersPageProps) {
  return (
    <div className="min-h-[80vh]">
      <section className="bg-beige-light/90">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-maroon">
            <Sparkles className="h-3.5 w-3.5 text-gold" />
            Live Order &amp; Payment Status
          </span>
          <h1 className="mt-2 font-serif text-3xl sm:text-4xl font-semibold text-maroon">
            Track My Order
          </h1>
          <p className="mt-2 text-sm text-muted">
            Check the confirmation, payment verification, and delivery progress
            of your Aish Basketa gift baskets across Pakistan.
          </p>
        </div>
        <div className="section-divider" />
      </section>

      <Suspense fallback={<OrdersLoadingSkeleton />}>
        <OrdersContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
