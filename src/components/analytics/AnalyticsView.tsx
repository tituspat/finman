"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Flame, Layers, TrendingUp, Sliders, ChevronLeft, ChevronRight, Tag, Calendar, ArrowDownLeft, ArrowUpRight } from "lucide-react";
import { formatIDR } from "@/lib/utils";
import AllocationSettingModal from "./AllocationSettingModal";
import CategoryManageModal from "@/components/categories/CategoryManageModal";
import AIFinancialAdvisor from "./AIFinancialAdvisor";
import FinancialCharts, { MonthlyTrendPoint, ExpenseSlice } from "./FinancialCharts";

const MONTH_NAMES_ID = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

function formatMonthLabel(ym: string) {
  const [y, m] = ym.split("-").map(Number);
  if (!y || !m) return ym;
  return `${MONTH_NAMES_ID[m - 1]} ${y}`;
}

function shiftMonth(ym: string, delta: number) {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

interface CategoryBreakdownItem {
  categoryId: string;
  categoryName: string;
  budgetGroup?: "NEEDS" | "WANTS" | "SAVINGS_DEBT" | null;
  allocatedAmount: number | string | bigint;
  actualSpent: number | string | bigint;
  percentage: number;
  status: "SAFE" | "WARNING" | "OVERBUDGET";
}

interface AnalyticsViewProps {
  report: {
    targetMonth: string;
    totalIncome: number | string | bigint;
    totalExpense: number | string | bigint;
    netCashFlow: number | string | bigint;
    totalAllocated: number | string | bigint;
    remainingBudget: number | string | bigint;
    safeDailySpend: number | string | bigint;
    daysRemaining: number;
    debtServiceRatio: number;
    savingsRate: number;
    monthlyInstallmentObligation: number | string | bigint;
    categoryBreakdown: CategoryBreakdownItem[];
    expenseDistribution?: ExpenseSlice[];
  };
  trend?: MonthlyTrendPoint[];
  categories: {
    id: string;
    name: string;
    kind: "INCOME" | "EXPENSE";
    parentId?: string | null;
    color?: string | null;
  }[];
  currentMonth?: string;
}

export default function AnalyticsView({
  report,
  trend = [],
  categories,
  currentMonth,
}: AnalyticsViewProps) {
  const router = useRouter();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);

  const todayMonth =
    currentMonth ||
    `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}`;

  const handleMonthChange = (nextMonth: string) => {
    router.push(`/analytics?month=${nextMonth}`);
  };

  // Grouping by 50/30/20 budgetGroup
  const needsBreakdown = report.categoryBreakdown.filter((c) => c.budgetGroup === "NEEDS");
  const wantsBreakdown = report.categoryBreakdown.filter((c) => c.budgetGroup === "WANTS");
  const savingsBreakdown = report.categoryBreakdown.filter((c) => c.budgetGroup === "SAVINGS_DEBT");

  const calcGroupTotals = (items: CategoryBreakdownItem[]) => {
    let allocated = 0;
    let spent = 0;
    items.forEach((i) => {
      allocated += Number(i.allocatedAmount || 0);
      spent += Number(i.actualSpent || 0);
    });
    const percent = allocated > 0 ? Math.min(100, Math.round((spent / allocated) * 100)) : 0;
    return { allocated, spent, percent };
  };

  const needsTotal = calcGroupTotals(needsBreakdown);
  const wantsTotal = calcGroupTotals(wantsBreakdown);
  const savingsTotal = calcGroupTotals(savingsBreakdown);

  const dsrStatus =
    report.debtServiceRatio <= 30
      ? { label: "Sehat", color: "text-emerald-400" }
      : report.debtServiceRatio <= 40
      ? { label: "Waspada", color: "text-amber-400" }
      : { label: "Beban Tinggi", color: "text-rose-400" };

  return (
    <div className="space-y-4 pb-12">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-extrabold text-white tracking-tight">Alokasi & Perencanaan</h1>
          <p className="text-xs text-zinc-400">Analisis anggaran 50/30/20 & kesehatan finansial</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsCategoryModalOpen(true)}
            className="flex items-center gap-1.5 px-2.5 py-1.5 bg-zinc-800 hover:bg-zinc-750 text-zinc-300 font-semibold text-xs rounded-xl border border-zinc-700 transition-colors"
          >
            <Tag className="w-3.5 h-3.5 text-emerald-400" />
            <span>Kategori</span>
          </button>
          <button
            type="button"
            onClick={() => setIsModalOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-purple-600 hover:bg-purple-500 text-white font-semibold text-xs rounded-xl shadow-lg transition-colors"
          >
            <Sliders className="w-4 h-4 stroke-[2.5]" />
            <span>Atur Alokasi</span>
          </button>
        </div>
      </div>

      {/* Period / Month Navigator */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => handleMonthChange(shiftMonth(report.targetMonth, -1))}
            aria-label="Bulan sebelumnya"
            className="p-1.5 rounded-xl bg-zinc-950 border border-zinc-800 text-zinc-300 hover:text-white hover:border-zinc-700 transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div className="relative">
            <label className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-bold text-white cursor-pointer hover:border-zinc-700 transition-colors">
              <Calendar className="w-3.5 h-3.5 text-purple-400" />
              <span>{formatMonthLabel(report.targetMonth)}</span>
              <input
                type="month"
                aria-label="Pilih bulan analitik"
                value={report.targetMonth}
                onChange={(e) => {
                  if (e.target.value) handleMonthChange(e.target.value);
                }}
                className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
              />
            </label>
          </div>

          <button
            type="button"
            onClick={() => handleMonthChange(shiftMonth(report.targetMonth, 1))}
            aria-label="Bulan berikutnya"
            className="p-1.5 rounded-xl bg-zinc-950 border border-zinc-800 text-zinc-300 hover:text-white hover:border-zinc-700 transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {report.targetMonth !== todayMonth && (
          <button
            type="button"
            onClick={() => handleMonthChange(todayMonth)}
            className="px-2.5 py-1.5 rounded-xl bg-purple-500/15 border border-purple-500/30 text-[11px] font-bold text-purple-300 hover:text-white transition-colors"
          >
            Bulan Ini
          </button>
        )}
      </div>

      {/* Ringkasan Arus Kas Bulan Terpilih */}
      <div className="grid grid-cols-3 gap-2">
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-2.5">
          <div className="flex items-center gap-1 text-zinc-400 text-[10px] mb-0.5">
            <ArrowDownLeft className="w-3 h-3 text-emerald-400" />
            <span>Pemasukan</span>
          </div>
          <p className="text-xs font-bold text-emerald-400 truncate">
            {formatIDR(Number(report.totalIncome))}
          </p>
        </div>

        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-2.5">
          <div className="flex items-center gap-1 text-zinc-400 text-[10px] mb-0.5">
            <ArrowUpRight className="w-3 h-3 text-rose-400" />
            <span>Pengeluaran</span>
          </div>
          <p className="text-xs font-bold text-rose-400 truncate">
            {formatIDR(Number(report.totalExpense))}
          </p>
        </div>

        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-2.5">
          <div className="text-zinc-400 text-[10px] mb-0.5">Arus Kas</div>
          <p
            className={`text-xs font-bold truncate ${
              Number(report.netCashFlow) >= 0 ? "text-cyan-400" : "text-amber-400"
            }`}
          >
            {Number(report.netCashFlow) >= 0 ? "+" : ""}
            {formatIDR(Number(report.netCashFlow))}
          </p>
        </div>
      </div>

      {/* Burn Rate & Safe Daily Spend Card */}
      <div className="bg-gradient-to-br from-zinc-900 to-zinc-950 border border-zinc-800 rounded-3xl p-4 shadow-xl">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <Flame className="w-4 h-4 text-emerald-400" />
            <span className="text-xs font-semibold text-zinc-300">Batas Aman Belanja Harian</span>
          </div>
          <span className="text-[10px] bg-zinc-800 text-zinc-400 px-2 py-0.5 rounded-full font-medium">
            {report.daysRemaining} hari tersisa
          </span>
        </div>
        <h2 className="text-2xl font-extrabold text-emerald-400">
          {formatIDR(Number(report.safeDailySpend))}{" "}
          <span className="text-xs text-zinc-400 font-normal">/ hari</span>
        </h2>
        <p className="text-[11px] text-zinc-400 mt-1">
          Jika Anda membatasi pengeluaran maksimal sebesar angka ini setiap hari, Anda tidak akan overbudget hingga akhir bulan.
        </p>
      </div>

      {/* Financial Health Indicators (DSR & Savings Rate) */}
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-3">
          <div className="flex items-center gap-1.5 text-zinc-400 text-xs mb-1">
            <Layers className="w-3.5 h-3.5 text-amber-400" />
            <span>Beban Cicilan (DSR)</span>
          </div>
          <p className={`text-base font-bold ${dsrStatus.color}`}>
            {report.debtServiceRatio}%{" "}
            <span className="text-[10px] font-normal">({dsrStatus.label})</span>
          </p>
          <p className="text-[9px] text-zinc-500 mt-0.5">Batas aman: ≤ 30% dari gaji</p>
        </div>

        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-3">
          <div className="flex items-center gap-1.5 text-zinc-400 text-xs mb-1">
            <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
            <span>Tingkat Tabungan</span>
          </div>
          <p className="text-base font-bold text-emerald-400">{report.savingsRate}%</p>
          <p className="text-[9px] text-zinc-500 mt-0.5">Rasio arus kas positif</p>
        </div>
      </div>

      {/* Visual Charts: 6-Month Cashflow Trend & Expense Distribution Donut */}
      <FinancialCharts
        trend={trend}
        distribution={report.expenseDistribution || []}
        targetMonth={report.targetMonth}
        onSelectMonth={handleMonthChange}
      />

      {/* AI Financial Health & Recommendation Advisor (BYOK) */}
      <AIFinancialAdvisor />

      {/* 50/30/20 Budget Allocation Groups */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-4 space-y-3.5">
        <h3 className="text-sm font-bold text-white tracking-tight">Pos Alokasi Anggaran (Metode 50/30/20)</h3>

        {[
          {
            name: "Kebutuhan Pokok (Needs - 50%)",
            color: "bg-blue-500",
            textColor: "text-blue-400",
            data: needsTotal,
          },
          {
            name: "Keinginan & Gaya Hidup (Wants - 30%)",
            color: "bg-purple-500",
            textColor: "text-purple-400",
            data: wantsTotal,
          },
          {
            name: "Tabungan & Cicilan (Savings/Debt - 20%)",
            color: "bg-emerald-500",
            textColor: "text-emerald-400",
            data: savingsTotal,
          },
        ].map((group) => (
          <div key={group.name} className="space-y-1.5">
            <div className="flex justify-between items-center text-xs">
              <span className={`font-semibold ${group.textColor}`}>{group.name}</span>
              <span className="text-zinc-400">
                {formatIDR(group.data.spent)} / {formatIDR(group.data.allocated)}
              </span>
            </div>
            <div className="w-full h-2 bg-zinc-800 rounded-full overflow-hidden">
              <div
                className={`h-full ${group.color} transition-all duration-500`}
                style={{ width: `${Math.min(100, group.data.percent)}%` }}
              />
            </div>
          </div>
        ))}
      </div>

      {/* Category Breakdown List */}
      <div className="space-y-2">
        <h3 className="text-xs font-bold text-zinc-400 uppercase tracking-wider px-1">
          Rincian Pengeluaran per Kategori
        </h3>

        <div className="space-y-2">
          {report.categoryBreakdown.length === 0 ? (
            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 text-center text-xs text-zinc-500">
              Belum ada target alokasi anggaran bulan ini. Klik &quot;Atur Alokasi&quot; untuk memulai.
            </div>
          ) : (
            report.categoryBreakdown.map((c) => {
              const allocated = Number(c.allocatedAmount);
              const spent = Number(c.actualSpent);
              const percent = c.percentage;

              return (
                <div key={c.categoryId} className="bg-zinc-900 border border-zinc-800 rounded-2xl p-3 space-y-1.5">
                  <div className="flex justify-between items-center">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold text-white">{c.categoryName}</span>
                      <span
                        className={`text-[9px] px-1.5 py-0.2 rounded font-semibold ${
                          c.status === "SAFE"
                            ? "bg-emerald-500/10 text-emerald-400"
                            : c.status === "WARNING"
                            ? "bg-amber-500/10 text-amber-400"
                            : "bg-rose-500/10 text-rose-400"
                        }`}
                      >
                        {c.status === "SAFE" ? "Aman" : c.status === "WARNING" ? "Mendekati Limit" : "Overbudget"}
                      </span>
                    </div>

                    <span className="text-xs font-bold text-zinc-200">
                      {formatIDR(spent)} <span className="text-[10px] text-zinc-500">/ {formatIDR(allocated)}</span>
                    </span>
                  </div>

                  {/* Progress bar */}
                  <div className="w-full h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full ${
                        percent > 95 ? "bg-rose-500" : percent >= 75 ? "bg-amber-500" : "bg-emerald-500"
                      } rounded-full transition-all duration-300`}
                      style={{ width: `${Math.min(100, percent)}%` }}
                    />
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Allocation Setting Modal */}
      <AllocationSettingModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSuccess={() => router.refresh()}
        categories={categories}
        currentAllocations={report.categoryBreakdown}
        targetMonth={report.targetMonth}
      />

      {/* Category Manage Modal */}
      <CategoryManageModal
        isOpen={isCategoryModalOpen}
        onClose={() => setIsCategoryModalOpen(false)}
        categories={categories}
        onSuccess={() => router.refresh()}
      />
    </div>
  );
}
