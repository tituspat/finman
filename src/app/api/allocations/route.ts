import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { AnalyticsService } from "@/services/analyticsService";
import { BudgetGroup } from "@prisma/client";

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ success: false, error: "User not found" }, { status: 404 });
    }

    const { searchParams } = new URL(request.url);
    const targetMonth = searchParams.get("month") || new Date().toISOString().substring(0, 7);

    const report = await AnalyticsService.getMonthlyFinancialReport(user.id, targetMonth);

    // Format all BigInt values safely for JSON serialization
    const formattedReport = {
      targetMonth: report.targetMonth,
      totalIncome: report.totalIncome.toString(),
      totalExpense: report.totalExpense.toString(),
      netCashFlow: report.netCashFlow.toString(),
      totalAllocated: report.totalAllocated.toString(),
      remainingBudget: report.remainingBudget.toString(),
      safeDailySpend: report.safeDailySpend.toString(),
      daysRemaining: report.daysRemaining,
      debtServiceRatio: report.debtServiceRatio,
      savingsRate: report.savingsRate,
      monthlyInstallmentObligation: report.monthlyInstallmentObligation.toString(),
      categoryBreakdown: report.categoryBreakdown.map((c) => ({
        ...c,
        allocatedAmount: c.allocatedAmount.toString(),
        actualSpent: c.actualSpent.toString(),
      })),
    };

    return NextResponse.json({
      success: true,
      data: formattedReport,
    });
  } catch (error: any) {
    console.error("GET /api/allocations error:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Failed to fetch allocations report" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ success: false, error: "User not found" }, { status: 404 });
    }

    const body = await request.json();
    const { action, targetMonth = new Date().toISOString().substring(0, 7), items } = body;

    // Action: Salin alokasi dari bulan sebelumnya
    if (action === "COPY_PREVIOUS") {
      const [currYear, currM] = targetMonth.split("-").map(Number);
      const prevDate = new Date(currYear, currM - 2, 1);
      const prevMonth = prevDate.toISOString().substring(0, 7);

      const prevAllocations = await db.allocation.findMany({
        where: { userId: user.id, targetMonth: prevMonth },
      });

      if (prevAllocations.length === 0) {
        return NextResponse.json(
          { success: false, error: `Tidak ditemukan alokasi pada bulan sebelumnya (${prevMonth})` },
          { status: 400 }
        );
      }

      for (const p of prevAllocations) {
        await db.allocation.upsert({
          where: {
            userId_categoryId_targetMonth: {
              userId: user.id,
              categoryId: p.categoryId,
              targetMonth,
            },
          },
          create: {
            userId: user.id,
            categoryId: p.categoryId,
            targetMonth,
            amount: p.amount,
            budgetGroup: p.budgetGroup,
          },
          update: {
            amount: p.amount,
            budgetGroup: p.budgetGroup,
          },
        });
      }

      return NextResponse.json({
        success: true,
        message: `Berhasil menyalin ${prevAllocations.length} alokasi dari bulan ${prevMonth}`,
      });
    }

    // Upsert batch allocations
    if (Array.isArray(items)) {
      for (const item of items) {
        if (!item.categoryId || item.amount === undefined) continue;

        const parsedAmount = BigInt(Math.round(Number(item.amount) || 0));
        await db.allocation.upsert({
          where: {
            userId_categoryId_targetMonth: {
              userId: user.id,
              categoryId: item.categoryId,
              targetMonth,
            },
          },
          create: {
            userId: user.id,
            categoryId: item.categoryId,
            targetMonth,
            amount: parsedAmount,
            budgetGroup: (item.budgetGroup as BudgetGroup) || "NEEDS",
          },
          update: {
            amount: parsedAmount,
            budgetGroup: (item.budgetGroup as BudgetGroup) || undefined,
          },
        });
      }
    }

    return NextResponse.json({
      success: true,
      message: "Target alokasi anggaran berhasil disimpan",
    });
  } catch (error: any) {
    console.error("POST /api/allocations error:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Gagal menyimpan alokasi" },
      { status: 500 }
    );
  }
}

