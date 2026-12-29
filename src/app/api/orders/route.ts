import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { getServerSession } from "next-auth";
import { OrderStatus, PaymentStatus, type Prisma } from "@prisma/client";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { parseCustomOptions, resolveProductInStock } from "@/lib/format";
import {
  calculateShippingPkr,
  encodeOrderGiftNote,
  normalizePaymentMethod,
  resolveOrderPaymentMeta,
  type OrderPaymentStatus,
  type PaymentMethod,
} from "@/lib/orders";
import { sendOrderConfirmationEmails } from "@/lib/email";

interface IncomingOrderItem {
  productId?: string;
  quantity?: number;
  customConfig?: Prisma.InputJsonValue | null;
}

interface CreateOrderBody {
  customerName?: string;
  customerEmail?: string;
  email?: string;
  customerPhone?: string;
  phone?: string;
  city?: string;
  address?: string;
  orderNotes?: string;
  paymentMethod?: PaymentMethod | string;
  transactionId?: string;
  paymentProofUrl?: string;
  items?: IncomingOrderItem[];
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function computeVerifiedAddOnsTotal(
  customConfig: unknown,
  productCustomOptions: Prisma.JsonValue | null
): number {
  if (
    !customConfig ||
    typeof customConfig !== "object" ||
    Array.isArray(customConfig)
  ) {
    return 0;
  }

  const rawAddOns = (customConfig as Record<string, unknown>).addOns;
  if (!Array.isArray(rawAddOns) || rawAddOns.length === 0) {
    return 0;
  }

  const allowedAddOns = parseCustomOptions(productCustomOptions).addOns;
  const allowedByName = new Map(
    allowedAddOns.map((a) => [a.name.toLowerCase(), a.pricePkr])
  );

  let total = 0;
  const counted = new Set<string>();

  for (const entry of rawAddOns) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue;
    const name =
      typeof (entry as Record<string, unknown>).name === "string"
        ? ((entry as Record<string, unknown>).name as string).trim()
        : "";
    if (!name) continue;
    const lower = name.toLowerCase();
    if (counted.has(lower)) continue;

    if (lower.includes("fairy lights")) {
      total += 180;
      counted.add(lower);
      continue;
    }

    const matchedPrice = allowedByName.get(lower);
    if (typeof matchedPrice === "number") {
      total += matchedPrice;
      counted.add(lower);
    }
  }

  return total;
}

function generateOrderNumber(): string {
  const year = new Date().getFullYear();
  const suffix = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `AB-${year}-${suffix}`;
}

export async function GET(request: Request) {
  const session = await getServerSession(authOptions);

  try {
    const { searchParams } = new URL(request.url);
    const orderNumber = searchParams.get("orderNumber")?.trim();
    const lookup =
      searchParams.get("lookup")?.trim() ||
      searchParams.get("email")?.trim() ||
      searchParams.get("phone")?.trim() ||
      "";

    if (orderNumber) {
      const order = await prisma.order.findUnique({
        where: { orderNumber },
        include: {
          items: {
            orderBy: { createdAt: "asc" },
          },
        },
      });

      if (!order) {
        return NextResponse.json(
          { error: "No order found with that order number." },
          { status: 404 }
        );
      }

      const rawPaymentRows = await prisma.$queryRaw<
        Array<{
          paymentMethod: string | null;
          paymentStatus: string | null;
          transactionId: string | null;
          paymentProofUrl: string | null;
        }>
      >`SELECT paymentMethod, paymentStatus, transactionId, paymentProofUrl FROM \`Order\` WHERE id = ${order.id} LIMIT 1`;
      const rawPayment = rawPaymentRows[0];
      const paymentMeta = resolveOrderPaymentMeta({
        paymentMethod: order.paymentMethod ?? rawPayment?.paymentMethod,
        paymentStatus: order.paymentStatus ?? rawPayment?.paymentStatus,
        giftNote: order.giftNote,
      });

      return NextResponse.json(
        {
          orders: [
            {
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
              transactionId:
                order.transactionId ?? rawPayment?.transactionId ?? null,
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
            },
          ],
        },
        { headers: { "Cache-Control": "no-store, max-age=0" } }
      );
    }

    if (lookup) {
      const normalizedEmail = lookup.toLowerCase();
      const digitsOnly = lookup.replace(/\D/g, "");
      const normalizedPhone =
        digitsOnly.startsWith("92") && digitsOnly.length === 12
          ? `0${digitsOnly.slice(2)}`
          : digitsOnly;

      let matchedOrders = await prisma.order.findMany({
        where: lookup.includes("@")
          ? { customerEmail: normalizedEmail }
          : normalizedPhone.length >= 7
            ? {
                OR: [
                  { customerPhone: { contains: normalizedPhone.slice(-7) } },
                  { customerPhone: { contains: lookup } },
                  { orderNumber: lookup },
                ],
              }
            : {
                OR: [
                  { orderNumber: lookup },
                  { customerEmail: normalizedEmail },
                  { customerPhone: lookup },
                ],
              },
        include: {
          items: {
            orderBy: { createdAt: "asc" },
          },
        },
        orderBy: { createdAt: "desc" },
      });

      if (!lookup.includes("@") && normalizedPhone.length >= 7) {
        matchedOrders = matchedOrders.filter((candidate) => {
          if (candidate.orderNumber.toLowerCase() === lookup.toLowerCase()) {
            return true;
          }
          const rawDigits = (candidate.customerPhone ?? "").replace(/\D/g, "");
          const storedPhone =
            rawDigits.startsWith("92") && rawDigits.length === 12
              ? `0${rawDigits.slice(2)}`
              : rawDigits;
          return (
            storedPhone === normalizedPhone ||
            storedPhone.endsWith(normalizedPhone) ||
            normalizedPhone.endsWith(storedPhone)
          );
        });
      }

      const rawPaymentRows =
        matchedOrders.length > 0
          ? await prisma.$queryRaw<
              Array<{
                id: string;
                paymentMethod: string | null;
                paymentStatus: string | null;
                transactionId: string | null;
                paymentProofUrl: string | null;
              }>
            >`SELECT id, paymentMethod, paymentStatus, transactionId, paymentProofUrl FROM \`Order\``
          : [];
      const rawPaymentById = new Map(
        rawPaymentRows.map((row) => [row.id, row])
      );

      return NextResponse.json(
        {
          orders: matchedOrders.map((order) => {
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
              transactionId:
                order.transactionId ?? rawPayment?.transactionId ?? null,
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
          }),
        },
        { headers: { "Cache-Control": "no-store, max-age=0" } }
      );
    }

    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Please sign in to view your orders." },
        { status: 401 }
      );
    }

    const [orders, rawPaymentRows] = await Promise.all([
      prisma.order.findMany({
        where: { userId: session.user.id },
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
      >`SELECT id, paymentMethod, paymentStatus, transactionId, paymentProofUrl FROM \`Order\` WHERE userId = ${session.user.id}`,
    ]);
    const rawPaymentById = new Map(rawPaymentRows.map((row) => [row.id, row]));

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
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (error) {
    console.error("GET /api/orders error:", error);
    return NextResponse.json(
      { error: "Unable to load orders." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);

  try {
    let body: CreateOrderBody;
    try {
      body = (await request.json()) as CreateOrderBody;
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON payload." },
        { status: 400 }
      );
    }

    const customerName =
      typeof body.customerName === "string" ? body.customerName.trim() : "";
    const rawEmailInput =
      typeof body.customerEmail === "string"
        ? body.customerEmail
        : typeof body.email === "string"
          ? body.email
          : "";
    const customerEmail = rawEmailInput.trim().toLowerCase();
    const rawPhoneInput =
      typeof body.customerPhone === "string"
        ? body.customerPhone
        : typeof body.phone === "string"
          ? body.phone
          : "";
    const customerPhone = rawPhoneInput.trim();
    const city = typeof body.city === "string" ? body.city.trim() : "";
    const address = typeof body.address === "string" ? body.address.trim() : "";
    const orderNotes =
      typeof body.orderNotes === "string" ? body.orderNotes.trim() : "";
    const paymentMethod: PaymentMethod = normalizePaymentMethod(
      body.paymentMethod
    );
    const isCod = paymentMethod === "COD";
    const initialStatus: OrderStatus = isCod
      ? OrderStatus.CONFIRMED
      : OrderStatus.PENDING;
    const initialPaymentStatus: OrderPaymentStatus = isCod
      ? "COD"
      : "PENDING_VERIFICATION";

    const rawTransactionId =
      typeof body.transactionId === "string"
        ? body.transactionId.trim().slice(0, 120)
        : "";
    const transactionId =
      !isCod && rawTransactionId ? rawTransactionId : null;

    const rawPaymentProofUrl =
      typeof body.paymentProofUrl === "string"
        ? body.paymentProofUrl.trim().slice(0, 500)
        : "";
    const paymentProofUrl =
      !isCod && rawPaymentProofUrl.startsWith("/uploads/")
        ? rawPaymentProofUrl
        : null;

    if (!customerName) {
      return NextResponse.json(
        { error: "Full Name is required." },
        { status: 400 }
      );
    }

    if (!customerPhone) {
      return NextResponse.json(
        { error: "Phone / WhatsApp number is required." },
        { status: 400 }
      );
    }

    if (customerPhone.length < 7) {
      return NextResponse.json(
        { error: "Please enter a valid Pakistani phone / WhatsApp number." },
        { status: 400 }
      );
    }

    if (!customerEmail) {
      return NextResponse.json(
        { error: "Email Address is required." },
        { status: 400 }
      );
    }

    if (!EMAIL_REGEX.test(customerEmail)) {
      return NextResponse.json(
        { error: "Please enter a valid email address for order updates." },
        { status: 400 }
      );
    }

    if (!city || city === "__other__") {
      return NextResponse.json(
        { error: "Delivery City is required." },
        { status: 400 }
      );
    }

    if (!address) {
      return NextResponse.json(
        { error: "Full Delivery Address is required." },
        { status: 400 }
      );
    }

    if (!isCod && (!transactionId || !paymentProofUrl)) {
      return NextResponse.json(
        {
          error:
            "Transaction ID and payment screenshot are required for Raast / Bank Transfer orders.",
        },
        { status: 400 }
      );
    }

    // Gather items: for authenticated users prefer DB cart if items not supplied, or validate supplied items
    let requestedItems: Array<{
      productId: string;
      quantity: number;
      customConfig?: Prisma.InputJsonValue | null;
    }> = [];

    if (Array.isArray(body.items) && body.items.length > 0) {
      for (const item of body.items) {
        const productId =
          typeof item.productId === "string" ? item.productId.trim() : "";
        const quantity =
          typeof item.quantity === "number" && Number.isInteger(item.quantity)
            ? item.quantity
            : 0;
        if (!productId || quantity < 1 || quantity > 50) {
          return NextResponse.json(
            { error: "One or more cart items have an invalid quantity." },
            { status: 400 }
          );
        }
        requestedItems.push({
          productId,
          quantity,
          customConfig: item.customConfig ?? null,
        });
      }
    } else if (session?.user?.id) {
      const dbCartItems = await prisma.cartItem.findMany({
        where: { userId: session.user.id },
      });
      requestedItems = dbCartItems.map((item) => ({
        productId: item.productId,
        quantity: item.quantity,
        customConfig:
          item.customConfig !== null
            ? (item.customConfig as Prisma.InputJsonValue)
            : null,
      }));
    }

    if (requestedItems.length === 0) {
      return NextResponse.json(
        { error: "Your cart is empty. Please add at least one gift basket." },
        { status: 400 }
      );
    }

    // Look up authoritative products from MySQL to compute PKR totals server-side
    const uniqueProductIds = Array.from(
      new Set(requestedItems.map((item) => item.productId))
    );
    const dbProducts = await prisma.product.findMany({
      where: {
        id: { in: uniqueProductIds },
        isActive: true,
      },
    });
    const productById = new Map(dbProducts.map((p) => [p.id, p]));

    let subtotal = 0;
    const orderItemsToCreate: Prisma.OrderItemCreateWithoutOrderInput[] = [];

    for (const item of requestedItems) {
      const product = productById.get(item.productId);
      if (!product) {
        return NextResponse.json(
          {
            error:
              "One of the baskets in your cart is no longer available. Please refresh your cart.",
          },
          { status: 400 }
        );
      }

      if (!resolveProductInStock(product)) {
        return NextResponse.json(
          {
            error: `"${product.name}" is currently out of stock.`,
          },
          { status: 400 }
        );
      }

      const basePrice = Number(product.price);
      const addOnsTotal = computeVerifiedAddOnsTotal(
        item.customConfig,
        product.customOptions
      );
      const unitPrice = basePrice + addOnsTotal;
      const totalPrice = unitPrice * item.quantity;
      subtotal += totalPrice;

      orderItemsToCreate.push({
        product: { connect: { id: product.id } },
        productName: product.name,
        quantity: item.quantity,
        unitPrice: unitPrice.toFixed(2),
        totalPrice: totalPrice.toFixed(2),
        customConfig: item.customConfig ?? undefined,
      });
    }

    const shippingCost = calculateShippingPkr(subtotal);
    const totalAmount = subtotal + shippingCost;
    const shippingAddress = `${address}\nCity: ${city}`;
    const giftNote = encodeOrderGiftNote(paymentMethod, orderNotes);
    const orderNumber = generateOrderNumber();

    const createdOrder = await prisma.$transaction(async (tx) => {
      let order;
      try {
        order = await tx.order.create({
          data: {
            orderNumber,
            userId: session?.user?.id ?? null,
            customerName,
            customerEmail,
            customerPhone,
            shippingAddress,
            giftNote,
            subtotal: subtotal.toFixed(2),
            shippingCost: shippingCost.toFixed(2),
            totalAmount: totalAmount.toFixed(2),
            paymentMethod,
            paymentStatus:
              initialPaymentStatus === "COD"
                ? PaymentStatus.COD
                : PaymentStatus.PENDING_VERIFICATION,
            transactionId,
            paymentProofUrl,
            status: initialStatus,
            items: {
              create: orderItemsToCreate,
            },
          },
          include: {
            items: true,
          },
        });
      } catch (createErr) {
        const message =
          createErr instanceof Error ? createErr.message : String(createErr);
        if (
          message.includes("paymentStatus") ||
          message.includes("paymentMethod") ||
          message.includes("transactionId") ||
          message.includes("paymentProofUrl") ||
          message.includes("Unknown argument")
        ) {
          // Fallback if a long-running dev server holds an older cached PrismaClient
          order = await tx.order.create({
            data: {
              orderNumber,
              userId: session?.user?.id ?? null,
              customerName,
              customerEmail,
              customerPhone,
              shippingAddress,
              giftNote,
              subtotal: subtotal.toFixed(2),
              shippingCost: shippingCost.toFixed(2),
              totalAmount: totalAmount.toFixed(2),
              status: initialStatus,
              items: {
                create: orderItemsToCreate,
              },
            },
            include: {
              items: true,
            },
          });
          await tx.$executeRaw`
            UPDATE \`Order\`
            SET paymentMethod = ${paymentMethod},
                paymentStatus = ${initialPaymentStatus},
                transactionId = ${transactionId},
                paymentProofUrl = ${paymentProofUrl}
            WHERE id = ${order.id}
          `;
        } else {
          throw createErr;
        }
      }

      if (session?.user?.id) {
        await tx.cartItem.deleteMany({
          where: { userId: session.user.id },
        });
      }

      return order;
    });

    const serializedOrder = {
      id: createdOrder.id,
      orderNumber: createdOrder.orderNumber,
      customerName: createdOrder.customerName,
      customerEmail: createdOrder.customerEmail,
      customerPhone: createdOrder.customerPhone,
      shippingAddress: createdOrder.shippingAddress,
      giftNote: createdOrder.giftNote,
      subtotal: Number(createdOrder.subtotal),
      shippingCost: Number(createdOrder.shippingCost),
      totalAmount: Number(createdOrder.totalAmount),
      paymentMethod,
      paymentStatus: initialPaymentStatus,
      transactionId,
      paymentProofUrl,
      status: createdOrder.status,
      createdAt: createdOrder.createdAt.toISOString(),
      items: createdOrder.items.map((item) => ({
        id: item.id,
        productId: item.productId,
        productName: item.productName,
        quantity: item.quantity,
        unitPrice: Number(item.unitPrice),
        totalPrice: Number(item.totalPrice),
        customConfig: item.customConfig,
      })),
    };

    // Safely send customer receipt + admin alert email without ever failing order creation
    await sendOrderConfirmationEmails({
      orderNumber: serializedOrder.orderNumber,
      status: serializedOrder.status,
      paymentStatus: serializedOrder.paymentStatus,
      transactionId: serializedOrder.transactionId,
      paymentProofUrl: serializedOrder.paymentProofUrl,
      customerName: serializedOrder.customerName,
      customerEmail: serializedOrder.customerEmail,
      customerPhone: serializedOrder.customerPhone,
      shippingAddress: serializedOrder.shippingAddress,
      giftNote: serializedOrder.giftNote,
      paymentMethod,
      subtotal: serializedOrder.subtotal,
      shippingCost: serializedOrder.shippingCost,
      totalAmount: serializedOrder.totalAmount,
      items: serializedOrder.items,
    });

    return NextResponse.json({ order: serializedOrder }, { status: 201 });
  } catch (error) {
    console.error("POST /api/orders error:", error);
    return NextResponse.json(
      { error: "Unable to place your order. Please try again." },
      { status: 500 }
    );
  }
}
