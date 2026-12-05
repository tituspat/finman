"use client";

import React, { useEffect } from "react";
import { usePathname } from "next/navigation";
import Header from "./Header";
import BottomNav from "./BottomNav";
import QuickActionFAB from "./QuickActionFAB";

const CHROMELESS_ROUTES = ["/login", "/register", "/onboarding"];

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isChromeless = CHROMELESS_ROUTES.some((route) => pathname.startsWith(route));

  // Registrasi PWA Service Worker (public/sw.js)
  useEffect(() => {
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js")
        .catch((err) => console.error("SW registration failed:", err));
    }
  }, []);

  if (isChromeless) {
    return (
      <div className="mobile-container min-h-screen shadow-2xl">
        <main className="px-4 py-6">{children}</main>
      </div>
    );
  }

  return (
    <div className="mobile-container pb-20 shadow-2xl">
      <Header />
      <main className="px-4 py-2">{children}</main>
      <QuickActionFAB />
      <BottomNav />
    </div>
  );
}
