import { NextResponse } from "next/server";
import { getServerSession, type Session } from "next-auth";
import { Role } from "@prisma/client";
import { authOptions } from "@/lib/auth";

export async function requireAdminSession(): Promise<
  | { session: Session; errorResponse: null }
  | { session: null; errorResponse: NextResponse }
> {
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    return {
      session: null,
      errorResponse: NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      ),
    };
  }

  if (session.user.role !== Role.ADMIN) {
    return {
      session: null,
      errorResponse: NextResponse.json(
        { error: "Admin access required." },
        { status: 403 }
      ),
    };
  }

  return { session, errorResponse: null };
}
