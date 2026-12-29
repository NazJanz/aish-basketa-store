import NextAuth from "next-auth";
import type { NextRequest } from "next/server";
import { createAuthOptions } from "@/lib/auth";

interface NextAuthRouteContext {
  params: Promise<{ nextauth: string[] }>;
}

function getRequestAuthContext(req: NextRequest) {
  const forwardedProto = req.headers
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim()
    .toLowerCase();
  const forwardedHost = req.headers
    .get("x-forwarded-host")
    ?.split(",")[0]
    ?.trim();
  const host = forwardedHost || req.headers.get("host") || req.nextUrl.host;
  const proto =
    forwardedProto || (req.nextUrl.protocol === "https:" ? "https" : "http");
  const isSecure =
    proto === "https" ||
    req.nextUrl.protocol === "https:" ||
    process.env.NODE_ENV === "production";

  return {
    isSecure,
    requestOrigin: host ? `${proto}://${host}` : req.nextUrl.origin,
  };
}

async function handleAuth(req: NextRequest, context: NextAuthRouteContext) {
  const { isSecure, requestOrigin } = getRequestAuthContext(req);
  const handler = NextAuth(
    createAuthOptions({
      isSecure,
      requestOrigin,
    })
  );
  return handler(req, context);
}

export { handleAuth as GET, handleAuth as POST };
