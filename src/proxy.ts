import NextAuth from "next-auth";
import { NextResponse } from "next/server";
import { authConfig } from "@/auth.config";
import { sanitizeCallbackUrl } from "@/lib/auth/redirects";

const { auth } = NextAuth(authConfig);

const PUBLIC_PATHS = ["/login", "/api/auth", "/api/health"];
const AUTHENTICATED_SHARED_PATHS = ["/profile", "/access-denied"];

function matchesPrefix(pathname: string, prefixes: string[]): boolean {
  return prefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

export const proxy = auth((req) => {
  const { pathname, search } = req.nextUrl;

  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/favicon.ico") ||
    matchesPrefix(pathname, PUBLIC_PATHS)
  ) {
    return NextResponse.next();
  }

  // API routes enforce auth and role checks explicitly and return JSON 401/403.
  if (pathname.startsWith("/api/")) {
    return NextResponse.next();
  }

  const sessionUser = req.auth?.user;

  if (!sessionUser) {
    const loginUrl = new URL("/login", req.url);
    const safeCallback = sanitizeCallbackUrl(`${pathname}${search}`);
    loginUrl.searchParams.set("callbackUrl", safeCallback);
    return NextResponse.redirect(loginUrl);
  }

  if (matchesPrefix(pathname, AUTHENTICATED_SHARED_PATHS)) {
    const res = NextResponse.next();
    res.headers.set("Cache-Control", "no-store, no-cache, must-revalidate, private");
    return res;
  }

  // Direct URL protection: only MARKETING users can access planner/overview/activity pages.
  if (sessionUser.role !== "MARKETING") {
    return NextResponse.redirect(new URL("/access-denied", req.url));
  }

  const res = NextResponse.next();
  res.headers.set("Cache-Control", "no-store, no-cache, must-revalidate, private");
  return res;
});

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
