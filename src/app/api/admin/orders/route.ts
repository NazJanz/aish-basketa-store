import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";
import { resolveOrderPaymentMeta } from "@/lib/orders";

export async function GET() {
  const { errorResponse } = await requireAdminSession();
  if (errorResponse) return errorResponse;

  try {
    const [orders, rawPaymentRows] = await Promise.all([
      prisma.order.findMany({
        include: {
          items: {
            orderBy: { createdAt: "asc" },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.$queryRaw<
        Array<{
          id: string;
          paymentMethod: string | null;
          paymentStatus: string | null;
          transactionId: string | null;
          paymentProofUrl: string | null;
        }>
      >`SELECT id, paymentMethod, paymentStatus, transactionId, paymentProofUrl FROM \`Order\``,
    ]);

    const rawPaymentById = new Map(
      rawPaymentRows.map((row) => [row.id, row])
    );

    return NextResponse.json(
      {
        orders: orders.map((order) => {
          const rawPayment = rawPaymentById.get(order.id);
          const paymentMeta = resolveOrderPaymentMeta({
            paymentMethod: order.paymentMethod ?? rawPayment?.paymentMethod,
            paymentStatus: order.paymentStatus ?? rawPayment?.paymentStatus,
            giftNote: order.giftNote,
          });

          return {
            id: order.id,
            orderNumber: order.orderNumber,
            userId: order.userId,
            customerName: order.customerName,
            customerEmail: order.customerEmail,
            customerPhone: order.customerPhone,
            shippingAddress: order.shippingAddress,
            giftNote: order.giftNote,
            subtotal: Number(order.subtotal),
            shippingCost: Number(order.shippingCost),
            totalAmount: Number(order.totalAmount),
            paymentMethod: paymentMeta.paymentMethod,
            paymentStatus: paymentMeta.paymentStatus,
            transactionId:
              order.transactionId ?? rawPayment?.transactionId ?? null,
            paymentProofUrl:
              order.paymentProofUrl ?? rawPayment?.paymentProofUrl ?? null,
            status: order.status,
            createdAt: order.createdAt.toISOString(),
            updatedAt: order.updatedAt.toISOString(),
            items: order.items.map((item) => ({
              id: item.id,
              productId: item.productId,
              productName: item.productName,
              quantity: item.quantity,
              unitPrice: Number(item.unitPrice),
              totalPrice: Number(item.totalPrice),
              customConfig: item.customConfig,
            })),
          };
        }),
      },
      {
        headers: {
          "Cache-Control": "no-store, max-age=0",
        },
      }
    );
  } catch (error) {
    console.error("Admin GET orders error:", error);
    return NextResponse.json(
      { error: "Unable to load orders." },
      { status: 500 }
    );
  }
}
