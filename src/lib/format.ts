import type { Prisma } from "@prisma/client";

export const PRODUCT_CATEGORIES = [
  "Weddings / Engagements",
  "Birthdays",
  "Casual Gifting",
  "Handmade Flower Bouquet",
  "Real Rose Bouquet",
  "Customized Bouquet",
  "Special Days Hampers",
] as const;

export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];

export interface ProductAddOn {
  name: string;
  pricePkr: number;
}

export interface ParsedCustomOptions {
  availableColors: string[];
  optionGroups: Array<{
    key: string;
    label: string;
    choices: string[];
  }>;
  addOns: ProductAddOn[];
  allowGiftMessage: boolean;
}

export interface SerializedProduct {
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
}

export function resolveProductInStock(product: {
  inStock?: boolean | null;
  stock: number;
}): boolean {
  if (typeof product.inStock === "boolean") {
    return product.inStock;
  }
  return product.stock > 0;
}

export function formatPkr(amount: number | string): string {
  const numeric = typeof amount === "string" ? Number(amount) : amount;
  if (!Number.isFinite(numeric)) {
    return "Rs. 0";
  }
  return `Rs. ${Math.round(numeric).toLocaleString("en-PK")}`;
}

const OPTION_LABEL_OVERRIDES: Record<string, string> = {
  colorThemes: "Choose Colour Theme",
  colourThemes: "Choose Colour Theme",
  boxColors: "Choose Colour Theme",
  ribbonColors: "Choose Colour Theme",
};

export function humanizeOptionKey(key: string): string {
  if (OPTION_LABEL_OVERRIDES[key]) {
    return OPTION_LABEL_OVERRIDES[key];
  }
  return key
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

export function extractGalleryImages(
  imageUrl: string | null | undefined,
  customOptions: Prisma.JsonValue | null | undefined
): string[] {
  const urls: string[] = [];
  const seen = new Set<string>();

  const addUrl = (candidate: unknown) => {
    if (typeof candidate !== "string") return;
    const trimmed = candidate.trim();
    if (!trimmed || seen.has(trimmed)) return;
    seen.add(trimmed);
    urls.push(trimmed);
  };

  if (
    customOptions &&
    typeof customOptions === "object" &&
    !Array.isArray(customOptions)
  ) {
    const rawGallery = (customOptions as Record<string, unknown>).galleryImages;
    if (Array.isArray(rawGallery)) {
      for (const entry of rawGallery) {
        addUrl(entry);
      }
    }
  }

  if (urls.length === 0) {
    addUrl(imageUrl);
  } else if (typeof imageUrl === "string" && imageUrl.trim().length > 0) {
    const cover = imageUrl.trim();
    if (!seen.has(cover)) {
      urls.unshift(cover);
    }
  }

  return urls;
}

const COLOUR_THEME_KEYS = new Set([
  "colorThemes",
  "colourThemes",
  "boxColors",
  "ribbonColors",
]);

export function parseCustomOptions(
  raw: Prisma.JsonValue | null | undefined
): ParsedCustomOptions {
  const defaultAddOns: ProductAddOn[] = [
    { name: "Extra Warm Fairy Lights", pricePkr: 180 },
  ];

  const fallback: ParsedCustomOptions = {
    availableColors: [],
    optionGroups: [],
    addOns: defaultAddOns,
    allowGiftMessage: true,
  };

  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return fallback;
  }

  const record = raw as Record<string, unknown>;
  const availableColors: string[] = [];
  const seenColors = new Set<string>();
  const rawColorSource =
    "colorThemes" in record
      ? record.colorThemes
      : "colourThemes" in record
        ? record.colourThemes
        : "boxColors" in record
          ? record.boxColors
          : undefined;

  if (Array.isArray(rawColorSource)) {
    for (const entry of rawColorSource) {
      if (typeof entry !== "string") continue;
      const trimmed = entry.trim();
      if (!trimmed) continue;
      const keyLower = trimmed.toLowerCase();
      if (seenColors.has(keyLower)) continue;
      seenColors.add(keyLower);
      availableColors.push(trimmed);
    }
  }

  const optionGroups: ParsedCustomOptions["optionGroups"] = [];
  const addOns: ProductAddOn[] = [];
  let allowGiftMessage = true;

  for (const [key, value] of Object.entries(record)) {
    if (key === "galleryImages" || COLOUR_THEME_KEYS.has(key)) {
      continue;
    }

    if (key === "allowGiftMessage" && typeof value === "boolean") {
      allowGiftMessage = value;
      continue;
    }

    if (key === "addOns" && Array.isArray(value)) {
      for (const entry of value) {
        if (entry && typeof entry === "object" && !Array.isArray(entry)) {
          const item = entry as Record<string, unknown>;
          const rawName = typeof item.name === "string" ? item.name.trim() : "";
          const lowerName = rawName.toLowerCase();

          // Remove Wax-Sealed Calligraphy Envelope add-on
          if (
            lowerName.includes("wax-sealed") ||
            lowerName.includes("calligraphy envelope")
          ) {
            continue;
          }

          // Normalize Fairy Lights add-on to Rs. 180
          if (lowerName.includes("fairy lights")) {
            addOns.push({ name: "Extra Warm Fairy Lights", pricePkr: 180 });
            continue;
          }

          const rawPrice =
            typeof item.pricePkr === "number"
              ? item.pricePkr
              : typeof item.price === "number"
                ? item.price
                : Number(item.pricePkr ?? item.price ?? 0);
          if (rawName && Number.isFinite(rawPrice) && rawPrice >= 0) {
            addOns.push({ name: rawName, pricePkr: rawPrice });
          }
        }
      }
      continue;
    }

    if (Array.isArray(value)) {
      const choices = value
        .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
        .map((v) => v.trim());
      if (choices.length > 0) {
        optionGroups.push({
          key,
          label: humanizeOptionKey(key),
          choices,
        });
      }
    }
  }

  return {
    availableColors,
    optionGroups,
    addOns: addOns.length > 0 ? addOns : defaultAddOns,
    allowGiftMessage,
  };
}
