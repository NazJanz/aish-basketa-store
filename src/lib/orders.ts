import type { OrderStatus } from "@prisma/client";

export type PaymentMethod = "COD" | "RAAST_BANK";

export type OrderPaymentStatus = "COD" | "PENDING_VERIFICATION" | "PAID";

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  COD: "Cash on Delivery (COD)",
  RAAST_BANK: "Raast / Bank Transfer",
};

export const PAYMENT_ACCOUNT_TITLE =
  process.env.NEXT_PUBLIC_PAYMENT_ACCOUNT_TITLE || "Aish Basketa";

export const PAYMENT_BANK_NAME =
  process.env.NEXT_PUBLIC_PAYMENT_BANK_NAME || "Raast / JazzCash / EasyPaisa";

export const PAYMENT_ACCOUNT_NUMBER =
  process.env.NEXT_PUBLIC_PAYMENT_ACCOUNT_NUMBER || "03311278528";

export const PAYMENT_STATUS_LABELS: Record<OrderPaymentStatus, string> = {
  COD: "Cash on Delivery",
  PENDING_VERIFICATION: "Pending Verification",
  PAID: "Paid / Verified",
};

export const PAYMENT_STATUS_BADGE_STYLES: Record<OrderPaymentStatus, string> = {
  COD: "bg-beige-light text-ink border-border-beige",
  PENDING_VERIFICATION: "bg-amber-50 text-amber-800 border-amber-300",
  PAID: "bg-emerald-50 text-emerald-800 border-emerald-300",
};

export function normalizePaymentMethod(raw: unknown): PaymentMethod {
  if (typeof raw !== "string") return "COD";
  const upper = raw.trim().toUpperCase();
  if (
    upper === "RAAST_BANK" ||
    upper === "ONLINE" ||
    upper === "RAAST" ||
    upper === "BANK_TRANSFER" ||
    upper.includes("RAAST") ||
    upper.includes("BANK") ||
    upper.includes("ONLINE")
  ) {
    return "RAAST_BANK";
  }
  return "COD";
}

export function resolveOrderPaymentMeta(order: {
  paymentMethod?: string | null;
  paymentStatus?: string | null;
  giftNote?: string | null;
}): {
  paymentMethod: PaymentMethod;
  paymentMethodLabel: string;
  paymentStatus: OrderPaymentStatus;
  paymentStatusLabel: string;
  isOnlinePayment: boolean;
} {
  const parsedNote = parseOrderGiftNote(order.giftNote);
  const paymentMethod: PaymentMethod = order.paymentMethod
    ? normalizePaymentMethod(order.paymentMethod)
    : parsedNote.isRaastBank
      ? "RAAST_BANK"
      : "COD";

  const isOnlinePayment = paymentMethod === "RAAST_BANK";

  let paymentStatus: OrderPaymentStatus;
  if (
    order.paymentStatus === "COD" ||
    order.paymentStatus === "PENDING_VERIFICATION" ||
    order.paymentStatus === "PAID"
  ) {
    paymentStatus = order.paymentStatus;
  } else {
    paymentStatus = isOnlinePayment ? "PENDING_VERIFICATION" : "COD";
  }

  return {
    paymentMethod,
    paymentMethodLabel: PAYMENT_METHOD_LABELS[paymentMethod],
    paymentStatus,
    paymentStatusLabel: PAYMENT_STATUS_LABELS[paymentStatus],
    isOnlinePayment,
  };
}

export const PAKISTAN_CITIES = [
  "Karachi",
  "Lahore",
  "Islamabad",
  "Rawalpindi",
  "Faisalabad",
  "Multan",
  "Peshawar",
  "Quetta",
  "Sialkot",
  "Gujranwala",
  "Hyderabad",
  "Bahawalpur",
] as const;

export const FLAT_DELIVERY_CHARGE_PKR = 250;

export function calculateShippingPkr(subtotal: number): number {
  if (subtotal <= 0) return 0;
  return FLAT_DELIVERY_CHARGE_PKR;
}

export function encodeOrderGiftNote(
  paymentMethod: PaymentMethod,
  orderNotes?: string | null
): string {
  const paymentTag = `[Payment: ${PAYMENT_METHOD_LABELS[paymentMethod]}]`;
  const trimmedNotes = orderNotes?.trim();
  return trimmedNotes ? `${paymentTag}\n${trimmedNotes}` : paymentTag;
}

export function parseOrderGiftNote(giftNote: string | null | undefined): {
  paymentMethodLabel: string;
  isRaastBank: boolean;
  notes: string | null;
} {
  if (!giftNote || !giftNote.trim()) {
    return {
      paymentMethodLabel: PAYMENT_METHOD_LABELS.COD,
      isRaastBank: false,
      notes: null,
    };
  }

  const match = giftNote.match(/^\[Payment:\s*([^\]]+)\]\s*(?:\r?\n)?([\s\S]*)$/);
  if (match) {
    const paymentMethodLabel = match[1].trim();
    const remainingNotes = match[2]?.trim() || null;
    return {
      paymentMethodLabel,
      isRaastBank: paymentMethodLabel.toLowerCase().includes("raast"),
      notes: remainingNotes,
    };
  }

  return {
    paymentMethodLabel: PAYMENT_METHOD_LABELS.COD,
    isRaastBank: false,
    notes: giftNote.trim(),
  };
}

export interface ParsedCartCustomization {
  colourTheme: string | null;
  otherSelections: Array<{ label: string; value: string }>;
  addOns: Array<{ name: string; pricePkr: number }>;
  giftMessage: string | null;
}

export function parseItemCustomConfig(
  config: unknown
): ParsedCartCustomization {
  const empty: ParsedCartCustomization = {
    colourTheme: null,
    otherSelections: [],
    addOns: [],
    giftMessage: null,
  };

  if (!config || typeof config !== "object" || Array.isArray(config)) {
    return empty;
  }

  const record = config as Record<string, unknown>;
  let colourTheme: string | null = null;
  const otherSelections: Array<{ label: string; value: string }> = [];
  const addOns: Array<{ name: string; pricePkr: number }> = [];

  if (
    record.selections &&
    typeof record.selections === "object" &&
    !Array.isArray(record.selections)
  ) {
    for (const [label, val] of Object.entries(
      record.selections as Record<string, unknown>
    )) {
      if (typeof val !== "string" || !val.trim()) continue;
      if (label.toLowerCase().includes("colour") || label.toLowerCase().includes("color")) {
        colourTheme = val.trim();
      } else {
        otherSelections.push({ label, value: val.trim() });
      }
    }
  }

  if (Array.isArray(record.addOns)) {
    for (const entry of record.addOns) {
      if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue;
      const item = entry as Record<string, unknown>;
      const name = typeof item.name === "string" ? item.name.trim() : "";
      const pricePkr = Number(item.pricePkr ?? item.price ?? 0);
      if (name && Number.isFinite(pricePkr) && pricePkr >= 0) {
        addOns.push({ name, pricePkr });
      }
    }
  }

  const giftMessage =
    typeof record.giftMessage === "string" && record.giftMessage.trim()
      ? record.giftMessage.trim()
      : null;

  return { colourTheme, otherSelections, addOns, giftMessage };
}

export const ORDER_STATUS_BADGE_STYLES: Record<OrderStatus, string> = {
  PENDING: "bg-amber-50 text-amber-800 border-amber-200",
  CONFIRMED: "bg-sky-50 text-sky-800 border-sky-200",
  PREPARING: "bg-purple-50 text-purple-800 border-purple-200",
  SHIPPED: "bg-indigo-50 text-indigo-800 border-indigo-200",
  DELIVERED: "bg-emerald-50 text-emerald-800 border-emerald-200",
  CANCELLED: "bg-red-50 text-red-800 border-red-200",
};
