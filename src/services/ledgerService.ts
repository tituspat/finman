import { db } from "@/lib/db";
import { TransactionType, TransactionDirection, TransactionSource } from "@prisma/client";

export interface CreateTransactionDTO {
  userId: string;
  type: TransactionType;
  direction?: TransactionDirection;
  amount: bigint;
  accountId: string;
  toAccountId?: string;
  categoryId?: string;
  occurredAt?: Date;
  note?: string;
  source?: TransactionSource;
  subscriptionId?: string;
  adminFee?: bigint;
}

export interface UpdateTransactionDTO {
  userId: string;
  transactionId: string;
  type?: TransactionType;
  amount?: bigint;
  accountId?: string;
  toAccountId?: string | null;
  categoryId?: string | null;
  occurredAt?: Date;
  note?: string | null;
}

/**
 * Ledger Service — Guarantees atomic ledger mutations and account balance consistency.
 */
export class LedgerService {
  /**
   * Creates a transaction and atomically updates affected account balances.
   */
  static async createTransaction(dto: CreateTransactionDTO) {
    if (dto.amount <= BigInt(0)) {
      throw new Error("Nominal transaksi harus lebih besar dari 0");
    }

    return await db.$transaction(async (tx) => {
      // 1. Validasi akun sumber
      const sourceAcc = await tx.account.findFirst({
        where: { id: dto.accountId, userId: dto.userId, archivedAt: null },
      });
      if (!sourceAcc) throw new Error("Akun sumber tidak ditemukan atau diarsipkan");

      // 2. Validasi transfer jika tipe TRANSFER
      if (dto.type === "TRANSFER") {
        if (!dto.toAccountId) throw new Error("Akun tujuan wajib diisi untuk transfer");
        if (dto.toAccountId === dto.accountId) throw new Error("Akun tujuan tidak boleh sama dengan akun sumber");

        const targetAcc = await tx.account.findFirst({
          where: { id: dto.toAccountId, userId: dto.userId, archivedAt: null },
        });
        if (!targetAcc) throw new Error("Akun tujuan tidak ditemukan atau diarsipkan");
      }

      // 3. Simpan record transaksi utama
      const trx = await tx.transaction.create({
        data: {
          userId: dto.userId,
          type: dto.type,
          direction: dto.direction || null,
          amount: dto.amount,
          accountId: dto.accountId,
          toAccountId: dto.toAccountId || null,
          categoryId: dto.categoryId || null,
          occurredAt: dto.occurredAt || new Date(),
          note: dto.note?.trim() || null,
          source: dto.source || "MANUAL",
          subscriptionId: dto.subscriptionId || null,
        },
      });

      // 4. Mutasi Saldo Atomik
      if (dto.type === "EXPENSE") {
        await tx.account.update({
          where: { id: dto.accountId },
          data: { currentBalance: { decrement: dto.amount } },
        });
      } else if (dto.type === "INCOME") {
        await tx.account.update({
          where: { id: dto.accountId },
          data: { currentBalance: { increment: dto.amount } },
        });
      } else if (dto.type === "TRANSFER") {
        // Kurangi dari akun asal
        await tx.account.update({
          where: { id: dto.accountId },
          data: { currentBalance: { decrement: dto.amount } },
        });
        // Tambahkan ke akun tujuan
        await tx.account.update({
          where: { id: dto.toAccountId! },
          data: { currentBalance: { increment: dto.amount } },
        });

        // Jika ada biaya admin transfer
        if (dto.adminFee && dto.adminFee > BigInt(0)) {
          // Cari kategori biaya admin
          const adminCategory = await tx.category.findFirst({
            where: { userId: dto.userId, name: { contains: "Biaya Admin" }, kind: "EXPENSE" },
          });

          await tx.transaction.create({
            data: {
              userId: dto.userId,
              type: "EXPENSE",
              amount: dto.adminFee,
              accountId: dto.accountId,
              categoryId: adminCategory?.id || null,
              occurredAt: dto.occurredAt || new Date(),
              note: `Biaya Admin Transfer (${sourceAcc.name})`,
              source: "MANUAL",
              linkedTransactionId: trx.id,
            },
          });

          await tx.account.update({
            where: { id: dto.accountId },
            data: { currentBalance: { decrement: dto.adminFee } },
          });
        }
      } else if (dto.type === "ADJUSTMENT") {
        const delta = dto.direction === "IN" ? dto.amount : -dto.amount;
        await tx.account.update({
          where: { id: dto.accountId },
          data: { currentBalance: { increment: delta } },
        });
      }

      return trx;
    });
  }

  /**
   * Updates an existing transaction and atomically reconciles account balances.
   */
  static async updateTransaction(dto: UpdateTransactionDTO) {
    return await db.$transaction(async (tx) => {
      const oldTrx = await tx.transaction.findFirst({
        where: { id: dto.transactionId, userId: dto.userId, deletedAt: null },
      });
      if (!oldTrx) throw new Error("Transaksi tidak ditemukan");

      // 1. Rollback dampak saldo transaksi lama
      if (oldTrx.type === "EXPENSE") {
        await tx.account.update({
          where: { id: oldTrx.accountId },
          data: { currentBalance: { increment: oldTrx.amount } },
        });
      } else if (oldTrx.type === "INCOME") {
        await tx.account.update({
          where: { id: oldTrx.accountId },
          data: { currentBalance: { decrement: oldTrx.amount } },
        });
      } else if (oldTrx.type === "TRANSFER") {
        await tx.account.update({
          where: { id: oldTrx.accountId },
          data: { currentBalance: { increment: oldTrx.amount } },
        });
        if (oldTrx.toAccountId) {
          await tx.account.update({
            where: { id: oldTrx.toAccountId },
            data: { currentBalance: { decrement: oldTrx.amount } },
          });
        }
      } else if (oldTrx.type === "ADJUSTMENT") {
        const delta = oldTrx.direction === "IN" ? -oldTrx.amount : oldTrx.amount;
        await tx.account.update({
          where: { id: oldTrx.accountId },
          data: { currentBalance: { increment: delta } },
        });
      }

      // 2. Siapkan data baru
      const newType = dto.type || oldTrx.type;
      const newAmount = dto.amount !== undefined ? dto.amount : oldTrx.amount;
      const newAccountId = dto.accountId || oldTrx.accountId;
      const newToAccountId = dto.toAccountId !== undefined ? dto.toAccountId : oldTrx.toAccountId;
      const newCategoryId = dto.categoryId !== undefined ? dto.categoryId : oldTrx.categoryId;
      const newOccurredAt = dto.occurredAt || oldTrx.occurredAt;
      const newNote = dto.note !== undefined ? dto.note : oldTrx.note;

      if (newAmount <= BigInt(0)) {
        throw new Error("Nominal transaksi harus lebih besar dari 0");
      }

      // 3. Terapkan dampak saldo transaksi baru
      if (newType === "EXPENSE") {
        await tx.account.update({
          where: { id: newAccountId },
          data: { currentBalance: { decrement: newAmount } },
        });
      } else if (newType === "INCOME") {
        await tx.account.update({
          where: { id: newAccountId },
          data: { currentBalance: { increment: newAmount } },
        });
      } else if (newType === "TRANSFER") {
        if (!newToAccountId) throw new Error("Akun tujuan wajib diisi untuk transfer");
        await tx.account.update({
          where: { id: newAccountId },
          data: { currentBalance: { decrement: newAmount } },
        });
        await tx.account.update({
          where: { id: newToAccountId },
          data: { currentBalance: { increment: newAmount } },
        });
      } else if (newType === "ADJUSTMENT") {
        const delta = oldTrx.direction === "IN" ? newAmount : -newAmount;
        await tx.account.update({
          where: { id: newAccountId },
          data: { currentBalance: { increment: delta } },
        });
      }

      // 4. Update transaksi record
      return await tx.transaction.update({
        where: { id: oldTrx.id },
        data: {
          type: newType,
          amount: newAmount,
          accountId: newAccountId,
          toAccountId: newToAccountId,
          categoryId: newCategoryId,
          occurredAt: newOccurredAt,
          note: newNote?.trim() || null,
        },
      });
    });
  }

  /**
   * Soft deletes a transaction and atomically rolls back account balances.
   */
  static async deleteTransaction(userId: string, transactionId: string) {
    return await db.$transaction(async (tx) => {
      const trx = await tx.transaction.findFirst({
        where: { id: transactionId, userId, deletedAt: null },
      });
      if (!trx) throw new Error("Transaksi tidak ditemukan atau sudah dihapus");

      // Rollback saldo akun
      if (trx.type === "EXPENSE") {
        await tx.account.update({
          where: { id: trx.accountId },
          data: { currentBalance: { increment: trx.amount } },
        });
      } else if (trx.type === "INCOME") {
        await tx.account.update({
          where: { id: trx.accountId },
          data: { currentBalance: { decrement: trx.amount } },
        });
      } else if (trx.type === "TRANSFER") {
        await tx.account.update({
          where: { id: trx.accountId },
          data: { currentBalance: { increment: trx.amount } },
        });
        if (trx.toAccountId) {
          await tx.account.update({
            where: { id: trx.toAccountId },
            data: { currentBalance: { decrement: trx.amount } },
          });
        }
      } else if (trx.type === "ADJUSTMENT") {
        const delta = trx.direction === "IN" ? -trx.amount : trx.amount;
        await tx.account.update({
          where: { id: trx.accountId },
          data: { currentBalance: { increment: delta } },
        });
      }

      // Jika ada transaksi biaya admin tertaut
      const linkedTrx = await tx.transaction.findFirst({
        where: { linkedTransactionId: trx.id, deletedAt: null },
      });
      if (linkedTrx) {
        await tx.account.update({
          where: { id: linkedTrx.accountId },
          data: { currentBalance: { increment: linkedTrx.amount } },
        });
        await tx.transaction.update({
          where: { id: linkedTrx.id },
          data: { deletedAt: new Date() },
        });
      }

      // Soft delete transaksi utama
      return await tx.transaction.update({
        where: { id: trx.id },
        data: { deletedAt: new Date() },
      });
    });
  }

  /**
   * Adjusts account balance (Reconciliation) and creates an ADJUSTMENT record.
   */
  static async reconcileAccount(userId: string, accountId: string, actualBalance: bigint, note?: string) {
    return await db.$transaction(async (tx) => {
      const acc = await tx.account.findFirstOrThrow({
        where: { id: accountId, userId, archivedAt: null },
      });

      const current = acc.currentBalance;
      const diff = actualBalance - current;

      if (diff === BigInt(0)) {
        return acc; // Saldo sudah sama persis
      }

      const direction: TransactionDirection = diff > BigInt(0) ? "IN" : "OUT";
      const absAmount = diff > BigInt(0) ? diff : -diff;

      await tx.transaction.create({
        data: {
          userId,
          type: "ADJUSTMENT",
          direction,
          amount: absAmount,
          accountId,
          occurredAt: new Date(),
          note: note || "Penyesuaian Saldo (Rekonsiliasi)",
          source: "MANUAL",
        },
      });

      return await tx.account.update({
        where: { id: accountId },
        data: { currentBalance: actualBalance },
      });
    });
  }
}
