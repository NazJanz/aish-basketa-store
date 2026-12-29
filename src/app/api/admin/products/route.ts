import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { requireAdminSession } from "@/lib/admin-auth";
import { resolveProductInStock } from "@/lib/format";
import { prisma } from "@/lib/prisma";

interface CreateProductBody {
  name?: string;
  description?: string;
  category?: string;
  price?: number | string;
  basePrice?: number | string;
  imageUrl?: string | null;
  galleryImages?: string[];
  isCustomizable?: boolean;
  customOptions?: Prisma.InputJsonValue | null;
  inStock?: boolean;
  available?: boolean;
  stock?: number | string;
  isFeatured?: boolean;
  isActive?: boolean;
}

function sanitizeStringList(values: unknown): string[] {
  if (!Array.isArray(values)) return [];
  const unique: string[] = [];
  const seen = new Set<string>();
  for (const entry of values) {
    if (typeof entry !== "string") continue;
    const trimmed = entry.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(trimmed);
  }
  return unique;
}

function sanitizeImageUrls(urls: unknown): string[] {
  if (!Array.isArray(urls)) return [];
  const unique: string[] = [];
  const seen = new Set<string>();
  for (const entry of urls) {
    if (typeof entry !== "string") continue;
    const trimmed = entry.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    unique.push(trimmed);
  }
  return unique;
}

function slugify(input: string): string {
  const base = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
  return base || "gift-basket";
}

async function generateUniqueSlug(name: string): Promise<string> {
  const baseSlug = slugify(name);
  let candidate = baseSlug;
  let counter = 2;

  while (true) {
    const existing = await prisma.product.findUnique({
      where: { slug: candidate },
      select: { id: true },
    });

    if (!existing) {
      return candidate;
    }

    candidate = `${baseSlug}-${counter}`;
    counter += 1;
  }
}

export async function GET() {
  const { errorResponse } = await requireAdminSession();
  if (errorResponse) return errorResponse;

  try {
    const products = await prisma.product.findMany({
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(
      {
        products: products.map((product) => ({
          ...product,
          inStock: resolveProductInStock(product),
          price: Number(product.price),
          createdAt: product.createdAt.toISOString(),
          updatedAt: product.updatedAt.toISOString(),
        })),
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (error) {
    console.error("Admin GET products error:", error);
    return NextResponse.json(
      { error: "Unable to load products." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const { errorResponse } = await requireAdminSession();
    if (errorResponse) return errorResponse;

    let body: CreateProductBody;
    try {
      body = (await request.json()) as CreateProductBody;
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON payload." },
        { status: 400 }
      );
    }

    const name = typeof body.name === "string" ? body.name.trim() : "";
    const description =
      typeof body.description === "string" ? body.description.trim() : "";
    const category =
      typeof body.category === "string" ? body.category.trim() : "";

    const rawPrice = body.price ?? body.basePrice;
    const numericPrice =
      typeof rawPrice === "number" ? rawPrice : Number(rawPrice);

    const resolvedInStock =
      typeof body.inStock === "boolean"
        ? body.inStock
        : typeof body.available === "boolean"
          ? body.available
          : body.stock !== undefined
            ? Number(body.stock) > 0
            : true;

    const stock = resolvedInStock ? 99 : 0;

    if (!name || name.length < 2) {
      return NextResponse.json(
        { error: "Basket name must be at least 2 characters." },
        { status: 400 }
      );
    }

    if (!category) {
      return NextResponse.json(
        { error: "Please select or enter a category." },
        { status: 400 }
      );
    }

    if (!description || description.length < 5) {
      return NextResponse.json(
        { error: "Please enter a detailed description of the gift basket." },
        { status: 400 }
      );
    }

    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      return NextResponse.json(
        { error: "Please provide a valid PKR price greater than 0." },
        { status: 400 }
      );
    }

    const incomingOptions =
      body.customOptions &&
      typeof body.customOptions === "object" &&
      !Array.isArray(body.customOptions)
        ? { ...(body.customOptions as Record<string, unknown>) }
        : {};

    const galleryFromOptions = sanitizeImageUrls(incomingOptions.galleryImages);
    const galleryFromBody = sanitizeImageUrls(body.galleryImages);
    const mergedGallery =
      galleryFromBody.length > 0 ? galleryFromBody : galleryFromOptions;

    const directImageUrl =
      typeof body.imageUrl === "string" && body.imageUrl.trim().length > 0
        ? body.imageUrl.trim()
        : null;

    const finalGallery =
      mergedGallery.length > 0
        ? mergedGallery
        : directImageUrl
          ? [directImageUrl]
          : [];

    const imageUrl = directImageUrl ?? finalGallery[0] ?? null;

    if (finalGallery.length > 0) {
      incomingOptions.galleryImages = finalGallery;
    }

    if ("colorThemes" in incomingOptions) {
      incomingOptions.colorThemes = sanitizeStringList(
        incomingOptions.colorThemes
      );
    }

    const customOptionsToStore: Prisma.InputJsonValue | undefined =
      Object.keys(incomingOptions).length > 0
        ? (incomingOptions as Prisma.InputJsonValue)
        : undefined;

    const slug = await generateUniqueSlug(name);

    let created;
    try {
      created = await prisma.product.create({
        data: {
          name,
          slug,
          description,
          category,
          price: numericPrice.toFixed(2),
          imageUrl,
          isCustomizable: Boolean(body.isCustomizable),
          customOptions: customOptionsToStore,
          inStock: resolvedInStock,
          stock,
          isFeatured: Boolean(body.isFeatured),
          isActive: body.isActive !== undefined ? Boolean(body.isActive) : true,
        },
      });
    } catch (createError) {
      const msg =
        createError instanceof Error ? createError.message : String(createError);
      if (!msg.includes("inStock")) {
        throw createError;
      }
      created = await prisma.product.create({
        data: {
          name,
          slug,
          description,
          category,
          price: numericPrice.toFixed(2),
          imageUrl,
          isCustomizable: Boolean(body.isCustomizable),
          customOptions: customOptionsToStore,
          stock,
          isFeatured: Boolean(body.isFeatured),
          isActive: body.isActive !== undefined ? Boolean(body.isActive) : true,
        },
      });
      await prisma.$executeRaw`
        UPDATE Product SET inStock = ${resolvedInStock ? 1 : 0} WHERE id = ${created.id}
      `;
    }

    return NextResponse.json(
      {
        product: {
          ...created,
          inStock: resolvedInStock,
          price: Number(created.price),
          createdAt: created.createdAt.toISOString(),
          updatedAt: created.updatedAt.toISOString(),
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Admin POST product error:", error);
    return NextResponse.json(
      { error: "Failed to create gift basket." },
      { status: 500 }
    );
  }
}
