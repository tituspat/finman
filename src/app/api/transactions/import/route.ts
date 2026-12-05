import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { TransactionType, CategoryKind, AccountType } from "@prisma/client";

interface ImportRow {
  date: string;
  account: string;
  category?: string;
  type: "EXPENSE" | "INCOME" | "TRANSFER";
  amount: number;
  note?: string;
  toAccount?: string;
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ success: false, error: "User not found" }, { status: 404 });
    }

    const body = await request.json();
    const { items }: { items: ImportRow[] } = body;

    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { success: false, error: "Data transaksi untuk diimpor tidak boleh kosong" },
        { status: 400 }
      );
    }

    // 1. Ambil cache akun dan kategori pengguna yang sudah ada
    const [existingAccounts, existingCategories] = await Promise.all([
      db.account.findMany({ where: { userId: user.id, archivedAt: null } }),
      db.category.findMany({ where: { userId: user.id, archivedAt: null } }),
    ]);

    const accountMap = new Map<string, string>();
    existingAccounts.forEach((a) => accountMap.set(a.name.toLowerCase().trim(), a.id));

    const categoryMap = new Map<string, string>();
    existingCategories.forEach((c) =>
      categoryMap.set(`${c.name.toLowerCase().trim()}_${c.kind}`, c.id)
    );

    let importedCount = 0;
    const errors: string[] = [];

    // 2. Eksekusi impor berurutan dalam transaksi
    await db.$transaction(async (tx) => {
      for (let i = 0; i < items.length; i++) {
        const row = items[i];
        if (!row.account || !row.amount || row.amount <= 0) {
          continue;
        }

        const accKey = row.account.toLowerCase().trim();
        let accountId = accountMap.get(accKey);

        // Jika akun belum ada, buat akun baru otomatis
        if (!accountId) {
          const isCredit =
            accKey.includes("kredit") ||
            accKey.includes("credit") ||
            accKey.includes("paylater") ||
            accKey.includes("spaylater");

          const newAcc = await tx.account.create({
            data: {
              userId: user.id,
              name: row.account.trim(),
              type: isCredit ? AccountType.CREDIT_CARD : AccountType.BANK,
              accountClass: isCredit ? "LIABILITY" : "ASSET",
              currentBalance: BigInt(0),
            },
          });
          accountId = newAcc.id;
          accountMap.set(accKey, accountId);
        }

        // Tentukan Kategori
        let categoryId: string | null = null;
        if (row.category && row.type !== "TRANSFER") {
          const catKey = `${row.category.toLowerCase().trim()}_${row.type}`;
          categoryId = categoryMap.get(catKey) || null;

          if (!categoryId) {
            const newCat = await tx.category.create({
              data: {
                userId: user.id,
                name: row.category.trim(),
                kind: row.type as CategoryKind,
              },
            });
            categoryId = newCat.id;
            categoryMap.set(catKey, categoryId);
          }
        }

        // Akun Tujuan jika transfer
        let toAccountId: string | null = null;
        if (row.type === "TRANSFER" && row.toAccount) {
          const toKey = row.toAccount.toLowerCase().trim();
          toAccountId = accountMap.get(toKey) || null;
          if (!toAccountId) {
            const newTo = await tx.account.create({
              data: {
                userId: user.id,
                name: row.toAccount.trim(),
                type: AccountType.BANK,
                accountClass: "ASSET",
                currentBalance: BigInt(0),
              },
            });
            toAccountId = newTo.id;
            accountMap.set(toKey, toAccountId);
          }
        }

        // Parsing tanggal transaksi
        let occurredAt = new Date();
        if (row.date) {
          const parsedDate = new Date(row.date);
          if (!isNaN(parsedDate.getTime())) {
            occurredAt = parsedDate;
          }
        }

        const amountBigInt = BigInt(Math.round(row.amount));

        // Buat record transaksi
        await tx.transaction.create({
          data: {
            userId: user.id,
            type: row.type as TransactionType,
            amount: amountBigInt,
            accountId,
            toAccountId,
            categoryId,
            occurredAt,
            note: row.note ? row.note.trim() : "Import Money Manager",
            source: "MANUAL",
          },
        });

        // Update saldo akun
        if (row.type === "EXPENSE") {
          await tx.account.update({
            where: { id: accountId },
            data: { currentBalance: { decrement: amountBigInt } },
          });
        } else if (row.type === "INCOME") {
          await tx.account.update({
            where: { id: accountId },
            data: { currentBalance: { increment: amountBigInt } },
          });
        } else if (row.type === "TRANSFER" && toAccountId) {
          await tx.account.update({
            where: { id: accountId },
            data: { currentBalance: { decrement: amountBigInt } },
          });
          await tx.account.update({
            where: { id: toAccountId },
            data: { currentBalance: { increment: amountBigInt } },
          });
        }

        importedCount++;
      }
    });

    return NextResponse.json({
      success: true,
      message: `Berhasil mengimpor ${importedCount} transaksi`,
      count: importedCount,
    });
  } catch (error: any) {
    console.error("POST /api/transactions/import error:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Gagal mengimpor data transaksi" },
      { status: 500 }
    );
  }
}

