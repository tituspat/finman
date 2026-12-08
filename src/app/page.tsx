import React from "react";
import NetWorthCard from "@/components/dashboard/NetWorthCard";
import WalletSlider from "@/components/dashboard/WalletSlider";
import DebtSummaryCard from "@/components/dashboard/DebtSummaryCard";
import AllocationCard from "@/components/dashboard/AllocationCard";
import UpcomingSubscriptionsCard from "@/components/dashboard/UpcomingSubscriptionsCard";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { formatIDR, formatDateID } from "@/lib/utils";
import { AnalyticsService } from "@/services/analyticsService";
import Link from "next/link";
import { ArrowUpRight, ArrowDownLeft, ChevronRight, Plus, Sparkles, AlertTriangle } from "lucide-react";

export const dynamic = "force-dynamic";
export const revalidate = 0; // Dynamic server component

export default async function DashboardPage() {
  let netWorth = BigInt(0);
  let totalAssets = BigInt(0);
  let totalLiabilities = BigInt(0);
  let totalCreditLimit = BigInt(0);
  let totalInstallmentMonthly = BigInt(0);
  let nearestDueDays: number | null = null;
  let accounts: any[] = [];
  let upcomingSubs: any[] = [];
  let recentTransactions: any[] = [];
  let dbError: string | null = null;

  let totalAllocated = BigInt(0);
  let totalSpent = BigInt(0);
  let safeDailySpend = BigInt(0);
  let daysRemaining = 30;

  try {
    const user = await getCurrentUser();
    if (user) {
      const currentMonth = new Date().toISOString().substring(0, 7);
      const todayDay = new Date().getDate();

      const [dbAccounts, installments, subs, recentTrx, analyticsReport] = await Promise.all([
        db.account.findMany({
          where: { userId: user.id, archivedAt: null },
          orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        }),
        db.installment.findMany({
          where: { userId: user.id, status: "ACTIVE" },
        }),
        db.subscription.findMany({
          where: { userId: user.id, status: "ACTIVE" },
          include: { account: true, category: true },
          orderBy: { nextRunDate: "asc" },
          take: 5,
        }),
        db.transaction.findMany({
          where: { userId: user.id, deletedAt: null },
          orderBy: { occurredAt: "desc" },
          include: { account: true, category: true },
          take: 5,
        }),
        AnalyticsService.getMonthlyFinancialReport(user.id, currentMonth),
      ]);

      accounts = dbAccounts;

      for (const acc of dbAccounts) {
        if (acc.accountClass === "ASSET") {
          // Hanya hitung aset uang lancar (includeInNetWorth = true) pada Dashboard utama
          if (acc.includeInNetWorth !== false) {
            totalAssets += acc.currentBalance;
          }
        } else if (acc.accountClass === "LIABILITY") {
          const out = acc.currentBalance < BigInt(0) ? -acc.currentBalance : BigInt(0);
          totalLiabilities += out;
          totalCreditLimit += acc.creditLimit || BigInt(0);

          if (acc.dueDay) {
            let diff = acc.dueDay - todayDay;
            if (diff < 0) diff += 30;
            if (nearestDueDays === null || diff < nearestDueDays) {
              nearestDueDays = diff;
            }
          }
        }
      }
      netWorth = totalAssets - totalLiabilities;

      for (const inst of installments) {
        totalInstallmentMonthly += inst.monthlyAmount + inst.monthlyFee;
      }

      upcomingSubs = subs.map((s) => ({
        id: s.id,
        name: s.name,
        amount: s.amount,
        nextRunDate: s.nextRunDate,
        accountName: s.account.name,
        kind: s.category?.kind || "EXPENSE",
      }));

      recentTransactions = recentTrx;

      totalAllocated = analyticsReport.totalAllocated;
      totalSpent = analyticsReport.totalExpense;
      safeDailySpend = analyticsReport.safeDailySpend;
      daysRemaining = analyticsReport.daysRemaining;
    }
  } catch (err: any) {
    console.error("DashboardPage error:", err);
    dbError = err?.message || "Gagal terhubung ke database PostgreSQL.";
  }

  return (
    <div className="space-y-4 pb-6">
      {/* Database Error Alert (if production DB connection fails) */}
      {dbError && (
        <div className="p-3.5 rounded-2xl bg-rose-950/60 border border-rose-500/40 space-y-1.5">
          <div className="flex items-center gap-2 text-rose-300 text-xs font-bold">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>Koneksi Database Gagal</span>
          </div>
          <p className="text-[11px] text-rose-200/90 break-words leading-relaxed font-mono">
            {dbError.slice(0, 260)}
          </p>
          <a
            href="/api/health"
            target="_blank"
            rel="noreferrer"
            className="inline-block text-[11px] font-bold text-amber-300 hover:underline pt-0.5"
          >
            Buka Diagnostik /api/health →
          </a>
        </div>
      )}
      {/* Onboarding Banner */}
      <div className="flex items-center justify-between p-2.5 bg-gradient-to-r from-emerald-950/60 to-zinc-900 border border-emerald-500/20 rounded-2xl">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span className="text-[11px] text-zinc-300 font-medium">Panduan Pengaturan Awal (Wizard)</span>
        </div>
        <Link
          href="/onboarding"
          className="text-[11px] font-bold text-emerald-400 hover:text-emerald-300 flex items-center gap-0.5"
        >
          Mulai <ChevronRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* 1. Net Worth Card */}
      <NetWorthCard
        netWorth={netWorth}
        totalAssets={totalAssets}
        totalLiabilities={totalLiabilities}
      />

      {/* 2. Wallet Slider */}
      <WalletSlider accounts={accounts} />

      {/* 3. Status Hutang, Limit & Cicilan */}
      <DebtSummaryCard
        totalCreditLimit={totalCreditLimit}
        totalOutstanding={totalLiabilities}
        totalInstallmentMonthly={totalInstallmentMonthly}
        nearestDueDays={nearestDueDays}
      />

      {/* 4. Alokasi Keuangan & Burn Rate */}
      <AllocationCard
        totalAllocated={totalAllocated}
        totalSpent={totalSpent}
        safeDailySpend={safeDailySpend}
        daysRemaining={daysRemaining}
      />

      {/* 4b. AI Financial Health Advisor Shortcut */}
      <Link
        href="/analytics#ai-advisor"
        className="flex items-center justify-between p-3.5 rounded-2xl bg-gradient-to-r from-indigo-500/15 via-purple-500/10 to-zinc-900 border border-indigo-500/30 hover:border-indigo-500/50 transition-all"
      >
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-indigo-500/20 text-indigo-400 flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <p className="text-xs font-bold text-white flex items-center gap-1.5">
              <span>AI Financial Health Advisor</span>
              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                BYOK
              </span>
            </p>
            <p className="text-[11px] text-zinc-400">
              Analisa kesehatan finansial & rekomendasi alokasi dengan API Key Anda
            </p>
          </div>
        </div>
        <span className="text-[11px] font-bold text-indigo-400 shrink-0 ml-2 flex items-center gap-0.5">
          Analisa <ChevronRight className="w-3.5 h-3.5" />
        </span>
      </Link>

      {/* 5. Langganan Mendatang */}
      <UpcomingSubscriptionsCard subscriptions={upcomingSubs} />

      {/* 6. Transaksi Terakhir */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-4 my-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-bold text-white tracking-tight">Transaksi Terakhir</h3>
          <Link
            href="/transactions"
            className="text-xs text-emerald-400 hover:text-emerald-300 font-medium flex items-center gap-0.5"
          >
            Lihat Semua <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {recentTransactions.length === 0 ? (
          <p className="text-xs text-zinc-500 py-3 text-center">Belum ada transaksi tercatat</p>
        ) : (
          <div className="space-y-2.5">
            {recentTransactions.map((t) => {
              const isIncome = t.type === "INCOME";
              return (
                <div
                  key={t.id}
                  className="flex items-center justify-between p-2.5 bg-zinc-950/60 rounded-2xl border border-zinc-800/40 hover:border-zinc-700/80 transition-colors"
                >
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 ${
                        isIncome ? "bg-emerald-500/10 text-emerald-400" : "bg-rose-500/10 text-rose-400"
                      }`}
                    >
                      {isIncome ? <ArrowDownLeft className="w-4 h-4" /> : <ArrowUpRight className="w-4 h-4" />}
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-zinc-200">
                        {t.note || t.category?.name || "Transaksi"}
                      </p>
                      <p className="text-[10px] text-zinc-400">
                        {t.account?.name} • {formatDateID(t.occurredAt)}
                      </p>
                    </div>
                  </div>
                  <p className={`text-xs font-bold ${isIncome ? "text-emerald-400" : "text-rose-400"}`}>
                    {isIncome ? `+${formatIDR(t.amount)}` : `-${formatIDR(t.amount)}`}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
