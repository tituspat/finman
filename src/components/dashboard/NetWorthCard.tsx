"use client";

import React, { useState } from "react";
import { Eye, EyeOff, TrendingUp, TrendingDown, ArrowUpRight } from "lucide-react";
import { formatIDR } from "@/lib/utils";

interface NetWorthCardProps {
  netWorth: bigint | number;
  totalAssets: bigint | number;
  totalLiabilities: bigint | number;
  monthlyIncome?: bigint | number;
  monthlyExpense?: bigint | number;
}

export default function NetWorthCard({
  netWorth,
  totalAssets,
  totalLiabilities,
  monthlyIncome = 0,
  monthlyExpense = 0,
}: NetWorthCardProps) {
  const [hideAmount, setHideAmount] = useState(false);

  return (
    <div className="bg-gradient-to-br from-zinc-900 to-zinc-950 border border-zinc-800 rounded-3xl p-5 shadow-xl relative overflow-hidden">
      {/* Background Glow */}
      <div className="absolute -top-12 -right-12 w-32 h-32 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

      {/* Header & Privacy Toggle */}
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-medium text-zinc-400 uppercase tracking-wider">
          Kekayaan Bersih (Uang Lancar)
        </span>
        <button
          onClick={() => setHideAmount(!hideAmount)}
          className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/60 transition-colors"
          title={hideAmount ? "Tampilkan nominal" : "Sembunyikan nominal"}
        >
          {hideAmount ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>
      </div>

      {/* Main Net Worth Value */}
      <div className="mb-4">
        <h2 className="text-3xl font-extrabold text-white tracking-tight">
          {hideAmount ? "Rp ••••••••" : formatIDR(netWorth)}
        </h2>
      </div>

      {/* Subtotals: Assets vs Liabilities */}
      <div className="grid grid-cols-2 gap-3 pt-3 border-t border-zinc-800/80">
        <div className="bg-zinc-900/60 rounded-2xl p-2.5 border border-zinc-800/50">
          <div className="flex items-center gap-1.5 text-zinc-400 text-[11px] mb-1">
            <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
            <span>Total Aset (Wallet)</span>
          </div>
          <p className="font-bold text-sm text-emerald-400">
            {hideAmount ? "••••••" : formatIDR(totalAssets)}
          </p>
        </div>

        <div className="bg-zinc-900/60 rounded-2xl p-2.5 border border-zinc-800/50">
          <div className="flex items-center gap-1.5 text-zinc-400 text-[11px] mb-1">
            <TrendingDown className="w-3.5 h-3.5 text-rose-400" />
            <span>Total Hutang / Kredit</span>
          </div>
          <p className="font-bold text-sm text-rose-400">
            {hideAmount ? "••••••" : formatIDR(totalLiabilities)}
          </p>
        </div>
      </div>
    </div>
  );
}

