import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { AccountType, AccountClass } from "@prisma/client";

export const dynamic = "force-dynamic";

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
        {
          success: false,
          error: "Sesi login Anda tidak valid atau sudah kedaluwarsa. Silakan login ulang.",
        },
        { status: 401 }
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

    let result;
    const accountData = {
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
    };

    if (!isLiability && parsedInitialBalance !== BigInt(0)) {
      result = await db.$transaction(async (tx) => {
        const account = await tx.account.create({ data: accountData });

        await tx.transaction.create({
          data: {
            userId: user.id,
            type: "ADJUSTMENT",
            direction: parsedInitialBalance > BigInt(0) ? "IN" : "OUT",
            amount:
              parsedInitialBalance > BigInt(0)
                ? parsedInitialBalance
                : -parsedInitialBalance,
            accountId: account.id,
            occurredAt: new Date(),
            note: "Saldo Awal Pembukaan Akun",
            source: "SYSTEM",
          },
        });

        return account;
      });
    } else {
      result = await db.account.create({ data: accountData });
    }

    // Invalidate Next.js server cache so newly created account appears immediately
    revalidatePath("/");
    revalidatePath("/accounts");
    revalidatePath("/debts");
    revalidatePath("/transactions");
    revalidatePath("/analytics");

    return NextResponse.json(
      {
        success: true,
        data: {
          ...result,
          currentBalance: result.currentBalance.toString(),
          creditLimit: result.creditLimit ? result.creditLimit.toString() : null,
        },
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error("POST /api/accounts error:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Failed to create account" },
      { status: 500 }
    );
  }
}

