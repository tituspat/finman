"use client";

import React, { useState } from "react";
import { BarChart3, PieChart as PieChartIcon } from "lucide-react";
import { formatIDR } from "@/lib/utils";

export interface MonthlyTrendPoint {
  month: string;
  label: string;
  income: string | number;
  expense: string | number;
  net: string | number;
}

export interface ExpenseSlice {
  categoryId: string;
  categoryName: string;
  color: string;
  amount: string | number;
  percentage: number;
}

interface FinancialChartsProps {
  trend: MonthlyTrendPoint[];
  distribution: ExpenseSlice[];
  targetMonth: string;
  onSelectMonth?: (month: string) => void;
}

function formatCompactIDR(val: number): string {
  if (val >= 1_000_000_000) return `${(val / 1_000_000_000).toFixed(1)}M`;
  if (val >= 1_000_000) {
    const jt = val / 1_000_000;
    return `${jt % 1 === 0 ? jt.toFixed(0) : jt.toFixed(1)}jt`;
  }
  if (val >= 1_000) return `${Math.round(val / 1_000)}rb`;
  return String(val);
}

export default function FinancialCharts({
  trend,
  distribution,
  targetMonth,
  onSelectMonth,
}: FinancialChartsProps) {
  const [selectedTrendIndex, setSelectedTrendIndex] = useState<number>(
    Math.max(0, trend.length - 1)
  );
  const [activeSliceId, setActiveSliceId] = useState<string | null>(null);

  // Sync default selected bar index when trend updates
  const safeTrendIdx =
    selectedTrendIndex < trend.length ? selectedTrendIndex : Math.max(0, trend.length - 1);
  const activeTrend = trend[safeTrendIdx];

  // Bar Chart calculations
  const maxTrendValue = Math.max(
    1,
    ...trend.map((t) => Math.max(Number(t.income || 0), Number(t.expense || 0)))
  );
  const hasTrendData = trend.some(
    (t) => Number(t.income || 0) > 0 || Number(t.expense || 0) > 0
  );

  // Donut Chart calculations
  const totalDistExpense = distribution.reduce((acc, s) => acc + Number(s.amount || 0), 0);
  const radius = 56;
  const circumference = 2 * Math.PI * radius;

  let cumulativePercent = 0;
  const donutSegments = distribution.map((slice) => {
    const val = Number(slice.amount || 0);
    const ratio = totalDistExpense > 0 ? val / totalDistExpense : 0;
    const dashLength = ratio * circumference;
    const dashOffset = -cumulativePercent * circumference;
    cumulativePercent += ratio;
    return {
      ...slice,
      numericAmount: val,
      dashLength,
      dashOffset,
    };
  });

  const activeSlice = activeSliceId
    ? donutSegments.find((s) => s.categoryId === activeSliceId) || null
    : null;

  return (
    <div className="space-y-4">
      {/* 1. Tren Arus Kas 6 Bulan Terakhir (Grouped Bar Chart) */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-emerald-400" />
            <h3 className="text-sm font-bold text-white tracking-tight">
              Tren Arus Kas (6 Bulan)
            </h3>
          </div>
          <div className="flex items-center gap-2.5 text-[10px] text-zinc-400">
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              Masuk
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-rose-400" />
              Keluar
            </span>
          </div>
        </div>

        {/* Highlight Bar Info */}
        {activeTrend && (
          <div className="bg-zinc-950/70 border border-zinc-800/80 rounded-2xl px-3 py-2 flex items-center justify-between gap-2 text-[11px]">
            <span className="font-bold text-zinc-200">{activeTrend.month}</span>
            <div className="flex items-center gap-3">
              <span className="text-emerald-400 font-semibold">
                +{formatCompactIDR(Number(activeTrend.income))}
              </span>
              <span className="text-rose-400 font-semibold">
                -{formatCompactIDR(Number(activeTrend.expense))}
              </span>
              <span
                className={`font-bold ${
                  Number(activeTrend.net) >= 0 ? "text-cyan-400" : "text-amber-400"
                }`}
              >
                Net: {Number(activeTrend.net) >= 0 ? "+" : ""}
                {formatCompactIDR(Number(activeTrend.net))}
              </span>
            </div>
          </div>
        )}

        {!hasTrendData ? (
          <div className="py-8 text-center text-xs text-zinc-500">
            Belum ada data pemasukan atau pengeluaran dalam 6 bulan terakhir.
          </div>
        ) : (
          <div className="w-full pt-1">
            <svg
              viewBox="0 0 360 155"
              className="w-full h-auto overflow-visible"
              role="img"
              aria-label="Grafik batang tren pemasukan dan pengeluaran 6 bulan terakhir"
            >
              {/* Reference Horizontal Grid Lines */}
              {[0, 0.5, 1].map((ratio, idx) => {
                const y = 120 - ratio * 100;
                const labelVal = Math.round(maxTrendValue * ratio);
                return (
                  <g key={idx}>
                    <line
                      x1="40"
                      y1={y}
                      x2="352"
                      y2={y}
                      stroke="#27272a"
                      strokeDasharray={ratio === 0 ? undefined : "3 3"}
                      strokeWidth="1"
                    />
                    <text
                      x="34"
                      y={y + 3}
                      textAnchor="end"
                      fill="#71717a"
                      fontSize="9"
                    >
                      {ratio === 0 ? "0" : formatCompactIDR(labelVal)}
                    </text>
                  </g>
                );
              })}

              {/* Grouped Bars per Month */}
              {trend.map((pt, idx) => {
                const incomeVal = Number(pt.income || 0);
                const expenseVal = Number(pt.expense || 0);
                const incomeH = Math.max(incomeVal > 0 ? 3 : 0, (incomeVal / maxTrendValue) * 100);
                const expenseH = Math.max(
                  expenseVal > 0 ? 3 : 0,
                  (expenseVal / maxTrendValue) * 100
                );

                const slotWidth = 308 / Math.max(1, trend.length);
                const groupX = 44 + idx * slotWidth;
                const barW = 13;
                const centerX = groupX + slotWidth / 2;
                const isSelected = idx === safeTrendIdx;
                const isTarget = pt.month === targetMonth;

                return (
                  <g
                    key={pt.month}
                    onClick={() => {
                      setSelectedTrendIndex(idx);
                      if (onSelectMonth && pt.month !== targetMonth) {
                        onSelectMonth(pt.month);
                      }
                    }}
                    onMouseEnter={() => setSelectedTrendIndex(idx)}
                    className="cursor-pointer"
                  >
                    {/* Subtle Highlight Backdrop */}
                    {isSelected && (
                      <rect
                        x={centerX - 20}
                        y={14}
                        width={40}
                        height={112}
                        rx={8}
                        fill="#ffffff"
                        fillOpacity="0.04"
                      />
                    )}

                    {/* Income Bar */}
                    <rect
                      x={centerX - barW - 1.5}
                      y={120 - incomeH}
                      width={barW}
                      height={incomeH}
                      rx={3.5}
                      fill="#10b981"
                      fillOpacity={isSelected ? 1 : 0.72}
                    />

                    {/* Expense Bar */}
                    <rect
                      x={centerX + 1.5}
                      y={120 - expenseH}
                      width={barW}
                      height={expenseH}
                      rx={3.5}
                      fill="#f43f5e"
                      fillOpacity={isSelected ? 1 : 0.72}
                    />

                    {/* Month Label */}
                    <text
                      x={centerX}
                      y={138}
                      textAnchor="middle"
                      fill={isTarget ? "#34d399" : isSelected ? "#f4f4f5" : "#a1a1aa"}
                      fontSize="10"
                      fontWeight={isTarget || isSelected ? "700" : "500"}
                    >
                      {pt.label}
                    </text>
                  </g>
                );
              })}
            </svg>
            <p className="text-[10px] text-zinc-500 text-center mt-0.5">
              Ketuk batang bulan untuk berpindah periode analitik
            </p>
          </div>
        )}
      </div>

      {/* 2. Distribusi Pengeluaran per Kategori (Donut Chart) */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <PieChartIcon className="w-4 h-4 text-purple-400" />
            <h3 className="text-sm font-bold text-white tracking-tight">
              Proporsi Pengeluaran ({targetMonth})
            </h3>
          </div>
          <span className="text-[11px] font-bold text-zinc-300">
            {distribution.length} kategori
          </span>
        </div>

        {distribution.length === 0 || totalDistExpense === 0 ? (
          <div className="py-8 text-center text-xs text-zinc-500">
            Belum ada pengeluaran tercatat pada bulan {targetMonth}.
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row items-center gap-4">
            {/* Donut SVG */}
            <div className="relative w-40 h-40 shrink-0 flex items-center justify-center">
              <svg
                viewBox="0 0 144 144"
                className="w-full h-full -rotate-90"
                role="img"
                aria-label="Grafik donat proporsi pengeluaran per kategori"
              >
                <circle
                  cx="72"
                  cy="72"
                  r={radius}
                  fill="none"
                  stroke="#27272a"
                  strokeWidth="16"
                />
                {donutSegments.map((seg) => {
                  const isActive = activeSliceId === seg.categoryId;
                  return (
                    <circle
                      key={seg.categoryId}
                      cx="72"
                      cy="72"
                      r={radius}
                      fill="none"
                      stroke={seg.color}
                      strokeWidth={isActive ? 20 : 16}
                      strokeDasharray={`${Math.max(0, seg.dashLength - 1.5)} ${circumference}`}
                      strokeDashoffset={seg.dashOffset}
                      strokeLinecap="butt"
                      onClick={() =>
                        setActiveSliceId(isActive ? null : seg.categoryId)
                      }
                      onMouseEnter={() => setActiveSliceId(seg.categoryId)}
                      onMouseLeave={() => setActiveSliceId(null)}
                      className="cursor-pointer transition-all duration-200"
                    />
                  );
                })}
              </svg>

              {/* Center Metric */}
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-5 pointer-events-none">
                {activeSlice ? (
                  <>
                    <span className="text-[10px] text-zinc-400 font-semibold truncate max-w-[90px]">
                      {activeSlice.categoryName}
                    </span>
                    <span className="text-xs font-extrabold text-white mt-0.5">
                      {activeSlice.percentage}%
                    </span>
                    <span className="text-[9px] text-zinc-300 font-medium">
                      {formatCompactIDR(activeSlice.numericAmount)}
                    </span>
                  </>
                ) : (
                  <>
                    <span className="text-[9px] text-zinc-400 uppercase tracking-wider font-semibold">
                      Total Keluar
                    </span>
                    <span className="text-xs font-extrabold text-white mt-0.5">
                      {formatCompactIDR(totalDistExpense)}
                    </span>
                  </>
                )}
              </div>
            </div>

            {/* Interactive Legend */}
            <div className="w-full space-y-1.5 max-h-44 overflow-y-auto pr-1">
              {donutSegments.map((seg) => {
                const isActive = activeSliceId === seg.categoryId;
                return (
                  <button
                    key={seg.categoryId}
                    type="button"
                    onClick={() => setActiveSliceId(isActive ? null : seg.categoryId)}
                    onMouseEnter={() => setActiveSliceId(seg.categoryId)}
                    onMouseLeave={() => setActiveSliceId(null)}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl border text-left transition-colors ${
                      isActive
                        ? "bg-zinc-800/80 border-zinc-700"
                        : "bg-zinc-950/60 border-zinc-800/50 hover:border-zinc-700/60"
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: seg.color }}
                      />
                      <span className="text-[11px] font-semibold text-zinc-200 truncate">
                        {seg.categoryName}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[11px] font-bold text-white">
                        {formatIDR(seg.numericAmount)}
                      </span>
                      <span className="text-[10px] text-zinc-400 w-9 text-right">
                        {seg.percentage}%
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
