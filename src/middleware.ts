import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { jwtVerify } from "jose";

const SESSION_COOKIE_NAME = "finman_session";

const PUBLIC_PAGE_ROUTES = ["/login", "/register"];

const PUBLIC_API_ROUTES = [
  "/api/auth/login",
  "/api/auth/register",
  "/api/auth/logout",
  "/api/auth/demo",
  "/api/auth/me",
  "/api/webhooks/email-transaction",
  "/api/internal/cron/process-subscriptions",
];

function getSecretKey(): Uint8Array | null {
  const secret =
    process.env.APP_SECRET ||
    (process.env.NODE_ENV !== "production"
      ? "finman-super-secret-key-at-least-32-characters-long!"
      : "");

  if (!secret || secret.length < 32) {
    return null;
  }
  return new TextEncoder().encode(secret);
}

async function hasValidSession(request: NextRequest): Promise<boolean> {
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return false;

  const secretKey = getSecretKey();
  if (!secretKey) return false;

  try {
    const { payload } = await jwtVerify(token, secretKey);
    return Boolean(payload?.userId);
  } catch {
    return false;
  }
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const isPublicPage = PUBLIC_PAGE_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`)
  );
  const isPublicApi = PUBLIC_API_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`)
  );
  const isApiRoute = pathname.startsWith("/api/");

  // Izinkan public API routes (auth, webhook HMAC, cron Bearer token)
  if (isPublicApi) {
    return NextResponse.next();
  }

  const authenticated = await hasValidSession(request);

  // Jika sudah login, arahkan /login dan /register ke Beranda
  if (isPublicPage) {
    if (authenticated) {
      return NextResponse.redirect(new URL("/", request.url));
    }
    return NextResponse.next();
  }

  // Tolak akses jika belum login
  if (!authenticated) {
    if (isApiRoute) {
      return NextResponse.json(
        { success: false, error: "Unauthorized: Silakan login terlebih dahulu" },
        { status: 401 }
      );
    }

    const loginUrl = new URL("/login", request.url);
    if (pathname !== "/") {
      loginUrl.searchParams.set("next", pathname);
    }
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Jalankan middleware di semua path KECUALI aset statis, PWA files, dan internal Next.js
     */
    "/((?!_next/static|_next/image|favicon.ico|manifest.json|sw.js|icon-192.png|icon-512.png|robots.txt).*)",
  ],
};
