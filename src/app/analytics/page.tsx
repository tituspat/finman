import React from "react";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { AnalyticsService } from "@/services/analyticsService";
import AnalyticsView from "@/components/analytics/AnalyticsView";

export const dynamic = "force-dynamic";
export const revalidate = 0;

interface AnalyticsPageProps {
  searchParams?: {
    month?: string;
  };
}

export default async function AnalyticsPage({ searchParams }: AnalyticsPageProps) {
  const now = new Date();
  const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const requestedMonth = searchParams?.month;
  const targetMonth =
    requestedMonth && /^\d{4}-\d{2}$/.test(requestedMonth) ? requestedMonth : currentMonth;

  let report: any = {
    targetMonth,
    totalIncome: "0",
    totalExpense: "0",
    netCashFlow: "0",
    totalAllocated: "0",
    remainingBudget: "0",
    safeDailySpend: "0",
    daysRemaining: 30,
    debtServiceRatio: 0,
    savingsRate: 0,
    monthlyInstallmentObligation: "0",
    categoryBreakdown: [],
    expenseDistribution: [],
  };

  let trend: any[] = [];
  let categories: any[] = [];

  try {
    const user = await getCurrentUser();
    if (user) {
      const [rawReport, rawTrend, catList] = await Promise.all([
        AnalyticsService.getMonthlyFinancialReport(user.id, targetMonth),
        AnalyticsService.getSixMonthCashflowTrend(user.id, targetMonth),
        db.category.findMany({
          where: { userId: user.id, archivedAt: null },
          orderBy: { name: "asc" },
        }),
      ]);

      categories = catList.map((c) => ({
        id: c.id,
        name: c.name,
        kind: c.kind,
        parentId: c.parentId,
        color: c.color,
      }));

      report = {
        targetMonth: rawReport.targetMonth,
        totalIncome: rawReport.totalIncome.toString(),
        totalExpense: rawReport.totalExpense.toString(),
        netCashFlow: rawReport.netCashFlow.toString(),
        totalAllocated: rawReport.totalAllocated.toString(),
        remainingBudget: rawReport.remainingBudget.toString(),
        safeDailySpend: rawReport.safeDailySpend.toString(),
        daysRemaining: rawReport.daysRemaining,
        debtServiceRatio: rawReport.debtServiceRatio,
        savingsRate: rawReport.savingsRate,
        monthlyInstallmentObligation: rawReport.monthlyInstallmentObligation.toString(),
        categoryBreakdown: rawReport.categoryBreakdown.map((c) => ({
          ...c,
          allocatedAmount: c.allocatedAmount.toString(),
          actualSpent: c.actualSpent.toString(),
        })),
        expenseDistribution: rawReport.expenseDistribution.map((d) => ({
          ...d,
          amount: d.amount.toString(),
        })),
      };

      trend = rawTrend.map((t) => ({
        month: t.month,
        label: t.label,
        income: t.income.toString(),
        expense: t.expense.toString(),
        net: t.net.toString(),
      }));
    }
  } catch (err) {
    console.error("AnalyticsPage load error:", err);
  }

  return (
    <AnalyticsView
      report={report}
      trend={trend}
      categories={categories}
      currentMonth={currentMonth}
    />
  );
}
