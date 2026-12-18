import { getToken } from "next-auth/jwt";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { sanitizeCallbackUrl } from "@/lib/auth/redirects";

const PUBLIC_PATHS = ["/login", "/api/auth", "/api/health"];
const AUTHENTICATED_SHARED_PATHS = ["/profile", "/access-denied"];

function matchesPrefix(pathname: string, prefixes: string[]): boolean {
  return prefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

export async function proxy(req: NextRequest) {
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
    const response = NextResponse.next();
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  }

  // Read only. A slow dashboard prefetch must never set a fresh session
  // cookie after a concurrent sign-out has already cleared it.
  const sessionUser = await getToken({
    req,
    secret: process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET,
    secureCookie: req.nextUrl.protocol === "https:",
  });

  if (!sessionUser?.id) {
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
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
