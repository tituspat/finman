"use client";

import React from "react";
import Link from "next/link";
import { PieChart, ShieldCheck, AlertTriangle, Flame, ChevronRight } from "lucide-react";
import { formatIDR } from "@/lib/utils";

interface AllocationCardProps {
  totalAllocated: bigint | number;
  totalSpent: bigint | number;
  safeDailySpend: bigint | number;
  daysRemaining: number;
}

export default function AllocationCard({
  totalAllocated,
  totalSpent,
  safeDailySpend,
  daysRemaining,
}: AllocationCardProps) {
  const allocNum = Number(totalAllocated);
  const spentNum = Number(totalSpent);
  const percent = allocNum > 0 ? Math.min(100, Math.round((spentNum / allocNum) * 100)) : 0;

  let statusBadge = {
    label: "Aman",
    color: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
    barColor: "bg-emerald-500",
  };

  if (percent > 95) {
    statusBadge = {
      label: "Overbudget",
      color: "bg-rose-500/10 text-rose-400 border-rose-500/20",
      barColor: "bg-rose-500",
    };
  } else if (percent >= 75) {
    statusBadge = {
      label: "Waspada",
      color: "bg-amber-500/10 text-amber-400 border-amber-500/20",
      barColor: "bg-amber-500",
    };
  }

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-4 my-4">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center">
            <PieChart className="w-4 h-4" />
          </div>
          <h3 className="text-sm font-bold text-white tracking-tight">Alokasi & Anggaran Bulan Ini</h3>
        </div>
        <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${statusBadge.color}`}>
          {statusBadge.label}
        </span>
      </div>

      {/* Progress */}
      <div className="mb-3">
        <div className="flex justify-between items-baseline mb-1">
          <span className="text-xs text-zinc-400">Realisasi Pengeluaran</span>
          <span className="text-sm font-bold text-white">
            {formatIDR(totalSpent)} <span className="text-xs text-zinc-400 font-normal">/ {formatIDR(totalAllocated)}</span>
          </span>
        </div>
        <div className="w-full h-2 bg-zinc-800 rounded-full overflow-hidden">
          <div
            className={`h-full ${statusBadge.barColor} transition-all duration-500`}
            style={{ width: `${percent}%` }}
          />
        </div>
        <div className="flex justify-between items-center mt-1 text-[11px] text-zinc-400">
          <span>{percent}% Terpakai</span>
          <span>Sisa Alokasi: {formatIDR(Math.max(0, allocNum - spentNum))}</span>
        </div>
      </div>

      {/* Burn Rate / Safe Daily Spend */}
      <div className="flex items-center justify-between p-2.5 bg-zinc-950/60 rounded-2xl border border-zinc-800/50">
        <div className="flex items-center gap-2">
          <Flame className="w-4 h-4 text-emerald-400" />
          <div>
            <p className="text-[10px] text-zinc-400">Batas Aman Belanja Harian</p>
            <p className="text-xs font-bold text-emerald-400">
              {formatIDR(safeDailySpend)} <span className="text-[10px] text-zinc-400 font-normal">/ hari</span>
            </p>
          </div>
        </div>
        <Link
          href="/analytics"
          className="text-[11px] text-zinc-400 hover:text-zinc-200 flex items-center gap-0.5"
        >
          Lihat Pos <ChevronRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </div>
  );
}

