import { NextRequest, NextResponse } from "next/server";

export const AUTH_ROUTES = [
  "/login",
  "/signup",
  "/forgot-password",
  "/confirm-account",
  "/reset-password",
] as const;

export const PROTECTED_ROUTES: readonly string[] = [];

export function isAuthRoute(pathname: string): boolean {
  return AUTH_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`),
  );
}

export function isProtectedRoute(pathname: string): boolean {
  return PROTECTED_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`),
  );
}

export function proxy(req: NextRequest) {
  const hasSessionCookie = req.cookies.has("access_token");
  const { pathname } = req.nextUrl;

  if (hasSessionCookie && isAuthRoute(pathname)) {
    return NextResponse.redirect(new URL("/", req.url));
  }

  if (!hasSessionCookie && isProtectedRoute(pathname)) {
    return NextResponse.redirect(
      new URL(
        `/login?returnTo=${encodeURIComponent(pathname)}`,
        req.url,
      ),
    );
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|icons).*)"],
};
