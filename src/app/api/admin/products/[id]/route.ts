import { NextResponse } from "next/server";
import { unlink } from "node:fs/promises";
import path from "node:path";
import { Prisma } from "@prisma/client";
import { requireAdminSession } from "@/lib/admin-auth";
import { extractGalleryImages, resolveProductInStock } from "@/lib/format";
import { prisma } from "@/lib/prisma";

interface UpdateProductBody {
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

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, { params }: RouteContext) {
  try {
    const { errorResponse } = await requireAdminSession();
    if (errorResponse) return errorResponse;

    const { id } = await params;
    const existing = await prisma.product.findUnique({ where: { id } });

    if (!existing) {
      return NextResponse.json(
        { error: "Product not found." },
        { status: 404 }
      );
    }

    let body: UpdateProductBody;
    try {
      body = (await request.json()) as UpdateProductBody;
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON payload." },
        { status: 400 }
      );
    }

    const updateData: Prisma.ProductUpdateInput = {};

    if (typeof body.name === "string") {
      const trimmed = body.name.trim();
      if (trimmed.length < 2) {
        return NextResponse.json(
          { error: "Basket name must be at least 2 characters." },
          { status: 400 }
        );
      }
      updateData.name = trimmed;
    }

    if (typeof body.description === "string") {
      const trimmed = body.description.trim();
      if (trimmed.length < 5) {
        return NextResponse.json(
          { error: "Description must be at least 5 characters." },
          { status: 400 }
        );
      }
      updateData.description = trimmed;
    }

    if (typeof body.category === "string") {
      const trimmed = body.category.trim();
      if (!trimmed) {
        return NextResponse.json(
          { error: "Category cannot be empty." },
          { status: 400 }
        );
      }
      updateData.category = trimmed;
    }

    if (body.price !== undefined || body.basePrice !== undefined) {
      const rawPrice = body.price ?? body.basePrice;
      const numericPrice =
        typeof rawPrice === "number" ? rawPrice : Number(rawPrice);
      if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
        return NextResponse.json(
          { error: "Price must be a valid number greater than 0." },
          { status: 400 }
        );
      }
      updateData.price = numericPrice.toFixed(2);
    }

    if (body.imageUrl !== undefined) {
      updateData.imageUrl =
        typeof body.imageUrl === "string" && body.imageUrl.trim().length > 0
          ? body.imageUrl.trim()
          : null;
    }

    if (typeof body.isCustomizable === "boolean") {
      updateData.isCustomizable = body.isCustomizable;
    }

    if (body.customOptions !== undefined || body.galleryImages !== undefined) {
      const existingOptions =
        existing.customOptions &&
        typeof existing.customOptions === "object" &&
        !Array.isArray(existing.customOptions)
          ? { ...(existing.customOptions as Record<string, unknown>) }
          : {};

      if (body.customOptions === null && body.galleryImages === undefined) {
        updateData.customOptions = Prisma.DbNull;
      } else {
        const incomingOptions =
          body.customOptions &&
          typeof body.customOptions === "object" &&
          !Array.isArray(body.customOptions)
            ? { ...(body.customOptions as Record<string, unknown>) }
            : {};

        const mergedOptions: Record<string, unknown> = {
          ...existingOptions,
          ...incomingOptions,
        };

        if (body.galleryImages !== undefined) {
          mergedOptions.galleryImages = sanitizeImageUrls(body.galleryImages);
        } else if ("galleryImages" in incomingOptions) {
          mergedOptions.galleryImages = sanitizeImageUrls(
            incomingOptions.galleryImages
          );
        }

        if ("colorThemes" in incomingOptions) {
          mergedOptions.colorThemes = sanitizeStringList(
            incomingOptions.colorThemes
          );
          delete mergedOptions.ribbonColors;
          delete mergedOptions.boxColors;
        }

        if (
          body.imageUrl === undefined &&
          Array.isArray(mergedOptions.galleryImages)
        ) {
          const first = mergedOptions.galleryImages[0];
          updateData.imageUrl = typeof first === "string" ? first : null;
        }

        updateData.customOptions =
          Object.keys(mergedOptions).length > 0
            ? (mergedOptions as Prisma.InputJsonValue)
            : Prisma.DbNull;
      }
    }

    let desiredInStock: boolean | undefined;

    if (typeof body.inStock === "boolean") {
      desiredInStock = body.inStock;
      updateData.inStock = body.inStock;
      updateData.stock = body.inStock ? 99 : 0;
    } else if (typeof body.available === "boolean") {
      desiredInStock = body.available;
      updateData.inStock = body.available;
      updateData.stock = body.available ? 99 : 0;
    } else if (body.stock !== undefined) {
      const numericStock =
        typeof body.stock === "number" ? body.stock : Number(body.stock);
      if (!Number.isInteger(numericStock) || numericStock < 0) {
        return NextResponse.json(
          { error: "Stock must be a non-negative integer." },
          { status: 400 }
        );
      }
      desiredInStock = numericStock > 0;
      updateData.stock = numericStock;
      updateData.inStock = desiredInStock;
    }

    if (typeof body.isFeatured === "boolean") {
      updateData.isFeatured = body.isFeatured;
    }

    if (typeof body.isActive === "boolean") {
      updateData.isActive = body.isActive;
    }

    let updated;
    try {
      updated = await prisma.product.update({
        where: { id },
        data: updateData,
      });
    } catch (updateError) {
      const msg =
        updateError instanceof Error ? updateError.message : String(updateError);
      if (!msg.includes("inStock")) {
        throw updateError;
      }
      // Fallback if running dev server has a pre-migration in-memory Prisma Client
      const fallbackData = { ...updateData };
      delete fallbackData.inStock;
      updated = await prisma.product.update({
        where: { id },
        data: fallbackData,
      });
      if (typeof desiredInStock === "boolean") {
        await prisma.$executeRaw`
          UPDATE Product
          SET inStock = ${desiredInStock ? 1 : 0}, stock = ${desiredInStock ? 99 : 0}
          WHERE id = ${id}
        `;
      }
    }

    const finalInStock =
      typeof desiredInStock === "boolean"
        ? desiredInStock
        : resolveProductInStock(updated);

    return NextResponse.json(
      {
        product: {
          ...updated,
          inStock: finalInStock,
          stock: typeof desiredInStock === "boolean" ? (desiredInStock ? 99 : 0) : updated.stock,
          price: Number(updated.price),
          createdAt: updated.createdAt.toISOString(),
          updatedAt: updated.updatedAt.toISOString(),
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Admin PATCH product error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error && error.message
            ? error.message
            : "Failed to update gift basket.",
      },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request, context: RouteContext) {
  return PATCH(request, context);
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  try {
    const { errorResponse } = await requireAdminSession();
    if (errorResponse) return errorResponse;

    const { id } = await params;
    const existing = await prisma.product.findUnique({ where: { id } });

    if (!existing) {
      return NextResponse.json(
        { error: "Product not found." },
        { status: 404 }
      );
    }

    await prisma.product.delete({ where: { id } });

    // Clean up local uploaded images if no other product references them
    const candidateUrls = extractGalleryImages(
      existing.imageUrl,
      existing.customOptions
    ).filter((url) => url.startsWith("/uploads/"));

    if (candidateUrls.length > 0) {
      const remainingProducts = await prisma.product.findMany({
        select: { imageUrl: true, customOptions: true },
      });

      const stillReferenced = new Set<string>();
      for (const prod of remainingProducts) {
        for (const url of extractGalleryImages(
          prod.imageUrl,
          prod.customOptions
        )) {
          stillReferenced.add(url);
        }
      }

      const uploadsRoot = path.resolve(process.cwd(), "public", "uploads");
      for (const url of candidateUrls) {
        if (stillReferenced.has(url)) continue;
        const relativeName = url.replace(/^\/uploads\//, "");
        const candidatePath = path.resolve(uploadsRoot, relativeName);

        if (candidatePath.startsWith(uploadsRoot + path.sep)) {
          await unlink(candidatePath).catch(() => {
            // Ignore missing file errors
          });
        }
      }
    }

    return NextResponse.json({ deleted: true, id });
  } catch (error) {
    console.error("Admin DELETE product error:", error);
    return NextResponse.json(
      { error: "Failed to delete gift basket." },
      { status: 500 }
    );
  }
}
