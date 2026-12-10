import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { LedgerService } from "@/services/ledgerService";
import { TelegramService } from "@/services/telegramService";

export async function POST(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ success: false, error: "User not found" }, { status: 404 });
    }

    const sub = await db.subscription.findFirst({
      where: { id: params.id, userId: user.id },
      include: { account: true, category: true },
    });

    if (!sub) {
      return NextResponse.json({ success: false, error: "Jadwal rutin tidak ditemukan" }, { status: 404 });
    }

    const isIncome = sub.category?.kind === "INCOME";

    // Eksekusi mutasi saldo atomik (INCOME menambah saldo, EXPENSE memotong saldo)
    const trx = await LedgerService.createTransaction({
      userId: user.id,
      type: isIncome ? "INCOME" : "EXPENSE",
      amount: sub.amount,
      accountId: sub.accountId,
      categoryId: sub.categoryId,
      occurredAt: new Date(),
      note: isIncome ? `Konfirmasi Pemasukan Rutin: ${sub.name}` : `Konfirmasi Langganan: ${sub.name}`,
      source: "SUBSCRIPTION",
      subscriptionId: sub.id,
    });

    // Cari run yang pending jika ada
    const pendingRun = await db.subscriptionRun.findFirst({
      where: {
        subscriptionId: sub.id,
        status: "PENDING_CONFIRMATION",
      },
      orderBy: { scheduledDate: "desc" },
    });

    if (pendingRun) {
      await db.subscriptionRun.update({
        where: { id: pendingRun.id },
        data: {
          status: "POSTED",
          transactionId: trx.id,
          executedAt: new Date(),
        },
      });
    }

    const latestAcc = await db.account.findUnique({
      where: { id: sub.accountId },
      select: { currentBalance: true },
    });
    await TelegramService.notifyTransaction({
      userId: user.id,
      type: isIncome ? "INCOME" : "EXPENSE",
      amount: sub.amount,
      accountName: sub.account.name,
      categoryName: sub.category?.name || null,
      note: sub.name,
      sourceLabel: isIncome ? "Konfirmasi Pendapatan Rutin" : "Konfirmasi Langganan",
      newAccountBalance: latestAcc?.currentBalance ?? null,
    });

    return NextResponse.json({
      success: true,
      message: isIncome
        ? `Pemasukan ${sub.name} berhasil dikonfirmasi dan ditambahkan ke saldo ${sub.account.name}`
        : `Pembayaran ${sub.name} berhasil dikonfirmasi dan saldo telah dipotong`,
      data: {
        transaction: {
          ...trx,
          amount: trx.amount.toString(),
        },
      },
    });
  } catch (error: any) {
    console.error("POST /api/subscriptions/[id]/confirm error:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Internal server error" },
      { status: 500 }
    );
  }
}

