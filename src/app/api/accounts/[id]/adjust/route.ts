import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { TransactionType, TransactionDirection } from "@prisma/client";

export async function POST(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ success: false, error: "User not found" }, { status: 404 });
    }

    const body = await request.json();
    const { newBalance, recordAs, categoryId, note } = body;

    if (newBalance === undefined || newBalance === null) {
      return NextResponse.json({ success: false, error: "Saldo baru wajib diisi" }, { status: 400 });
    }

    const parsedNewBalance = BigInt(Math.round(Number(newBalance)));

    const result = await db.$transaction(async (tx) => {
      const account = await tx.account.findFirstOrThrow({
        where: { id: params.id, userId: user.id, archivedAt: null },
      });

      const oldBalance = account.currentBalance;
      const diff = parsedNewBalance - oldBalance;

      // Jika tidak ada perubahan saldo
      if (diff === BigInt(0)) {
        return { account, transaction: null, diff: 0 };
      }

      const absAmount = diff > BigInt(0) ? diff : -diff;
      const isPositive = diff > BigInt(0);

      let trxType: TransactionType = "ADJUSTMENT";
      let trxDirection: TransactionDirection | undefined = isPositive ? "IN" : "OUT";

      if (recordAs === "EXPENSE") {
        trxType = "EXPENSE";
        trxDirection = undefined;
      } else if (recordAs === "INCOME") {
        trxType = "INCOME";
        trxDirection = undefined;
      } else {
        trxType = "ADJUSTMENT";
        trxDirection = isPositive ? "IN" : "OUT";
      }

      // Buat transaksi mutasi / selisih
      const transaction = await tx.transaction.create({
        data: {
          userId: user.id,
          type: trxType,
          direction: trxDirection ?? null,
          amount: absAmount,
          accountId: account.id,
          categoryId: categoryId || null,
          occurredAt: new Date(),
          note:
            note?.trim() ||
            (trxType === "ADJUSTMENT"
              ? "Penyesuaian Saldo (Rekonsiliasi)"
              : trxType === "EXPENSE"
              ? "Koreksi Pengeluaran"
              : "Koreksi Pemasukan"),
          source: "MANUAL",
        },
      });

      // Update saldo akun ke saldo baru
      const updatedAccount = await tx.account.update({
        where: { id: account.id },
        data: { currentBalance: parsedNewBalance },
      });

      return {
        account: updatedAccount,
        transaction,
        diff: diff.toString(),
      };
    });

    return NextResponse.json({
      success: true,
      data: {
        account: {
          ...result.account,
          currentBalance: result.account.currentBalance.toString(),
          creditLimit: result.account.creditLimit ? result.account.creditLimit.toString() : null,
        },
        transaction: result.transaction
          ? {
              ...result.transaction,
              amount: result.transaction.amount.toString(),
            }
          : null,
        diff: result.diff,
      },
    });
  } catch (error: any) {
    console.error("POST /api/accounts/[id]/adjust error:", error);
    return NextResponse.json({ success: false, error: error?.message || "Internal server error" }, { status: 500 });
  }
}
