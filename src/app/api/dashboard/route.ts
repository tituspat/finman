import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { startOfMonth, endOfMonth } from "date-fns";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ success: false, error: "User not found" }, { status: 404 });
    }

    const now = new Date();
    const monthStart = startOfMonth(now);
    const monthEnd = endOfMonth(now);

    const [accounts, activeInstallments, upcomingSubs, monthlyTransactions] = await Promise.all([
      db.account.findMany({
        where: { userId: user.id, archivedAt: null },
        orderBy: { createdAt: "asc" },
      }),
      db.installment.findMany({
        where: { userId: user.id, status: "ACTIVE" },
      }),
      db.subscription.findMany({
        where: { userId: user.id, status: "ACTIVE" },
        include: { account: true },
        orderBy: { nextRunDate: "asc" },
        take: 5,
      }),
      db.transaction.findMany({
        where: {
          userId: user.id,
          deletedAt: null,
          occurredAt: { gte: monthStart, lte: monthEnd },
        },
      }),
    ]);

    let totalAssets = BigInt(0);
    let totalInvestments = BigInt(0);
    let totalLiabilities = BigInt(0);
    let totalCreditLimit = BigInt(0);

    for (const a of accounts) {
      if (a.accountClass === "ASSET") {
        if (a.includeInNetWorth !== false) {
          totalAssets += a.currentBalance;
        } else {
          totalInvestments += a.currentBalance;
        }
      } else if (a.accountClass === "LIABILITY") {
        const out = a.currentBalance < BigInt(0) ? -a.currentBalance : BigInt(0);
        totalLiabilities += out;
        totalCreditLimit += a.creditLimit || BigInt(0);
      }
    }

    const netWorth = totalAssets - totalLiabilities;

    let monthlyIncome = BigInt(0);
    let monthlyExpense = BigInt(0);

    for (const t of monthlyTransactions) {
      if (t.type === "INCOME") monthlyIncome += t.amount;
      else if (t.type === "EXPENSE") monthlyExpense += t.amount;
    }

    let monthlyInstallmentsObligation = BigInt(0);
    for (const inst of activeInstallments) {
      monthlyInstallmentsObligation += inst.monthlyAmount + inst.monthlyFee;
    }

    return NextResponse.json({
      success: true,
      data: {
        netWorth: netWorth.toString(),
        totalAssets: totalAssets.toString(),
        totalInvestments: totalInvestments.toString(),
        totalLiabilities: totalLiabilities.toString(),
        totalCreditLimit: totalCreditLimit.toString(),
        monthlyIncome: monthlyIncome.toString(),
        monthlyExpense: monthlyExpense.toString(),
        netCashflow: (monthlyIncome - monthlyExpense).toString(),
        monthlyInstallmentsObligation: monthlyInstallmentsObligation.toString(),
        accountsCount: accounts.length,
        upcomingSubsCount: upcomingSubs.length,
      },
    });
  } catch (error: any) {
    console.error("GET /api/dashboard error:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Internal server error" },
      { status: 500 }
    );
  }
}

