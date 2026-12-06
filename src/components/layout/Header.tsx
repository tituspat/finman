"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { Bell, ChevronDown, Compass, Mail, Sparkles } from "lucide-react";
import { format } from "date-fns";
import { id } from "date-fns/locale";
import NotificationDrawer, { NotificationItem } from "./NotificationDrawer";

interface AuthUser {
  id: string;
  name: string;
  email: string;
  timezone: string;
}

export default function Header() {
  const todayFormatted = format(new Date(), "EEEE, d MMMM yyyy", { locale: id });
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  // Profile menu state
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const fetchUser = async () => {
    try {
      const res = await fetch("/api/auth/me");
      const json = await res.json();
      if (json.success && json.user) {
        setUser(json.user);
      }
    } catch (err) {
      console.error("Error fetching profile:", err);
    }
  };

  const fetchNotifications = async () => {
    try {
      const res = await fetch("/api/notifications");
      const json = await res.json();
      if (json.success) {
        setNotifications(json.data || []);
        setUnreadCount(json.unreadCount || 0);
      }
    } catch (err) {
      console.error("Error fetching notifications:", err);
    }
  };

  useEffect(() => {
    fetchUser();
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 60000);
    return () => clearInterval(interval);
  }, []);

  // Close menu on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const initials = user?.name
    ? user.name
        .split(" ")
        .map((n) => n[0])
        .slice(0, 2)
        .join("")
        .toUpperCase()
    : "FM";

  return (
    <>
      <header className="sticky top-0 z-40 bg-zinc-950/80 backdrop-blur-md border-b border-zinc-800/80 px-4 py-3 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2.5 group">
          <div className="w-9 h-9 rounded-xl overflow-hidden border border-emerald-500/30 shadow-md shadow-emerald-500/15 bg-zinc-950 shrink-0 group-hover:border-emerald-400/60 transition-colors">
            <img
              src="/logo.png"
              alt="FinMan Logo"
              width={36}
              height={36}
              className="w-full h-full object-cover"
            />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-base tracking-tight text-white">FinMan</span>
              <span className="text-[10px] bg-emerald-500/10 text-emerald-400 font-medium px-1.5 py-0.5 rounded border border-emerald-500/20">
                PERSONAL
              </span>
            </div>
            <p className="text-[11px] text-zinc-400 capitalize leading-tight">{todayFormatted}</p>
          </div>
        </Link>

        <div className="flex items-center gap-2">
          {/* Email Auto-Sync Shortcut */}
          <Link
            href="/automation/email"
            title="Auto-Sync Email Bank"
            aria-label="Auto-Sync Email Bank"
            className="p-2 rounded-full hover:bg-zinc-800/80 text-emerald-400 transition-colors"
          >
            <Mail className="w-5 h-5" />
          </Link>

          {/* Notifications button */}
          <button
            type="button"
            onClick={() => setIsDrawerOpen(true)}
            aria-label="Pusat Notifikasi"
            className="relative p-2 rounded-full hover:bg-zinc-800/80 text-zinc-300 transition-colors"
          >
            <Bell className="w-5 h-5" />
            {unreadCount > 0 ? (
              <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-emerald-500 text-black text-[9px] font-black flex items-center justify-center animate-pulse">
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            ) : (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-zinc-700" />
            )}
          </button>

          {/* Quick Menu dropdown (Single-Owner) */}
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              aria-label="Menu Cepat"
              className="flex items-center gap-1.5 p-1 pl-1.5 rounded-full bg-zinc-900 border border-zinc-800 hover:border-zinc-700 transition-colors"
            >
              <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-emerald-600 to-teal-400 text-black font-bold text-xs flex items-center justify-center">
                {initials}
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-zinc-400 mr-1" />
            </button>

            {isMenuOpen && (
              <div className="animate-dropdown-in absolute right-0 mt-2 w-60 rounded-2xl bg-zinc-900/95 backdrop-blur-xl border border-zinc-700/80 shadow-[0_20px_50px_rgba(0,0,0,0.8)] p-2 z-50">
                <div className="px-3 py-2 border-b border-zinc-800/80 mb-1">
                  <p className="text-xs font-bold text-white truncate">
                    {user?.name || "Owner FinMan"}
                  </p>
                  <p className="text-[11px] text-zinc-400 truncate">
                    Mode Pribadi (Tanpa Login)
                  </p>
                </div>

                <div className="space-y-0.5">
                  <Link
                    href="/automation/email"
                    onClick={() => setIsMenuOpen(false)}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-emerald-400 hover:text-emerald-300 hover:bg-emerald-500/10 rounded-xl transition-colors"
                  >
                    <Mail className="w-4 h-4 text-emerald-400" />
                    Auto-Sync Email Bank
                  </Link>

                  <Link
                    href="/analytics#ai-advisor"
                    onClick={() => setIsMenuOpen(false)}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-indigo-400 hover:text-indigo-300 hover:bg-indigo-500/10 rounded-xl transition-colors"
                  >
                    <Sparkles className="w-4 h-4 text-indigo-400" />
                    AI Financial Advisor
                  </Link>

                  <Link
                    href="/onboarding"
                    onClick={() => setIsMenuOpen(false)}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-zinc-300 hover:text-white hover:bg-zinc-800/80 rounded-xl transition-colors"
                  >
                    <Compass className="w-4 h-4 text-emerald-400" />
                    Wizard Onboarding
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      <NotificationDrawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        notifications={notifications}
        onRefresh={fetchNotifications}
      />
    </>
  );
}
