import React from "react";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import DebtsView from "@/components/debts/DebtsView";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function DebtsPage() {
  let creditAccounts: any[] = [];
  let allAccounts: any[] = [];
  let categories: any[] = [];
  let installments: any[] = [];
  let totalLimit = BigInt(0);
  let totalOutstanding = BigInt(0);
  let totalMonthlyInstallments = BigInt(0);

  try {
    const user = await getCurrentUser();
    if (user) {
      const [accs, cats, insts] = await Promise.all([
        db.account.findMany({
          where: { userId: user.id, archivedAt: null },
          orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        }),
        db.category.findMany({
          where: { userId: user.id, archivedAt: null },
          orderBy: { name: "asc" },
        }),
        db.installment.findMany({
          where: { userId: user.id, status: "ACTIVE" },
          include: { account: true, category: true },
          orderBy: { createdAt: "desc" },
        }),
      ]);

      allAccounts = accs.map((a) => ({
        id: a.id,
        name: a.name,
        type: a.type,
        accountClass: a.accountClass,
        currentBalance: a.currentBalance.toString(),
      }));

      creditAccounts = accs
        .filter((a) => a.accountClass === "LIABILITY")
        .map((a) => {
          totalLimit += a.creditLimit || BigInt(0);
          const out = a.currentBalance < BigInt(0) ? -a.currentBalance : BigInt(0);
          totalOutstanding += out;

          return {
            id: a.id,
            name: a.name,
            type: a.type,
            institution: a.institution,
            creditLimit: (a.creditLimit || BigInt(0)).toString(),
            currentBalance: a.currentBalance.toString(),
            dueDay: a.dueDay,
            statementDay: a.statementDay,
          };
        });

      categories = cats.map((c) => ({
        id: c.id,
        name: c.name,
        kind: c.kind,
        parentId: c.parentId,
        color: c.color,
      }));

      installments = insts.map((i) => {
        totalMonthlyInstallments += i.monthlyAmount + i.monthlyFee;
        return {
          id: i.id,
          name: i.name,
          totalPrincipal: i.totalPrincipal.toString(),
          tenorMonths: i.tenorMonths,
          currentTenor: i.currentTenor,
          monthlyAmount: i.monthlyAmount.toString(),
          monthlyFee: i.monthlyFee.toString(),
          status: i.status,
          accountId: i.accountId,
          categoryId: i.categoryId,
          account: i.account ? { name: i.account.name } : null,
          category: i.category ? { name: i.category.name } : null,
        };
      });
    }
  } catch (err) {
    console.error("DebtsPage load error:", err);
  }

  return (
    <DebtsView
      creditAccounts={creditAccounts}
      allAccounts={allAccounts}
      categories={categories}
      installments={installments}
      totalLimit={totalLimit.toString()}
      totalOutstanding={totalOutstanding.toString()}
      totalMonthlyInstallments={totalMonthlyInstallments.toString()}
    />
  );
}
