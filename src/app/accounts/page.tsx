import React from "react";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import AccountsList from "@/components/accounts/AccountsList";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function AccountsPage() {
  let accounts: any[] = [];
  let categories: any[] = [];
  let totalAsset = BigInt(0);
  let totalInvestment = BigInt(0);
  let totalDebt = BigInt(0);

  try {
    const user = await getCurrentUser();
    if (user) {
      const [items, catList] = await Promise.all([
        db.account.findMany({
          where: { userId: user.id, archivedAt: null },
          orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        }),
        db.category.findMany({
          where: { userId: user.id, archivedAt: null },
          orderBy: { name: "asc" },
        }),
      ]);

      accounts = items.map((a) => ({
        id: a.id,
        name: a.name,
        type: a.type,
        accountClass: a.accountClass,
        currentBalance: a.currentBalance.toString(),
        institution: a.institution,
        includeInNetWorth: a.includeInNetWorth,
        creditLimit: a.creditLimit ? a.creditLimit.toString() : null,
        statementDay: a.statementDay,
        dueDay: a.dueDay,
        dueReminderDays: a.dueReminderDays,
        icon: a.icon,
        color: a.color,
      }));

      categories = catList.map((c) => ({
        id: c.id,
        name: c.name,
        kind: c.kind,
        icon: c.icon,
        color: c.color,
      }));

      for (const a of items) {
        if (a.accountClass === "ASSET") {
          if (a.includeInNetWorth === false) {
            totalInvestment += a.currentBalance;
          } else {
            totalAsset += a.currentBalance;
          }
        } else if (a.accountClass === "LIABILITY") {
          const out = a.currentBalance < BigInt(0) ? -a.currentBalance : BigInt(0);
          totalDebt += out;
        }
      }
    }
  } catch (err) {
    console.error("AccountsPage load error:", err);
  }

  return (
    <AccountsList
      accounts={accounts}
      categories={categories}
      totalAsset={totalAsset.toString()}
      totalInvestment={totalInvestment.toString()}
      totalDebt={totalDebt.toString()}
    />
  );
}
