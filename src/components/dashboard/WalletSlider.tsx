"use client";

import React from "react";
import Link from "next/link";
import { Landmark, Smartphone, Banknote, ChevronRight, Plus, PiggyBank } from "lucide-react";
import { formatIDR } from "@/lib/utils";

interface AccountItem {
  id: string;
  name: string;
  type: "CASH" | "BANK" | "EWALLET" | "CREDIT_CARD" | "PAYLATER" | "LOAN";
  institution?: string | null;
  currentBalance: bigint | number;
  includeInNetWorth?: boolean;
  color?: string | null;
}

interface WalletSliderProps {
  accounts: AccountItem[];
}

export default function WalletSlider({ accounts }: WalletSliderProps) {
  const assetAccounts = accounts.filter(
    (a) =>
      (a.type === "CASH" || a.type === "BANK" || a.type === "EWALLET") &&
      a.includeInNetWorth !== false
  );
  const investmentCount = accounts.filter((a) => a.includeInNetWorth === false).length;

  const getIcon = (type: string) => {
    switch (type) {
      case "BANK":
        return <Landmark className="w-4 h-4 text-blue-400" />;
      case "EWALLET":
        return <Smartphone className="w-4 h-4 text-cyan-400" />;
      case "CASH":
      default:
        return <Banknote className="w-4 h-4 text-emerald-400" />;
    }
  };

  return (
    <div className="my-5">
      <div className="flex items-center justify-between mb-3 px-1">
        <h3 className="text-sm font-bold text-white tracking-tight">Wallet & Rekening Saya</h3>
        <Link
          href="/accounts"
          className="text-xs text-emerald-400 hover:text-emerald-300 font-medium flex items-center gap-0.5"
        >
          Lihat Semua <ChevronRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1 px-1">
        {assetAccounts.map((acc) => (
          <Link
            key={acc.id}
            href={`/accounts/${acc.id}`}
            className="flex-shrink-0 w-36 bg-zinc-900 border border-zinc-800 rounded-2xl p-3.5 flex flex-col justify-between hover:border-zinc-700 transition-colors"
          >
            <div className="flex items-center justify-between mb-2">
              <div className="w-7 h-7 rounded-xl bg-zinc-800 flex items-center justify-center">
                {getIcon(acc.type)}
              </div>
              <span className="text-[10px] text-zinc-400 uppercase font-semibold">
                {acc.institution || acc.type}
              </span>
            </div>
            <div>
              <p className="text-xs text-zinc-300 font-medium truncate mb-0.5">{acc.name}</p>
              <p className="text-sm font-bold text-white truncate">{formatIDR(acc.currentBalance)}</p>
            </div>
          </Link>
        ))}

        {/* Quick Add Wallet Card */}
        <Link
          href="/accounts/new"
          className="flex-shrink-0 w-28 border border-dashed border-zinc-800 hover:border-zinc-700 rounded-2xl p-3 flex flex-col items-center justify-center text-zinc-400 hover:text-zinc-200 transition-colors group"
        >
          <div className="w-8 h-8 rounded-full bg-zinc-900 group-hover:bg-zinc-800 flex items-center justify-center mb-1 text-emerald-400">
            <Plus className="w-4 h-4" />
          </div>
          <span className="text-[11px] font-medium text-center">Tambah Wallet</span>
        </Link>
      </div>

      {investmentCount > 0 && (
        <Link
          href="/accounts"
          className="mt-2.5 mx-1 flex items-center justify-between px-3.5 py-2.5 rounded-2xl bg-zinc-900/70 border border-zinc-800/80 hover:border-amber-500/40 transition-colors group"
        >
          <div className="flex items-center gap-2.5">
            <div className="w-6 h-6 rounded-lg bg-amber-500/10 text-amber-400 flex items-center justify-center">
              <PiggyBank className="w-3.5 h-3.5" />
            </div>
            <span className="text-xs font-semibold text-zinc-300 group-hover:text-white transition-colors">
              Tabungan Berjangka & Investasi ({investmentCount} akun)
            </span>
          </div>
          <span className="text-[11px] font-semibold text-amber-400 flex items-center gap-0.5">
            Lihat Detail <ChevronRight className="w-3.5 h-3.5" />
          </span>
        </Link>
      )}
    </div>
  );
}

