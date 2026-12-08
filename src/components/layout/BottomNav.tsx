"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, ReceiptText, Plus, CreditCard, Repeat, PieChart } from "lucide-react";

interface BottomNavProps {
  onOpenQuickAdd?: () => void;
}

export default function BottomNav({ onOpenQuickAdd }: BottomNavProps) {
  const pathname = usePathname();

  const navItems = [
    { href: "/", label: "Beranda", icon: Home },
    { href: "/transactions", label: "Transaksi", icon: ReceiptText },
    { href: "/debts", label: "Hutang", icon: CreditCard },
    { href: "/subscriptions", label: "Langganan", icon: Repeat },
    { href: "/analytics", label: "Alokasi", icon: PieChart },
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 bg-zinc-950/95 backdrop-blur-lg border-t border-zinc-800 max-w-[480px] mx-auto px-2 pt-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom))] flex items-center justify-around">
      {navItems.map((item, idx) => {
        const Icon = item.icon;
        const isActive = pathname === item.href;

        return (
          <Link
            key={item.href}
            href={item.href}
            className={`flex flex-col items-center justify-center py-1 px-2 rounded-xl transition-all ${
              isActive
                ? "text-emerald-400 font-semibold"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            <Icon className={`w-5 h-5 mb-0.5 ${isActive ? "stroke-[2.5]" : "stroke-2"}`} />
            <span className="text-[10px] tracking-tight">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

