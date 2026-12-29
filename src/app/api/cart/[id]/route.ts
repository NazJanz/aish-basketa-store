import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, { params }: RouteContext) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 }
    );
  }

  try {
    const { id } = await params;
    const body = (await request.json()) as { quantity?: number };
    const quantity =
      typeof body.quantity === "number" && Number.isInteger(body.quantity)
        ? body.quantity
        : 0;

    if (quantity < 1 || quantity > 50) {
      return NextResponse.json(
        { error: "Quantity must be between 1 and 50." },
        { status: 400 }
      );
    }

    const existing = await prisma.cartItem.findFirst({
      where: { id, userId: session.user.id },
      select: { id: true },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Cart item not found." },
        { status: 404 }
      );
    }

    const updated = await prisma.cartItem.update({
      where: { id },
      data: { quantity },
    });

    const aggregate = await prisma.cartItem.aggregate({
      where: { userId: session.user.id },
      _sum: { quantity: true },
    });

    return NextResponse.json({
      item: {
        id: updated.id,
        quantity: updated.quantity,
      },
      totalCount: aggregate._sum.quantity ?? 0,
    });
  } catch (error) {
    console.error("Error updating cart item:", error);
    return NextResponse.json(
      { error: "Unable to update cart item." },
      { status: 500 }
    );
  }
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 }
    );
  }

  try {
    const { id } = await params;

    const existing = await prisma.cartItem.findFirst({
      where: { id, userId: session.user.id },
      select: { id: true },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Cart item not found." },
        { status: 404 }
      );
    }

    await prisma.cartItem.delete({ where: { id } });

    const aggregate = await prisma.cartItem.aggregate({
      where: { userId: session.user.id },
      _sum: { quantity: true },
    });

    return NextResponse.json({
      deleted: true,
      id,
      totalCount: aggregate._sum.quantity ?? 0,
    });
  } catch (error) {
    console.error("Error deleting cart item:", error);
    return NextResponse.json(
      { error: "Unable to remove cart item." },
      { status: 500 }
    );
  }
}
