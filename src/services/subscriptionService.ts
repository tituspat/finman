import { db } from "@/lib/db";
import { calculateNextOccurrence } from "@/lib/recurrence";
import { LedgerService } from "./ledgerService";
import { TelegramService } from "./telegramService";
import { format } from "date-fns";

/**
 * Subscription Service — Automates scheduled subscription runs with idempotency guarantees.
 */
export class SubscriptionService {
  /**
   * Processes all active subscriptions due on or before today.
   * Guaranteed to be idempotent: repeated runs within the same date will not create duplicate transactions.
   */
  static async processDueSubscriptions() {
    const today = new Date();
    today.setHours(23, 59, 59, 999);

    const dueSubscriptions = await db.subscription.findMany({
      where: {
        status: "ACTIVE",
        nextRunDate: { lte: today },
      },
      include: {
        account: true,
        category: true,
      },
    });

    const results = {
      processed: 0,
      posted: 0,
      skipped: 0,
      failed: 0,
      errors: [] as string[],
    };

    for (const sub of dueSubscriptions) {
      results.processed++;
      const scheduledDate = sub.nextRunDate;

      try {
        // 1. Idempotency Check: Pastikan belum pernah dieksekusi untuk scheduledDate ini
        const existingRun = await db.subscriptionRun.findUnique({
          where: {
            subscriptionId_scheduledDate: {
              subscriptionId: sub.id,
              scheduledDate,
            },
          },
        });

        if (existingRun && (existingRun.status === "POSTED" || existingRun.status === "SKIPPED")) {
          results.skipped++;
          // Hitung dan update next_run_date berikutnya
          await this.advanceNextRunDate(sub.id, scheduledDate);
          continue;
        }

        const isIncome = sub.category?.kind === "INCOME";
        const trxType = isIncome ? "INCOME" : "EXPENSE";

        if (sub.mode === "AUTO") {
          // 2. Eksekusi Auto-Post transaksi via LedgerService (INCOME menambah saldo, EXPENSE memotong saldo)
          const trx = await LedgerService.createTransaction({
            userId: sub.userId,
            type: trxType,
            amount: sub.amount,
            accountId: sub.accountId,
            categoryId: sub.categoryId,
            occurredAt: scheduledDate,
            note: `Auto: ${sub.name}`,
            source: "SUBSCRIPTION",
            subscriptionId: sub.id,
          });

          // 3. Catat status run POSTED
          await db.subscriptionRun.upsert({
            where: {
              subscriptionId_scheduledDate: {
                subscriptionId: sub.id,
                scheduledDate,
              },
            },
            create: {
              subscriptionId: sub.id,
              scheduledDate,
              status: "POSTED",
              transactionId: trx.id,
              executedAt: new Date(),
            },
            update: {
              status: "POSTED",
              transactionId: trx.id,
              executedAt: new Date(),
            },
          });

          // 4. Buat notifikasi in-app
          await db.notification.create({
            data: {
              userId: sub.userId,
              type: "SUBSCRIPTION_POSTED",
              title: isIncome ? "Pendapatan Rutin Masuk" : "Langganan Tercatat",
              body: isIncome
                ? `${sub.name} sebesar Rp ${sub.amount.toLocaleString("id-ID")} telah ditambahkan ke ${sub.account.name}.`
                : `${sub.name} sebesar Rp ${sub.amount.toLocaleString("id-ID")} telah dipotong dari ${sub.account.name}.`,
              refType: "SUBSCRIPTION",
              refId: sub.id,
            },
          });

          // 4b. Kirim notifikasi ke Telegram (jika aktif)
          const updatedAcc = await db.account.findUnique({
            where: { id: sub.accountId },
            select: { currentBalance: true },
          });
          await TelegramService.notifyTransaction({
            userId: sub.userId,
            type: trxType,
            amount: sub.amount,
            accountName: sub.account.name,
            categoryName: sub.category?.name || null,
            note: `Jadwal Rutin: ${sub.name}`,
            sourceLabel: isIncome ? "Pendapatan Rutin Otomatis" : "Langganan Otomatis",
            newAccountBalance: updatedAcc?.currentBalance ?? null,
            occurredAt: scheduledDate,
          });

          results.posted++;
        } else {
          // Mode CONFIRM: Buat record PENDING_CONFIRMATION dan kirim notifikasi
          await db.subscriptionRun.upsert({
            where: {
              subscriptionId_scheduledDate: {
                subscriptionId: sub.id,
                scheduledDate,
              },
            },
            create: {
              subscriptionId: sub.id,
              scheduledDate,
              status: "PENDING_CONFIRMATION",
            },
            update: {
              status: "PENDING_CONFIRMATION",
            },
          });

          const confirmTitle = isIncome ? "Konfirmasi Pendapatan Rutin" : "Konfirmasi Langganan";
          const confirmBody = isIncome
            ? `Pemasukan ${sub.name} sebesar Rp ${sub.amount.toLocaleString("id-ID")} ke ${sub.account.name} menunggu konfirmasi Anda.`
            : `Pembayaran ${sub.name} sebesar Rp ${sub.amount.toLocaleString("id-ID")} menunggu konfirmasi Anda.`;

          await db.notification.create({
            data: {
              userId: sub.userId,
              type: "SUBSCRIPTION_CONFIRMATION_REQUIRED",
              title: confirmTitle,
              body: confirmBody,
              refType: "SUBSCRIPTION",
              refId: sub.id,
            },
          });

          await TelegramService.notifyGeneric(sub.userId, confirmTitle, confirmBody, "⏳");
        }

        // 5. Majukan next_run_date
        await this.advanceNextRunDate(sub.id, scheduledDate);
      } catch (err: any) {
        results.failed++;
        const msg = `Gagal memproses langganan ${sub.name}: ${err?.message || err}`;
        results.errors.push(msg);

        await db.subscriptionRun.upsert({
          where: {
            subscriptionId_scheduledDate: {
              subscriptionId: sub.id,
              scheduledDate,
            },
          },
          create: {
            subscriptionId: sub.id,
            scheduledDate,
            status: "FAILED",
            errorMessage: err?.message || String(err),
          },
          update: {
            status: "FAILED",
            errorMessage: err?.message || String(err),
          },
        });
      }
    }

    return results;
  }

  /**
   * Advances next_run_date to the next occurrence date after current scheduledDate.
   */
  private static async advanceNextRunDate(subscriptionId: string, currentScheduledDate: Date) {
    const sub = await db.subscription.findUniqueOrThrow({
      where: { id: subscriptionId },
    });

    const nextDate = calculateNextOccurrence(
      {
        scheduleType: sub.scheduleType,
        interval: sub.interval,
        dayOfMonth: sub.dayOfMonth,
        weekOfMonth: sub.weekOfMonth,
        weekdays: sub.weekdays,
        month: sub.month,
        startDate: sub.startDate,
      },
      new Date(currentScheduledDate.getTime() + 86400000) // start search from tomorrow
    );

    const newOccurrencesCount = sub.occurrencesCount + 1;
    let newStatus = sub.status;

    if (sub.endType === "AFTER_COUNT" && sub.maxOccurrences && newOccurrencesCount >= sub.maxOccurrences) {
      newStatus = "ENDED";
    } else if (sub.endType === "ON_DATE" && sub.endDate && nextDate > sub.endDate) {
      newStatus = "ENDED";
    }

    await db.subscription.update({
      where: { id: subscriptionId },
      data: {
        nextRunDate: nextDate,
        occurrencesCount: newOccurrencesCount,
        status: newStatus,
      },
    });
  }
}

