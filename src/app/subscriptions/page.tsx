import React from "react";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import SubscriptionsView from "@/components/subscriptions/SubscriptionsView";

export const revalidate = 0;

export default async function SubscriptionsPage() {
  let subscriptions: any[] = [];
  let accounts: any[] = [];
  let categories: any[] = [];
  let totalMonthlyCost = BigInt(0);
  let totalMonthlyIncome = BigInt(0);

  try {
    const user = await getCurrentUser();
    if (user) {
      const [subs, accs, cats] = await Promise.all([
        db.subscription.findMany({
          where: { userId: user.id },
          include: { account: true, category: true },
          orderBy: { nextRunDate: "asc" },
        }),
        db.account.findMany({
          where: { userId: user.id, archivedAt: null },
          orderBy: { createdAt: "asc" },
        }),
        db.category.findMany({
          where: { userId: user.id, archivedAt: null },
          orderBy: { name: "asc" },
        }),
      ]);

      for (const s of subs) {
        if (s.status === "ACTIVE") {
          if (s.category?.kind === "INCOME") {
            totalMonthlyIncome += s.amount;
          } else {
            totalMonthlyCost += s.amount;
          }
        }
      }

      subscriptions = subs.map((s) => ({
        id: s.id,
        name: s.name,
        amount: s.amount.toString(),
        accountId: s.accountId,
        categoryId: s.categoryId,
        scheduleType: s.scheduleType,
        interval: s.interval,
        dayOfMonth: s.dayOfMonth,
        weekOfMonth: s.weekOfMonth,
        weekdays: s.weekdays,
        month: s.month,
        nextRunDate: s.nextRunDate.toISOString(),
        status: s.status,
        mode: s.mode,
        account: s.account
          ? {
              id: s.account.id,
              name: s.account.name,
              type: s.account.type,
              currentBalance: s.account.currentBalance.toString(),
            }
          : null,
        category: s.category
          ? {
              id: s.category.id,
              name: s.category.name,
              kind: s.category.kind,
            }
          : null,
      }));

      accounts = accs.map((a) => ({
        id: a.id,
        name: a.name,
        type: a.type,
        accountClass: a.accountClass,
        currentBalance: a.currentBalance.toString(),
      }));

      categories = cats.map((c) => ({
        id: c.id,
        name: c.name,
        kind: c.kind,
        parentId: c.parentId,
        color: c.color,
      }));
    }
  } catch (err) {
    console.error("SubscriptionsPage load error:", err);
  }

  return (
    <SubscriptionsView
      initialSubscriptions={subscriptions}
      accounts={accounts}
      categories={categories}
      totalMonthlyCost={totalMonthlyCost.toString()}
      totalMonthlyIncome={totalMonthlyIncome.toString()}
    />
  );
}
