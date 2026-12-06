import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * Single-Owner Mode Middleware:
 * Aplikasi berjalan langsung tanpa login atau pendaftaran user.
 * Rute lama /login dan /register otomatis diarahkan ke Beranda (/).
 */
export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname === "/login" || pathname.startsWith("/login/") || pathname === "/register" || pathname.startsWith("/register/")) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|manifest.json|sw.js|logo.png|apple-touch-icon.png|icon-192.png|icon-512.png|robots.txt).*)",
  ],
};
