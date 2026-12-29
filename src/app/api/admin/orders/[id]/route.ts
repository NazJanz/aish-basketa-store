import { NextResponse } from "next/server";
import { OrderStatus, PaymentStatus } from "@prisma/client";
import { requireAdminSession } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";
import {
  resolveOrderPaymentMeta,
  type OrderPaymentStatus,
} from "@/lib/orders";

const VALID_STATUSES = new Set<string>(Object.values(OrderStatus));
const VALID_PAYMENT_STATUSES = new Set<string>(Object.values(PaymentStatus));

interface RouteContext {
  params: Promise<{ id: string }>;
}

interface PatchOrderBody {
  status?: string;
  paymentStatus?: string;
  markAsPaid?: boolean;
}

export async function PATCH(request: Request, { params }: RouteContext) {
  try {
    const { errorResponse } = await requireAdminSession();
    if (errorResponse) return errorResponse;

    const { id } = await params;

    let body: PatchOrderBody;
    try {
      body = (await request.json()) as PatchOrderBody;
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON payload." },
        { status: 400 }
      );
    }

    const wantsMarkAsPaid =
      body.markAsPaid === true || body.paymentStatus === PaymentStatus.PAID;

    if (body.status !== undefined && !VALID_STATUSES.has(body.status)) {
      return NextResponse.json(
        {
          error: `Invalid order status. Allowed values: ${Object.values(OrderStatus).join(", ")}`,
        },
        { status: 400 }
      );
    }

    if (
      body.paymentStatus !== undefined &&
      !VALID_PAYMENT_STATUSES.has(body.paymentStatus)
    ) {
      return NextResponse.json(
        {
          error: `Invalid payment status. Allowed values: ${Object.values(PaymentStatus).join(", ")}`,
        },
        { status: 400 }
      );
    }

    if (!body.status && !body.paymentStatus && !wantsMarkAsPaid) {
      return NextResponse.json(
        { error: "Please provide a status or paymentStatus to update." },
        { status: 400 }
      );
    }

    const existing = await prisma.order.findUnique({
      where: { id },
    });

    if (!existing) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }

    const rawPaymentRows = await prisma.$queryRaw<
      Array<{ paymentMethod: string | null; paymentStatus: string | null }>
    >`SELECT paymentMethod, paymentStatus FROM \`Order\` WHERE id = ${id} LIMIT 1`;
    const rawPayment = rawPaymentRows[0];

    const currentMeta = resolveOrderPaymentMeta({
      paymentMethod: existing.paymentMethod ?? rawPayment?.paymentMethod,
      paymentStatus: existing.paymentStatus ?? rawPayment?.paymentStatus,
      giftNote: existing.giftNote,
    });

    let nextPaymentStatus: OrderPaymentStatus = currentMeta.paymentStatus;
    if (wantsMarkAsPaid) {
      nextPaymentStatus = "PAID";
    } else if (body.paymentStatus) {
      nextPaymentStatus = body.paymentStatus as OrderPaymentStatus;
    }

    let nextStatus: OrderStatus = existing.status;
    if (body.status) {
      nextStatus = body.status as OrderStatus;
    } else if (wantsMarkAsPaid && existing.status === OrderStatus.PENDING) {
      nextStatus = OrderStatus.CONFIRMED;
    }

    const shouldUpdatePaymentStatus =
      wantsMarkAsPaid || body.paymentStatus !== undefined;

    let updated;
    try {
      updated = await prisma.order.update({
        where: { id },
        data: {
          status: nextStatus,
          ...(shouldUpdatePaymentStatus
            ? { paymentStatus: nextPaymentStatus as PaymentStatus }
            : {}),
        },
      });
    } catch (updateErr) {
      const message =
        updateErr instanceof Error ? updateErr.message : String(updateErr);
      if (
        message.includes("paymentStatus") ||
        message.includes("Unknown argument")
      ) {
        // Fallback if a long-running dev server holds an older cached PrismaClient
        updated = await prisma.order.update({
          where: { id },
          data: { status: nextStatus },
        });
        if (shouldUpdatePaymentStatus) {
          await prisma.$executeRaw`
            UPDATE \`Order\`
            SET paymentStatus = ${nextPaymentStatus}
            WHERE id = ${id}
          `;
        }
      } else {
        throw updateErr;
      }
    }

    return NextResponse.json({
      order: {
        id: updated.id,
        orderNumber: updated.orderNumber,
        status: updated.status,
        paymentMethod: currentMeta.paymentMethod,
        paymentStatus: nextPaymentStatus,
        updatedAt: updated.updatedAt.toISOString(),
      },
    });
  } catch (error) {
    console.error("Admin PATCH order error:", error);
    return NextResponse.json(
      { error: "Failed to update order status." },
      { status: 500 }
    );
  }
}
