import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { LedgerService } from "@/services/ledgerService";
import { TransactionType } from "@prisma/client";

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ success: false, error: "User not found" }, { status: 404 });
    }

    const trx = await db.transaction.findFirst({
      where: { id: params.id, userId: user.id, deletedAt: null },
      include: {
        account: true,
        category: true,
      },
    });

    if (!trx) {
      return NextResponse.json({ success: false, error: "Transaksi tidak ditemukan" }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      data: {
        ...trx,
        amount: trx.amount.toString(),
      },
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || "Failed to fetch transaction" },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ success: false, error: "User not found" }, { status: 404 });
    }

    const body = await request.json();
    const { type, amount, accountId, toAccountId, categoryId, occurredAt, note } = body;

    const parsedAmount = amount !== undefined ? BigInt(Math.round(Number(amount))) : undefined;

    const updated = await LedgerService.updateTransaction({
      userId: user.id,
      transactionId: params.id,
      type: type as TransactionType | undefined,
      amount: parsedAmount,
      accountId,
      toAccountId,
      categoryId,
      occurredAt: occurredAt ? new Date(occurredAt) : undefined,
      note,
    });

    return NextResponse.json({
      success: true,
      data: {
        ...updated,
        amount: updated.amount.toString(),
      },
    });
  } catch (error: any) {
    console.error("PUT /api/transactions/[id] error:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Gagal mengupdate transaksi" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ success: false, error: "User not found" }, { status: 404 });
    }

    await LedgerService.deleteTransaction(user.id, params.id);

    return NextResponse.json({
      success: true,
      message: "Transaksi berhasil dihapus dan saldo akun telah disesuaikan (rollback)",
    });
  } catch (error: any) {
    console.error("DELETE /api/transactions/[id] error:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Gagal menghapus transaksi" },
      { status: 500 }
    );
  }
}

