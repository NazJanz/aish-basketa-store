import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import type { Prisma } from "@prisma/client";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { resolveProductInStock } from "@/lib/format";

interface AddToCartBody {
  productId?: string;
  quantity?: number;
  unitPrice?: number;
  customConfig?: Prisma.InputJsonValue | null;
}

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ items: [], totalCount: 0 });
  }

  try {
    const items = await prisma.cartItem.findMany({
      where: { userId: session.user.id },
      include: {
        product: {
          select: {
            id: true,
            name: true,
            slug: true,
            imageUrl: true,
            price: true,
            category: true,
            stock: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const totalCount = items.reduce((sum, item) => sum + item.quantity, 0);

    return NextResponse.json({
      items: items.map((item) => ({
        id: item.id,
        productId: item.productId,
        productName: item.product.name,
        slug: item.product.slug,
        imageUrl: item.product.imageUrl,
        basePrice: Number(item.product.price),
        quantity: item.quantity,
        unitPrice: Number(item.unitPrice),
        customConfig: item.customConfig,
        product: {
          ...item.product,
          price: Number(item.product.price),
        },
      })),
      totalCount,
    });
  } catch (error) {
    console.error("Error fetching cart:", error);
    return NextResponse.json(
      { error: "Unable to load cart." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 }
    );
  }

  try {
    const body = (await request.json()) as AddToCartBody;
    const productId =
      typeof body.productId === "string" ? body.productId.trim() : "";
    const quantity =
      typeof body.quantity === "number" && Number.isInteger(body.quantity)
        ? body.quantity
        : 1;

    if (!productId || quantity < 1 || quantity > 50) {
      return NextResponse.json(
        { error: "Invalid product or quantity." },
        { status: 400 }
      );
    }

    const product = await prisma.product.findFirst({
      where: { id: productId, isActive: true },
    });

    if (!product) {
      return NextResponse.json(
        { error: "Product not found." },
        { status: 404 }
      );
    }

    if (!resolveProductInStock(product)) {
      return NextResponse.json(
        { error: `"${product.name}" is currently out of stock.` },
        { status: 400 }
      );
    }

    const basePrice = Number(product.price);
    const requestedUnitPrice =
      typeof body.unitPrice === "number" &&
      Number.isFinite(body.unitPrice) &&
      body.unitPrice >= basePrice
        ? body.unitPrice
        : basePrice;

    const customConfig = body.customConfig ?? undefined;

    const dbUser = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { id: true },
    });

    if (!dbUser) {
      return NextResponse.json(
        { error: "Session user not found; using guest cart." },
        { status: 401 }
      );
    }

    const created = await prisma.cartItem.create({
      data: {
        userId: dbUser.id,
        productId: product.id,
        quantity,
        unitPrice: requestedUnitPrice.toFixed(2),
        customConfig,
      },
    });

    const aggregate = await prisma.cartItem.aggregate({
      where: { userId: session.user.id },
      _sum: { quantity: true },
    });

    return NextResponse.json(
      {
        item: {
          id: created.id,
          productId: created.productId,
          productName: product.name,
          slug: product.slug,
          imageUrl: product.imageUrl,
          basePrice,
          quantity: created.quantity,
          unitPrice: Number(created.unitPrice),
          customConfig: created.customConfig,
        },
        totalCount: aggregate._sum.quantity ?? quantity,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Error adding to cart:", error);
    return NextResponse.json(
      { error: "Unable to add item to cart." },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 }
    );
  }

  try {
    await prisma.cartItem.deleteMany({
      where: { userId: session.user.id },
    });
    return NextResponse.json({ cleared: true, totalCount: 0 });
  } catch (error) {
    console.error("Error clearing cart:", error);
    return NextResponse.json(
      { error: "Unable to clear cart." },
      { status: 500 }
    );
  }
}
