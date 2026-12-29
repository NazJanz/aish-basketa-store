"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import {
  Gift,
  Lock,
  LogOut,
  Menu,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  User,
  X,
} from "lucide-react";
import { useCart } from "@/components/CartContext";

const PUBLIC_NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/products", label: "Shop Baskets" },
  { href: "/orders", label: "Track Order" },
];

export function Navbar() {
  const pathname = usePathname();
  const { data: session, status } = useSession();
  const { cartCount } = useCart();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMounted(true);
  }, []);

  const isAdmin =
    mounted &&
    status === "authenticated" &&
    session?.user?.role === "ADMIN";
  const adminHref = isAdmin ? "/admin" : "/login";
  const adminLabel = isAdmin ? "Dashboard" : "Admin";
  const displayedCartCount = mounted ? cartCount : 0;
  const visibleNavLinks = isAdmin
    ? PUBLIC_NAV_LINKS.filter((link) => link.href === "/")
    : PUBLIC_NAV_LINKS;

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  };
  const isAdminRouteActive = isActive("/admin") || isActive("/login");

  return (
    <header className="sticky top-0 z-50 border-b border-gold bg-beige shadow-[0_2px_12px_rgba(74,10,21,0.15)]">
      {/* Darkest maroon announcement bar with gold accent */}
      <div className="bg-maroon-darkest text-gold text-xs py-2 px-4 text-center tracking-wide border-b border-gold/20">
        <span className="inline-flex items-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5 text-gold" />
          Handmade Gift Hampers Delivered Nationwide Across Pakistan &middot;
          Cash on Delivery &amp; Raast / Bank Transfer
        </span>
      </div>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-20 items-center justify-between gap-4">
          {/* Brand Logo */}
          <Link
            href="/"
            className="group flex shrink-0 items-center gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-maroon focus-visible:ring-offset-2 focus-visible:ring-offset-beige"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-beige-light border border-gold text-maroon transition-transform duration-200 group-hover:scale-105">
              <Gift className="h-5 w-5" />
            </span>
            <div className="flex flex-col">
              <span className="font-serif text-xl sm:text-2xl font-semibold tracking-tight text-maroon leading-none">
                Aish Basketa
              </span>
              <span className="text-[10px] uppercase tracking-[0.22em] text-muted mt-1">
                Handcrafted Hampers &middot; PK
              </span>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-7">
            {visibleNavLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={`text-sm font-medium transition-colors duration-200 relative py-1 ${
                  isActive(link.href)
                    ? "text-maroon after:absolute after:bottom-0 after:left-0 after:right-0 after:h-[2px] after:bg-gold after:rounded-full"
                    : "text-maroon hover:text-maroon-dark"
                }`}
              >
                {link.label}
              </Link>
            ))}

            {!isAdmin && (
              <Link
                href="/reviews"
                className={`group inline-flex items-center gap-1.5 rounded-full border border-maroon px-3.5 py-1.5 text-xs font-semibold tracking-wide transition-colors duration-200 ${
                  isActive("/reviews")
                    ? "bg-maroon text-beige shadow-xs"
                    : "bg-transparent text-maroon hover:bg-maroon hover:text-beige"
                }`}
              >
                <Star
                  className={`h-3.5 w-3.5 transition-colors duration-200 ${
                    isActive("/reviews")
                      ? "fill-gold text-gold"
                      : "fill-maroon text-maroon group-hover:fill-beige group-hover:text-beige"
                  }`}
                />
                Write a Review
              </Link>
            )}
          </nav>

          {/* Desktop Right Actions */}
          <div className="hidden lg:flex items-center gap-2.5">
            <Link
              href="/cart"
              aria-label="Shopping cart"
              className="relative inline-flex items-center gap-2 rounded-full bg-maroon px-3.5 py-2 text-sm font-semibold text-beige shadow-xs transition-colors duration-200 hover:bg-maroon-dark"
            >
              <ShoppingBag className="h-4 w-4 text-beige" />
              <span>Cart</span>
              <span className="inline-flex min-w-5 h-5 items-center justify-center rounded-full bg-beige px-1.5 text-[11px] font-bold text-maroon">
                {displayedCartCount}
              </span>
            </Link>

            <Link
              href={adminHref}
              aria-label={isAdmin ? "Admin Dashboard" : "Admin Portal"}
              className={`group inline-flex items-center gap-1.5 rounded-full border border-gold px-3.5 py-2 text-xs font-semibold tracking-wide shadow-xs transition-colors duration-200 ${
                isAdminRouteActive
                  ? "bg-[#5C1D24] text-beige"
                  : "bg-beige-light text-[#5C1D24] hover:bg-[#5C1D24] hover:text-beige"
              }`}
            >
              {isAdmin ? (
                <ShieldCheck
                  className={`h-3.5 w-3.5 transition-colors duration-200 ${
                    isAdminRouteActive
                      ? "text-gold"
                      : "text-[#5C1D24] group-hover:text-gold"
                  }`}
                />
              ) : (
                <Lock
                  className={`h-3.5 w-3.5 transition-colors duration-200 ${
                    isAdminRouteActive
                      ? "text-gold"
                      : "text-[#5C1D24] group-hover:text-gold"
                  }`}
                />
              )}
              <span>{adminLabel}</span>
            </Link>

            {isAdmin && (
              <div className="flex items-center gap-2 pl-1">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-maroon max-w-[130px] truncate">
                  <User className="h-3.5 w-3.5 text-maroon shrink-0" />
                  <span className="truncate">
                    {session.user.name || session.user.email}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => signOut({ callbackUrl: "/" })}
                  className="inline-flex items-center gap-1.5 rounded-full border border-maroon bg-transparent px-3 py-2 text-xs font-semibold text-maroon transition-colors duration-200 hover:bg-maroon hover:text-beige cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Logout
                </button>
              </div>
            )}
          </div>

          {/* Mobile Right Controls */}
          <div className="flex lg:hidden items-center gap-2">
            <Link
              href="/cart"
              aria-label="Shopping cart"
              className="relative inline-flex items-center justify-center rounded-full bg-maroon p-2.5 text-beige transition-colors duration-200 hover:bg-maroon-dark"
            >
              <ShoppingBag className="h-4.5 w-4.5" />
              {mounted && cartCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-beige border border-gold px-1 text-[10px] font-bold text-maroon">
                  {cartCount}
                </span>
              )}
            </Link>

            <Link
              href={adminHref}
              aria-label={isAdmin ? "Admin Dashboard" : "Admin Portal"}
              className={`group inline-flex items-center gap-1 rounded-full border border-gold px-2.5 py-2 text-xs font-semibold transition-colors duration-200 ${
                isAdminRouteActive
                  ? "bg-[#5C1D24] text-beige"
                  : "bg-beige-light text-[#5C1D24] hover:bg-[#5C1D24] hover:text-beige"
              }`}
            >
              {isAdmin ? (
                <ShieldCheck className="h-3.5 w-3.5 text-gold shrink-0" />
              ) : (
                <Lock className="h-3.5 w-3.5 shrink-0 transition-colors duration-200 group-hover:text-gold" />
              )}
              <span className="hidden min-[380px]:inline">{adminLabel}</span>
            </Link>

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
              className="inline-flex items-center justify-center rounded-full border border-maroon/45 bg-beige-light p-2.5 text-maroon transition-colors duration-200 hover:bg-maroon hover:text-beige"
            >
              {mobileOpen ? (
                <X className="h-4.5 w-4.5" />
              ) : (
                <Menu className="h-4.5 w-4.5" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-gold/60 bg-beige-light px-4 pt-3 pb-6 shadow-xl">
          <nav className="flex flex-col space-y-1.5">
            {visibleNavLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className={`rounded-xl px-4 py-3 text-sm font-medium transition-colors duration-200 ${
                  isActive(link.href)
                    ? "bg-maroon text-beige border border-maroon"
                    : "text-maroon hover:bg-beige hover:text-maroon-dark"
                }`}
              >
                {link.label}
              </Link>
            ))}

            {!isAdmin && (
              <Link
                href="/reviews"
                onClick={() => setMobileOpen(false)}
                className={`group inline-flex items-center gap-2 rounded-xl px-4 py-3 text-left text-sm font-semibold border border-maroon transition-colors duration-200 ${
                  isActive("/reviews")
                    ? "bg-maroon text-beige"
                    : "text-maroon bg-transparent hover:bg-maroon hover:text-beige"
                }`}
              >
                <Star
                  className={`h-4 w-4 transition-colors duration-200 ${
                    isActive("/reviews")
                      ? "fill-gold text-gold"
                      : "fill-maroon text-maroon group-hover:fill-beige group-hover:text-beige"
                  }`}
                />
                Write a Review
              </Link>
            )}

            <Link
              href={adminHref}
              onClick={() => setMobileOpen(false)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold border border-gold transition-colors duration-200 ${
                isAdminRouteActive
                  ? "bg-[#5C1D24] text-beige"
                  : "bg-card text-[#5C1D24] hover:bg-[#5C1D24] hover:text-beige"
              }`}
            >
              {isAdmin ? (
                <ShieldCheck className="h-4 w-4 text-gold" />
              ) : (
                <Lock className="h-4 w-4 text-gold" />
              )}
              {isAdmin ? "Admin Dashboard" : "Admin"}
            </Link>
          </nav>

          {isAdmin && (
            <div className="mt-4 pt-4 border-t border-border-beige flex flex-col gap-2.5">
              <div className="flex items-center gap-2 px-4 py-1 text-sm text-muted">
                <User className="h-4 w-4 text-maroon" />
                <span className="truncate">
                  Signed in as{" "}
                  <strong className="text-maroon">
                    {session.user.name || session.user.email}
                  </strong>
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  void signOut({ callbackUrl: "/" });
                }}
                className="inline-flex items-center justify-center gap-2 rounded-full border border-maroon bg-transparent px-4 py-2.5 text-sm font-medium text-maroon transition-colors duration-200 hover:bg-maroon hover:text-beige cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
                Logout
              </button>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
