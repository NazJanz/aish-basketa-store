import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { getServerSession } from "next-auth";
import { Prisma } from "@prisma/client";
import { authOptions } from "@/lib/auth";
import { requireAdminSession } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";

interface CreateReviewBody {
  customerName?: string;
  customerEmail?: string;
  rating?: number | string;
  message?: string;
}

interface ReviewRow {
  id: string;
  userId: string | null;
  customerName: string;
  customerEmail: string | null;
  rating: number;
  message: string;
  createdAt: Date | string;
}

function hasReviewDelegate(): boolean {
  const client = prisma as unknown as {
    review?: { findMany?: unknown; create?: unknown };
  };
  return (
    typeof client.review?.findMany === "function" &&
    typeof client.review?.create === "function"
  );
}

function describeServerError(error: unknown): string {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2003") {
      return "Could not link review to user account (foreign key mismatch). Please sign out and sign back in.";
    }
    if (error.code === "P2021") {
      return "The Review database table does not exist yet. Please run npx prisma db push.";
    }
    return `Database error (${error.code}): ${error.message}`;
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return "An unexpected server error occurred while saving your review.";
}

export async function GET() {
  const { errorResponse } = await requireAdminSession();
  if (errorResponse) return errorResponse;

  try {
    let reviews: ReviewRow[];

    if (hasReviewDelegate()) {
      reviews = await prisma.review.findMany({
        orderBy: { createdAt: "desc" },
      });
    } else {
      reviews = await prisma.$queryRaw<ReviewRow[]>`
        SELECT id, userId, customerName, customerEmail, rating, message, createdAt
        FROM Review
        ORDER BY createdAt DESC
      `;
    }

    const totalCount = reviews.length;
    const averageRating =
      totalCount > 0
        ? Number(
            (
              reviews.reduce((sum, r) => sum + Number(r.rating), 0) / totalCount
            ).toFixed(1)
          )
        : 0;

    return NextResponse.json(
      {
        reviews: reviews.map((review) => ({
          id: review.id,
          userId: review.userId,
          customerName: review.customerName,
          customerEmail: review.customerEmail ?? null,
          rating: Number(review.rating),
          message: review.message,
          createdAt:
            review.createdAt instanceof Date
              ? review.createdAt.toISOString()
              : new Date(review.createdAt).toISOString(),
        })),
        totalCount,
        averageRating,
      },
      {
        headers: {
          "Cache-Control": "no-store, max-age=0",
        },
      }
    );
  } catch (error) {
    console.error("Review fetch error:", error);
    return NextResponse.json(
      { error: describeServerError(error) },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);

  try {
    let body: CreateReviewBody;
    try {
      body = (await request.json()) as CreateReviewBody;
    } catch {
      return NextResponse.json(
        { error: "Invalid request payload. Please try again." },
        { status: 400 }
      );
    }

    const numericRating =
      typeof body.rating === "number" ? body.rating : Number(body.rating);
    const rating = Number.isInteger(numericRating) ? numericRating : 0;
    const message =
      typeof body.message === "string" ? body.message.trim() : "";

    if (rating < 1 || rating > 5) {
      return NextResponse.json(
        { error: "Please select a star rating between 1 and 5." },
        { status: 400 }
      );
    }

    if (message.length < 3) {
      return NextResponse.json(
        { error: "Please write at least 3 characters in your review." },
        { status: 400 }
      );
    }

    if (message.length > 1000) {
      return NextResponse.json(
        { error: "Review message must be 1000 characters or fewer." },
        { status: 400 }
      );
    }

    // Safely resolve matching DB user if signed in; guests save with userId = null
    let dbUser: { id: string; name: string | null; email: string } | null = null;
    if (session?.user?.id) {
      dbUser = await prisma.user.findUnique({
        where: { id: session.user.id },
        select: { id: true, name: true, email: true },
      });
    }
    if (!dbUser && session?.user?.email) {
      dbUser = await prisma.user.findUnique({
        where: { email: session.user.email.trim().toLowerCase() },
        select: { id: true, name: true, email: true },
      });
    }

    const customerEmail =
      (typeof body.customerEmail === "string" && body.customerEmail.trim()
        ? body.customerEmail.trim().toLowerCase()
        : null) ??
      dbUser?.email ??
      session?.user?.email?.trim().toLowerCase() ??
      null;

    const submittedName =
      typeof body.customerName === "string" ? body.customerName.trim() : "";

    const customerName =
      submittedName ||
      dbUser?.name?.trim() ||
      session?.user?.name?.trim() ||
      "";

    if (!customerName) {
      return NextResponse.json(
        { error: "Please enter your name to submit a review." },
        { status: 400 }
      );
    }

    const resolvedUserId = dbUser?.id ?? null;

    if (hasReviewDelegate()) {
      const created = await prisma.review.create({
        data: {
          userId: resolvedUserId,
          customerName,
          customerEmail,
          rating,
          message,
        },
      });

      return NextResponse.json(
        {
          review: {
            id: created.id,
            customerName: created.customerName,
            customerEmail: created.customerEmail,
            rating: created.rating,
            message: created.message,
            createdAt: created.createdAt.toISOString(),
          },
        },
        { status: 201 }
      );
    }

    // Fallback when running dev server hasn't restarted after Prisma schema update
    const generatedId = `rev_${crypto.randomBytes(10).toString("hex")}`;
    const now = new Date();

    await prisma.$executeRaw`
      INSERT INTO Review (id, userId, customerName, customerEmail, rating, message, createdAt)
      VALUES (${generatedId}, ${resolvedUserId}, ${customerName}, ${customerEmail}, ${rating}, ${message}, ${now})
    `;

    return NextResponse.json(
      {
        review: {
          id: generatedId,
          customerName,
          customerEmail,
          rating,
          message,
          createdAt: now.toISOString(),
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Review submission error:", error);
    return NextResponse.json(
      { error: describeServerError(error) },
      { status: 500 }
    );
  }
}
