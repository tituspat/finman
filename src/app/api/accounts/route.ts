import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { AccountType, AccountClass } from "@prisma/client";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ success: true, data: [] });
    }

    const accounts = await db.account.findMany({
      where: { userId: user.id, archivedAt: null },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      include: {
        installments: {
          where: { status: "ACTIVE" },
        },
      },
    });

    return NextResponse.json({ success: true, data: accounts });
  } catch (error: any) {
    console.error("GET /api/accounts error:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Failed to fetch accounts" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { success: false, error: "User not found" },
        { status: 404 }
      );
    }

    const body = await request.json();
    const {
      name,
      type,
      institution,
      initialBalance = 0,
      creditLimit = 0,
      statementDay,
      dueDay,
      dueReminderDays = 3,
      color,
      icon,
      includeInNetWorth = true,
      sortOrder = 0,
    } = body;

    if (!name || !type) {
      return NextResponse.json(
        { success: false, error: "Nama akun dan tipe akun wajib diisi" },
        { status: 400 }
      );
    }

    // Determine accountClass from type
    const isLiability = ["CREDIT_CARD", "PAYLATER", "LOAN"].includes(type);
    const accountClass: AccountClass = isLiability ? "LIABILITY" : "ASSET";

    const parsedInitialBalance = BigInt(Math.round(Number(initialBalance) || 0));
    const parsedCreditLimit = isLiability ? BigInt(Math.round(Number(creditLimit) || 0)) : BigInt(0);

    // For liabilities: initial balance represents initial outstanding balance (negative balance)
    const startingBalance = isLiability ? -parsedInitialBalance : parsedInitialBalance;

    const result = await db.$transaction(async (tx) => {
      // 1. Buat akun
      const account = await tx.account.create({
        data: {
          userId: user.id,
          name: name.trim(),
          type: type as AccountType,
          accountClass,
          institution: institution ? institution.trim() : null,
          creditLimit: parsedCreditLimit,
          currentBalance: startingBalance,
          statementDay: statementDay ? parseInt(statementDay, 10) : null,
          dueDay: dueDay ? parseInt(dueDay, 10) : null,
          dueReminderDays: parseInt(dueReminderDays, 10) || 3,
          includeInNetWorth: Boolean(includeInNetWorth),
          sortOrder: Number(sortOrder) || 0,
          color: color || null,
          icon: icon || null,
        },
      });

      // 2. Jika ada saldo awal > 0 (aset), catat transaksi awal ADJUSTMENT untuk audit ledger
      if (!isLiability && parsedInitialBalance !== BigInt(0)) {
        await tx.transaction.create({
          data: {
            userId: user.id,
            type: "ADJUSTMENT",
            direction: parsedInitialBalance > BigInt(0) ? "IN" : "OUT",
            amount: parsedInitialBalance > BigInt(0) ? parsedInitialBalance : -parsedInitialBalance,
            accountId: account.id,
            occurredAt: new Date(),
            note: "Saldo Awal Pembukaan Akun",
            source: "SYSTEM",
          },
        });
      }

      return account;
    });

    return NextResponse.json({
      success: true,
      data: {
        ...result,
        currentBalance: result.currentBalance.toString(),
        creditLimit: result.creditLimit ? result.creditLimit.toString() : null,
      },
    });
  } catch (error: any) {
    console.error("POST /api/accounts error:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Failed to create account" },
      { status: 500 }
    );
  }
}

