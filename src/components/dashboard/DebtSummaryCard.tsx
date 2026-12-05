"use client";

import React from "react";
import Link from "next/link";
import { CreditCard, AlertCircle, Calendar, ChevronRight, Layers } from "lucide-react";
import { formatIDR } from "@/lib/utils";

interface DebtCardProps {
  totalCreditLimit: bigint | number;
  totalOutstanding: bigint | number;
  totalInstallmentMonthly: bigint | number;
  upcomingDueCount?: number;
  nearestDueDays?: number | null;
}

export default function DebtSummaryCard({
  totalCreditLimit,
  totalOutstanding,
  totalInstallmentMonthly,
  upcomingDueCount = 0,
  nearestDueDays = null,
}: DebtCardProps) {
  const limitNum = Number(totalCreditLimit);
  const outNum = Number(totalOutstanding);
  const utilization = limitNum > 0 ? Math.min(100, Math.round((outNum / limitNum) * 100)) : 0;

  let progressColor = "bg-emerald-500";
  if (utilization > 70) progressColor = "bg-rose-500";
  else if (utilization >= 30) progressColor = "bg-amber-500";

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-4 my-4">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-rose-500/10 text-rose-400 flex items-center justify-center">
            <CreditCard className="w-4 h-4" />
          </div>
          <h3 className="text-sm font-bold text-white tracking-tight">Status Hutang & Kredit</h3>
        </div>
        <Link
          href="/debts"
          className="text-xs text-emerald-400 hover:text-emerald-300 font-medium flex items-center gap-0.5"
        >
          Rincian <ChevronRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* Outstanding & Limit Bar */}
      <div className="mb-3">
        <div className="flex items-baseline justify-between mb-1">
          <span className="text-xs text-zinc-400">Total Tagihan Berjalan</span>
          <span className="text-sm font-bold text-rose-400">{formatIDR(totalOutstanding)}</span>
        </div>

        {/* Progress Bar Limit */}
        <div className="w-full h-2 bg-zinc-800 rounded-full overflow-hidden">
          <div
            className={`h-full ${progressColor} transition-all duration-500`}
            style={{ width: `${utilization}%` }}
          />
        </div>
        <div className="flex justify-between items-center mt-1 text-[11px] text-zinc-400">
          <span>Utilisasi Limit: {utilization}%</span>
          <span>Total Limit: {formatIDR(totalCreditLimit)}</span>
        </div>
      </div>

      {/* Installment and Due Reminder Pills */}
      <div className="grid grid-cols-2 gap-2 pt-2 border-t border-zinc-800/80">
        <div className="flex items-center gap-2 bg-zinc-950/60 p-2 rounded-xl border border-zinc-800/50">
          <Layers className="w-4 h-4 text-amber-400 flex-shrink-0" />
          <div>
            <p className="text-[10px] text-zinc-400">Beban Cicilan/Bln</p>
            <p className="text-xs font-bold text-zinc-200">{formatIDR(totalInstallmentMonthly)}</p>
          </div>
        </div>

        <div className="flex items-center gap-2 bg-zinc-950/60 p-2 rounded-xl border border-zinc-800/50">
          <Calendar className="w-4 h-4 text-emerald-400 flex-shrink-0" />
          <div>
            <p className="text-[10px] text-zinc-400">Jatuh Tempo Terdekat</p>
            <p className="text-xs font-bold text-zinc-200">
              {nearestDueDays !== null ? `${nearestDueDays} hari lagi` : "Aman"}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

