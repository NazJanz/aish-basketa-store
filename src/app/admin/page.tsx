import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { Role } from "@prisma/client";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { resolveProductInStock } from "@/lib/format";
import { resolveOrderPaymentMeta } from "@/lib/orders";
import {
  AdminDashboardClient,
  type AdminOrder,
  type AdminProduct,
  type AdminReview,
} from "@/components/AdminDashboardClient";

export const metadata: Metadata = {
  title: "Admin Dashboard",
  description:
    "Manage Aish Basketa gift baskets, product photos, PKR pricing, and customer orders.",
};

function AdminLoadingSkeleton() {
  return (
    <div className="min-h-[75vh] mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="h-10 w-72 animate-pulse rounded-xl bg-beige-light" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="h-24 animate-pulse rounded-2xl border border-border-beige bg-card"
          />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="lg:col-span-5 h-[520px] animate-pulse rounded-3xl border border-border-beige bg-card" />
        <div className="lg:col-span-7 h-[520px] animate-pulse rounded-3xl border border-border-beige bg-card" />
      </div>
    </div>
  );
}

async function AdminDashboardLoader() {
  const session = await getServerSession(authOptions);

  if (!session?.user || session.user.role !== Role.ADMIN) {
    redirect("/login?callbackUrl=/admin");
  }

  const reviewDelegate = (
    prisma as unknown as {
      review?: {
        findMany?: (args: {
          orderBy: { createdAt: "desc" };
        }) => Promise<
          Array<{
            id: string;
            customerName: string;
            customerEmail: string | null;
            rating: number;
            message: string;
            createdAt: Date | string;
          }>
        >;
      };
    }
  ).review;

  const [products, orders, rawPaymentRows, reviews] = await Promise.all([
    prisma.product.findMany({
      orderBy: { createdAt: "desc" },
    }),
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
    typeof reviewDelegate?.findMany === "function"
      ? reviewDelegate.findMany({
          orderBy: { createdAt: "desc" },
        })
      : prisma.$queryRaw<
          Array<{
            id: string;
            customerName: string;
            customerEmail: string | null;
            rating: number;
            message: string;
            createdAt: Date | string;
          }>
        >`
          SELECT id, customerName, customerEmail, rating, message, createdAt
          FROM Review
          ORDER BY createdAt DESC
        `,
  ]);

  const rawPaymentById = new Map(rawPaymentRows.map((row) => [row.id, row]));

  const serializedProducts: AdminProduct[] = products.map((product) => ({
    id: product.id,
    name: product.name,
    slug: product.slug,
    description: product.description,
    price: Number(product.price),
    imageUrl: product.imageUrl,
    category: product.category,
    isCustomizable: product.isCustomizable,
    customOptions: product.customOptions,
    inStock: resolveProductInStock(product),
    stock: product.stock,
    isFeatured: product.isFeatured,
    isActive: product.isActive,
    createdAt: product.createdAt.toISOString(),
  }));

  const serializedOrders: AdminOrder[] = orders.map((order) => {
    const rawPayment = rawPaymentById.get(order.id);
    const paymentMeta = resolveOrderPaymentMeta({
      paymentMethod: order.paymentMethod ?? rawPayment?.paymentMethod,
      paymentStatus: order.paymentStatus ?? rawPayment?.paymentStatus,
      giftNote: order.giftNote,
    });

    return {
      id: order.id,
      orderNumber: order.orderNumber,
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
      transactionId: order.transactionId ?? rawPayment?.transactionId ?? null,
      paymentProofUrl:
        order.paymentProofUrl ?? rawPayment?.paymentProofUrl ?? null,
      status: order.status,
      createdAt: order.createdAt.toISOString(),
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
  });

  const serializedReviews: AdminReview[] = reviews.map((review) => ({
    id: review.id,
    customerName: review.customerName,
    customerEmail: review.customerEmail ?? null,
    rating: Number(review.rating),
    message: review.message,
    createdAt:
      review.createdAt instanceof Date
        ? review.createdAt.toISOString()
        : new Date(review.createdAt).toISOString(),
  }));

  return (
    <AdminDashboardClient
      adminName={session.user.name || session.user.email || "Admin"}
      initialProducts={serializedProducts}
      initialOrders={serializedOrders}
      initialReviews={serializedReviews}
    />
  );
}

export default function AdminPage() {
  return (
    <Suspense fallback={<AdminLoadingSkeleton />}>
      <AdminDashboardLoader />
    </Suspense>
  );
}
