import { db } from "@/lib/db";
import { startOfMonth, endOfMonth, differenceInDays, subMonths, getDaysInMonth } from "date-fns";

const SHORT_MONTHS_ID = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

const FALLBACK_CHART_COLORS = [
  "#10b981",
  "#3b82f6",
  "#f97316",
  "#a855f7",
  "#ec4899",
  "#eab308",
  "#06b6d4",
  "#f43f5e",
  "#14b8a6",
  "#64748b",
];

/**
 * Financial Analytics & Allocation Service
 * Provides real-time data for planning, budgeting (50/30/20), burn rate, charts, and health indicators.
 */
export class AnalyticsService {
  /**
   * Returns financial planning and usage stats for a specific month (YYYY-MM).
   */
  static async getMonthlyFinancialReport(userId: string, targetMonth: string) {
    const [yearStr, monthStr] = targetMonth.split("-");
    const year = parseInt(yearStr, 10);
    const month = parseInt(monthStr, 10) - 1;

    const startDate = startOfMonth(new Date(year, month, 1));
    const endDate = endOfMonth(startDate);
    const today = new Date();
    const currentMonthStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`;

    // 1. Ambil seluruh transaksi bulan target (termasuk induk kategori jika sub-kategori)
    const transactions = await db.transaction.findMany({
      where: {
        userId,
        deletedAt: null,
        occurredAt: { gte: startDate, lte: endDate },
      },
      include: { category: { include: { parent: true } } },
    });

    let totalIncome = BigInt(0);
    let totalExpense = BigInt(0);
    const expenseByExactCategory: Record<string, bigint> = {};
    const expenseByParentBucket: Record<
      string,
      { name: string; amount: bigint; kind: string; color: string | null }
    > = {};

    for (const trx of transactions) {
      if (trx.type === "INCOME") {
        totalIncome += trx.amount;
      } else if (trx.type === "EXPENSE") {
        totalExpense += trx.amount;
        const exactCatId = trx.categoryId || "uncategorized";
        expenseByExactCategory[exactCatId] =
          (expenseByExactCategory[exactCatId] || BigInt(0)) + trx.amount;

        // Roll up sub-category spending into its parent category for clean charts & parent budgets
        const parentCat = (trx.category as any)?.parent || null;
        const rootCatId = parentCat?.id || exactCatId;
        const rootCatName = parentCat?.name || trx.category?.name || "Lainnya";
        const rootCatColor = parentCat?.color || trx.category?.color || null;

        if (!expenseByParentBucket[rootCatId]) {
          expenseByParentBucket[rootCatId] = {
            name: rootCatName,
            amount: BigInt(0),
            kind: "EXPENSE",
            color: rootCatColor,
          };
        }
        expenseByParentBucket[rootCatId].amount += trx.amount;
      }
    }

    // 2. Ambil target alokasi anggaran bulan ini
    const allocations = await db.allocation.findMany({
      where: { userId, targetMonth },
      include: { category: { include: { parent: true } } },
    });

    let totalAllocated = BigInt(0);
    const categoryBreakdown = allocations.map((alloc) => {
      totalAllocated += alloc.amount;
      const isSubCategory = Boolean((alloc.category as any)?.parentId);
      // Jika alokasi dipasang di kategori induk, hitung total induk + semua sub-kategorinya
      const actualSpent = isSubCategory
        ? expenseByExactCategory[alloc.categoryId] || BigInt(0)
        : expenseByParentBucket[alloc.categoryId]?.amount ||
          expenseByExactCategory[alloc.categoryId] ||
          BigInt(0);
      const percentage =
        alloc.amount > BigInt(0) ? Number((actualSpent * BigInt(100)) / alloc.amount) : 0;

      let status: "SAFE" | "WARNING" | "OVERBUDGET" = "SAFE";
      if (percentage > 95) status = "OVERBUDGET";
      else if (percentage >= 75) status = "WARNING";

      const parentName = (alloc.category as any)?.parent?.name;
      return {
        categoryId: alloc.categoryId,
        categoryName: parentName ? `${parentName} › ${alloc.category.name}` : alloc.category.name,
        budgetGroup: alloc.budgetGroup,
        allocatedAmount: alloc.amount,
        actualSpent,
        percentage,
        status,
      };
    });

    // 2b. Distribusi pengeluaran per kategori induk untuk Donut Chart (rapi & tidak terpecah)
    const expenseDistribution = Object.entries(expenseByParentBucket)
      .map(([categoryId, item], idx) => ({
        categoryId,
        categoryName: item.name,
        color: item.color || FALLBACK_CHART_COLORS[idx % FALLBACK_CHART_COLORS.length],
        amount: item.amount,
        percentage:
          totalExpense > BigInt(0)
            ? Number(((Number(item.amount) / Number(totalExpense)) * 100).toFixed(1))
            : 0,
      }))
      .sort((a, b) => Number(b.amount - a.amount));

    // 3. Hitung Safe Daily Spend & Burn Rate
    let daysRemaining: number;
    if (targetMonth < currentMonthStr) {
      daysRemaining = 0;
    } else if (targetMonth > currentMonthStr) {
      daysRemaining = getDaysInMonth(startDate);
    } else {
      daysRemaining = Math.max(1, differenceInDays(endDate, today) + 1);
    }

    const remainingBudget =
      totalAllocated > totalExpense ? totalAllocated - totalExpense : BigInt(0);
    const safeDailySpend =
      daysRemaining > 0 ? remainingBudget / BigInt(daysRemaining) : BigInt(0);

    // 4. Hitung Debt Service Ratio (DSR): Beban cicilan bulanan / Total income
    const activeInstallments = await db.installment.findMany({
      where: { userId, status: "ACTIVE" },
    });
    let monthlyInstallmentObligation = BigInt(0);
    for (const inst of activeInstallments) {
      monthlyInstallmentObligation += inst.monthlyAmount + inst.monthlyFee;
    }

    const dsr =
      totalIncome > BigInt(0)
        ? Number((monthlyInstallmentObligation * BigInt(100)) / totalIncome)
        : 0;

    const savingsRate =
      totalIncome > BigInt(0) && totalIncome > totalExpense
        ? Number(((totalIncome - totalExpense) * BigInt(100)) / totalIncome)
        : 0;

    return {
      targetMonth,
      totalIncome,
      totalExpense,
      netCashFlow: totalIncome - totalExpense,
      totalAllocated,
      remainingBudget,
      safeDailySpend,
      daysRemaining,
      debtServiceRatio: dsr,
      savingsRate,
      monthlyInstallmentObligation,
      categoryBreakdown,
      expenseDistribution,
    };
  }

  /**
   * Returns 6-month cashflow trend ending on targetMonth (YYYY-MM) for bar chart visualization.
   */
  static async getSixMonthCashflowTrend(userId: string, targetMonth: string) {
    const [yearStr, monthStr] = targetMonth.split("-");
    const year = parseInt(yearStr, 10);
    const month = parseInt(monthStr, 10) - 1;

    const endAnchor = startOfMonth(new Date(year, month, 1));
    const startAnchor = startOfMonth(subMonths(endAnchor, 5));
    const rangeEnd = endOfMonth(endAnchor);

    // Siapkan bucket 6 bulan berurutan
    const buckets: {
      month: string;
      label: string;
      income: bigint;
      expense: bigint;
      net: bigint;
    }[] = [];

    const bucketMap: Record<string, (typeof buckets)[number]> = {};

    for (let i = 5; i >= 0; i--) {
      const d = subMonths(endAnchor, i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const entry = {
        month: key,
        label: SHORT_MONTHS_ID[d.getMonth()],
        income: BigInt(0),
        expense: BigInt(0),
        net: BigInt(0),
      };
      buckets.push(entry);
      bucketMap[key] = entry;
    }

    const transactions = await db.transaction.findMany({
      where: {
        userId,
        deletedAt: null,
        type: { in: ["INCOME", "EXPENSE"] },
        occurredAt: { gte: startAnchor, lte: rangeEnd },
      },
      select: {
        type: true,
        amount: true,
        occurredAt: true,
      },
    });

    for (const trx of transactions) {
      const d = trx.occurredAt;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const bucket = bucketMap[key];
      if (!bucket) continue;

      if (trx.type === "INCOME") {
        bucket.income += trx.amount;
      } else if (trx.type === "EXPENSE") {
        bucket.expense += trx.amount;
      }
    }

    for (const b of buckets) {
      b.net = b.income - b.expense;
    }

    return buckets;
  }
}
