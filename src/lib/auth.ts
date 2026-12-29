import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";

export interface AuthOptionsContext {
  isSecure?: boolean;
  requestOrigin?: string;
}

export function createAuthOptions(
  context: AuthOptionsContext = {}
): NextAuthOptions {
  const isSecure =
    typeof context.isSecure === "boolean"
      ? context.isSecure
      : process.env.NODE_ENV === "production";
  const requestOrigin = context.requestOrigin;

  return {
    session: {
      strategy: "jwt",
    },
    pages: {
      signIn: "/login",
    },
    secret: process.env.NEXTAUTH_SECRET,
    cookies: {
      sessionToken: {
        name: "next-auth.session-token",
        options: {
          httpOnly: true,
          sameSite: "lax",
          path: "/",
          secure: isSecure,
        },
      },
      callbackUrl: {
        name: "next-auth.callback-url",
        options: {
          httpOnly: true,
          sameSite: "lax",
          path: "/",
          secure: isSecure,
        },
      },
      csrfToken: {
        name: "next-auth.csrf-token",
        options: {
          httpOnly: true,
          sameSite: "lax",
          path: "/",
          secure: isSecure,
        },
      },
    },
    providers: [
      CredentialsProvider({
        name: "Credentials",
        credentials: {
          email: {
            label: "Email",
            type: "email",
            placeholder: "you@example.com",
          },
          password: {
            label: "Password",
            type: "password",
          },
        },
        async authorize(credentials) {
          const rawEmail =
            typeof credentials?.email === "string" ? credentials.email : "";
          const rawPassword =
            typeof credentials?.password === "string"
              ? credentials.password
              : "";

          const normalizedEmail = rawEmail.trim().toLowerCase();

          if (!normalizedEmail || !rawPassword) {
            throw new Error("Please enter both your email and password.");
          }

          const user = await prisma.user.findUnique({
            where: { email: normalizedEmail },
          });

          if (!user || !user.password) {
            throw new Error("Invalid email or password");
          }

          const isPasswordValid = await bcrypt.compare(
            rawPassword,
            user.password
          );

          if (!isPasswordValid) {
            throw new Error("Invalid email or password");
          }

          return {
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role,
          };
        },
      }),
    ],
    callbacks: {
      async jwt({ token, user }) {
        if (user) {
          token.id = user.id;
          token.role = user.role;
        }
        return token;
      },
      async session({ session, token }) {
        if (session.user) {
          session.user.id = token.id;
          session.user.role = token.role;
        }
        return session;
      },
      async redirect({ url, baseUrl }) {
        const effectiveOrigin = requestOrigin || baseUrl;

        if (url.startsWith("/")) {
          return `${effectiveOrigin}${url}`;
        }

        try {
          const parsed = new URL(url);
          if (
            parsed.origin === effectiveOrigin ||
            parsed.origin === baseUrl ||
            parsed.hostname.endsWith(".trycloudflare.com")
          ) {
            return url;
          }
        } catch {
          // Fall back to current origin
        }

        return effectiveOrigin;
      },
    },
  };
}

export const authOptions: NextAuthOptions = createAuthOptions();
