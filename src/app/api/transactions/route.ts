import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { LedgerService } from "@/services/ledgerService";
import { TelegramService } from "@/services/telegramService";
import { TransactionType } from "@prisma/client";
import { startOfMonth, endOfMonth } from "date-fns";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ success: true, data: [] });
    }

    const { searchParams } = new URL(request.url);
    const type = searchParams.get("type");
    const accountId = searchParams.get("accountId");
    const categoryId = searchParams.get("categoryId");
    const search = searchParams.get("search") || searchParams.get("q");
    const month = searchParams.get("month"); // YYYY-MM or ALL
    const startDateParam = searchParams.get("startDate");
    const endDateParam = searchParams.get("endDate");
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") || "20", 10) || 20));
    const pageParam = searchParams.get("page");
    const page = pageParam ? Math.max(1, parseInt(pageParam, 10) || 1) : 1;
    const offset = searchParams.get("offset")
      ? Math.max(0, parseInt(searchParams.get("offset") || "0", 10) || 0)
      : (page - 1) * limit;

    const andConditions: any[] = [
      { userId: user.id },
      { deletedAt: null },
    ];

    if (month && month !== "ALL" && /^\d{4}-\d{2}$/.test(month)) {
      const [y, m] = month.split("-").map(Number);
      const start = startOfMonth(new Date(y, m - 1, 1));
      const end = endOfMonth(start);
      andConditions.push({ occurredAt: { gte: start, lte: end } });
    } else if (startDateParam || endDateParam) {
      const dateRange: any = {};
      if (startDateParam) dateRange.gte = new Date(startDateParam);
      if (endDateParam) {
        const endD = new Date(endDateParam);
        endD.setHours(23, 59, 59, 999);
        dateRange.lte = endD;
      }
      andConditions.push({ occurredAt: dateRange });
    }

    if (type && type !== "ALL") {
      andConditions.push({ type: type as TransactionType });
    }

    if (accountId) {
      andConditions.push({ OR: [{ accountId }, { toAccountId: accountId }] });
    }

    if (categoryId) {
      andConditions.push({ categoryId });
    }

    if (search && search.trim()) {
      const q = search.trim();
      andConditions.push({
        OR: [
          { note: { contains: q, mode: "insensitive" } },
          { account: { name: { contains: q, mode: "insensitive" } } },
          { toAccount: { name: { contains: q, mode: "insensitive" } } },
          { category: { name: { contains: q, mode: "insensitive" } } },
        ],
      });
    }

    const where = { AND: andConditions };

    const [transactions, totalCount, groupedTotals] = await Promise.all([
      db.transaction.findMany({
        where,
        orderBy: [{ occurredAt: "desc" }, { createdAt: "desc" }],
        take: limit,
        skip: offset,
        include: {
          account: true,
          toAccount: true,
          category: true,
        },
      }),
      db.transaction.count({ where }),
      db.transaction.groupBy({
        by: ["type"],
        where,
        _sum: { amount: true },
      }),
    ]);

    let totalIncome = BigInt(0);
    let totalExpense = BigInt(0);
    for (const g of groupedTotals) {
      if (g.type === "INCOME") totalIncome = g._sum.amount || BigInt(0);
      if (g.type === "EXPENSE") totalExpense = g._sum.amount || BigInt(0);
    }

    // Format BigInt values safely
    const formatted = transactions.map((t) => ({
      ...t,
      amount: t.amount.toString(),
      account: {
        ...t.account,
        currentBalance: t.account.currentBalance.toString(),
        creditLimit: t.account.creditLimit ? t.account.creditLimit.toString() : null,
      },
      toAccount: t.toAccount
        ? {
            ...t.toAccount,
            currentBalance: t.toAccount.currentBalance.toString(),
            creditLimit: t.toAccount.creditLimit ? t.toAccount.creditLimit.toString() : null,
          }
        : null,
    }));

    return NextResponse.json({
      success: true,
      data: formatted,
      summary: {
        totalIncome: totalIncome.toString(),
        totalExpense: totalExpense.toString(),
      },
      pagination: {
        total: totalCount,
        page: Math.floor(offset / limit) + 1,
        limit,
        totalPages: Math.max(1, Math.ceil(totalCount / limit)),
        offset,
      },
    });
  } catch (error: any) {
    console.error("GET /api/transactions error:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Failed to fetch transactions" },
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
    const {
      type,
      amount,
      accountId,
      toAccountId,
      categoryId,
      occurredAt,
      note,
      adminFee,
    } = body;

    if (!type || !amount || !accountId) {
      return NextResponse.json(
        { success: false, error: "Tipe, nominal, dan akun sumber wajib diisi" },
        { status: 400 }
      );
    }

    const parsedAmount = BigInt(Math.round(Number(amount)));
    const parsedAdminFee = adminFee ? BigInt(Math.round(Number(adminFee))) : undefined;

    const trx = await LedgerService.createTransaction({
      userId: user.id,
      type: type as TransactionType,
      amount: parsedAmount,
      accountId,
      toAccountId: toAccountId || undefined,
      categoryId: categoryId || undefined,
      occurredAt: occurredAt ? new Date(occurredAt) : new Date(),
      note,
      adminFee: parsedAdminFee,
    });

    revalidatePath("/");
    revalidatePath("/accounts");
    revalidatePath("/transactions");
    revalidatePath("/debts");
    revalidatePath("/analytics");

    // Kirim notifikasi struk transaksi ke Telegram jika aktif (kecuali mode silent)
    if (!body.silent) {
      const [srcAcc, dstAcc, cat] = await Promise.all([
        db.account.findUnique({ where: { id: accountId }, select: { name: true, currentBalance: true } }),
        toAccountId
          ? db.account.findUnique({ where: { id: toAccountId }, select: { name: true } })
          : Promise.resolve(null),
        categoryId
          ? db.category.findUnique({
              where: { id: categoryId },
              select: { name: true, parent: { select: { name: true } } },
            })
          : Promise.resolve(null),
      ]);

      if (srcAcc) {
        const catDisplay = cat
          ? cat.parent?.name
            ? `${cat.parent.name} › ${cat.name}`
            : cat.name
          : null;
        await TelegramService.notifyTransaction({
          userId: user.id,
          type: trx.type,
          amount: trx.amount,
          accountName: srcAcc.name,
          toAccountName: dstAcc?.name || null,
          categoryName: catDisplay,
          note: trx.note,
          sourceLabel: "FinMan App",
          newAccountBalance: srcAcc.currentBalance,
          occurredAt: trx.occurredAt,
        });
      }
    }

    return NextResponse.json({
      success: true,
      data: {
        ...trx,
        amount: trx.amount.toString(),
      },
    });
  } catch (error: any) {
    console.error("POST /api/transactions error:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Gagal mencatat transaksi" },
      { status: 500 }
    );
  }
}

