import React from "react";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import TransactionsView from "@/components/transactions/TransactionsView";
import { startOfMonth, endOfMonth } from "date-fns";
import { TransactionType } from "@prisma/client";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const PAGE_SIZE = 20;

interface TransactionsPageProps {
  searchParams?: {
    month?: string;
    page?: string;
    type?: string;
    accountId?: string;
    categoryId?: string;
    q?: string;
  };
}

export default async function TransactionsPage({ searchParams }: TransactionsPageProps) {
  const now = new Date();
  const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

  const rawMonth = searchParams?.month;
  const activeMonth =
    rawMonth === "ALL"
      ? "ALL"
      : rawMonth && /^\d{4}-\d{2}$/.test(rawMonth)
      ? rawMonth
      : currentMonth;

  const activeType =
    searchParams?.type && ["EXPENSE", "INCOME", "TRANSFER", "ADJUSTMENT"].includes(searchParams.type)
      ? searchParams.type
      : "ALL";
  const activeAccountId = searchParams?.accountId || "";
  const activeCategoryId = searchParams?.categoryId || "";
  const activeQuery = searchParams?.q?.trim() || "";
  const requestedPage = Math.max(1, parseInt(searchParams?.page || "1", 10) || 1);

  let transactions: any[] = [];
  let accounts: any[] = [];
  let categories: any[] = [];
  let totalIncome = BigInt(0);
  let totalExpense = BigInt(0);
  let totalCount = 0;

  try {
    const user = await getCurrentUser();
    if (user) {
      const andConditions: any[] = [{ userId: user.id }, { deletedAt: null }];

      if (activeMonth !== "ALL") {
        const [y, m] = activeMonth.split("-").map(Number);
        const start = startOfMonth(new Date(y, m - 1, 1));
        const end = endOfMonth(start);
        andConditions.push({ occurredAt: { gte: start, lte: end } });
      }

      if (activeType !== "ALL") {
        andConditions.push({ type: activeType as TransactionType });
      }

      if (activeAccountId) {
        andConditions.push({
          OR: [{ accountId: activeAccountId }, { toAccountId: activeAccountId }],
        });
      }

      if (activeCategoryId) {
        andConditions.push({
          OR: [
            { categoryId: activeCategoryId },
            { category: { parentId: activeCategoryId } },
          ],
        });
      }

      if (activeQuery) {
        andConditions.push({
          OR: [
            { note: { contains: activeQuery, mode: "insensitive" } },
            { account: { name: { contains: activeQuery, mode: "insensitive" } } },
            { toAccount: { name: { contains: activeQuery, mode: "insensitive" } } },
            { category: { name: { contains: activeQuery, mode: "insensitive" } } },
            { category: { parent: { name: { contains: activeQuery, mode: "insensitive" } } } },
          ],
        });
      }

      const where = { AND: andConditions };

      const [count, groupedTotals, accItems, catItems] = await Promise.all([
        db.transaction.count({ where }),
        db.transaction.groupBy({
          by: ["type"],
          where,
          _sum: { amount: true },
        }),
        db.account.findMany({
          where: { userId: user.id, archivedAt: null },
          orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        }),
        db.category.findMany({
          where: { userId: user.id, archivedAt: null },
          orderBy: { name: "asc" },
        }),
      ]);

      totalCount = count;
      const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
      const safePage = Math.min(requestedPage, totalPages);

      const trxItems = await db.transaction.findMany({
        where,
        orderBy: [{ occurredAt: "desc" }, { createdAt: "desc" }],
        take: PAGE_SIZE,
        skip: (safePage - 1) * PAGE_SIZE,
        include: { account: true, toAccount: true, category: { include: { parent: true } } },
      });

      for (const g of groupedTotals) {
        if (g.type === "INCOME") totalIncome = g._sum.amount || BigInt(0);
        else if (g.type === "EXPENSE") totalExpense = g._sum.amount || BigInt(0);
      }

      transactions = trxItems.map((t) => ({
        id: t.id,
        type: t.type,
        direction: t.direction,
        amount: t.amount.toString(),
        accountId: t.accountId,
        toAccountId: t.toAccountId,
        categoryId: t.categoryId,
        occurredAt: t.occurredAt.toISOString(),
        note: t.note,
        source: t.source,
        account: t.account
          ? {
              id: t.account.id,
              name: t.account.name,
              type: t.account.type,
              currentBalance: t.account.currentBalance.toString(),
            }
          : null,
        toAccount: t.toAccount
          ? {
              id: t.toAccount.id,
              name: t.toAccount.name,
              type: t.toAccount.type,
              currentBalance: t.toAccount.currentBalance.toString(),
            }
          : null,
        category: t.category
          ? {
              id: t.category.id,
              name: t.category.parent
                ? `${t.category.parent.name} › ${t.category.name}`
                : t.category.name,
              kind: t.category.kind,
              parentId: t.category.parentId,
              icon: t.category.icon,
              color: t.category.color || t.category.parent?.color || null,
            }
          : null,
      }));

      accounts = accItems.map((a) => ({
        id: a.id,
        name: a.name,
        type: a.type,
        accountClass: a.accountClass,
        currentBalance: a.currentBalance.toString(),
        institution: a.institution,
      }));

      categories = catItems.map((c) => ({
        id: c.id,
        name: c.name,
        kind: c.kind,
        parentId: c.parentId,
        icon: c.icon,
        color: c.color,
      }));
    }
  } catch (err) {
    console.error("TransactionsPage load error:", err);
  }

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const currentPage = Math.min(requestedPage, totalPages);

  return (
    <TransactionsView
      initialTransactions={transactions}
      accounts={accounts}
      categories={categories}
      totalIncome={totalIncome.toString()}
      totalExpense={totalExpense.toString()}
      activeMonth={activeMonth}
      currentMonth={currentMonth}
      activeType={activeType}
      activeAccountId={activeAccountId}
      activeCategoryId={activeCategoryId}
      activeQuery={activeQuery}
      pagination={{
        page: currentPage,
        pageSize: PAGE_SIZE,
        totalCount,
        totalPages,
      }}
    />
  );
}
