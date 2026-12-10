import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  getCurrentUser,
  generateUserWebhookKey,
  verifyUserWebhookKey,
} from "@/lib/auth";
import { EmailParserService, RawBankEmailInput } from "@/services/emailParserService";
import { LedgerService } from "@/services/ledgerService";
import { TelegramService } from "@/services/telegramService";
import { formatIDR } from "@/lib/utils";

/**
 * GET /api/webhooks/email-transaction
 * Mengembalikan konfigurasi Webhook Email & Token khusus untuk user yang sedang aktif
 */
export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const webhookKey = generateUserWebhookKey(user.id);
    const url = new URL(request.url);
    const rawBase = (process.env.NEXT_PUBLIC_APP_URL || `${url.protocol}//${url.host}`).trim();
    const baseUrl = /^https?:\/\//i.test(rawBase) ? rawBase : `https://${rawBase}`;
    const webhookEndpoint = `${baseUrl.replace(/\/$/, "")}/api/webhooks/email-transaction`;

    const accounts = await db.account.findMany({
      where: { userId: user.id, archivedAt: null },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        name: true,
        type: true,
        institution: true,
        currentBalance: true,
      },
    });

    // Ambil 10 transaksi terakhir yang tercatat otomatis dari email (source = SYSTEM & note diawali [Auto-Email)
    const recentAutoTransactions = await db.transaction.findMany({
      where: {
        userId: user.id,
        deletedAt: null,
        note: { startsWith: "[Auto-Email" },
      },
      include: {
        account: { select: { name: true } },
        category: { select: { name: true, color: true } },
      },
      orderBy: { occurredAt: "desc" },
      take: 10,
    });

    return NextResponse.json({
      success: true,
      data: {
        user: { id: user.id, name: user.name, email: user.email },
        webhookKey,
        webhookEndpoint,
        accounts: accounts.map((a) => ({
          ...a,
          currentBalance: a.currentBalance.toString(),
        })),
        recentAutoTransactions: recentAutoTransactions.map((t) => ({
          id: t.id,
          type: t.type,
          amount: t.amount.toString(),
          note: t.note,
          occurredAt: t.occurredAt,
          accountName: t.account.name,
          categoryName: t.category?.name || "Tanpa Kategori",
        })),
      },
    });
  } catch (error: any) {
    console.error("GET /api/webhooks/email-transaction error:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Gagal memuat konfigurasi webhook" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/webhooks/email-transaction
 * Menerima diteruskannya email bukti transaksi dari Google Apps Script / Webhook Email
 * atau dari fitur Simulator di halaman Otomatisasi Email.
 */
export async function POST(request: Request) {
  try {
    const url = new URL(request.url);
    const body = await request.json();

    // 1. Autentikasi via Webhook Key (Header / Query / Body) atau Session Cookie
    const authHeader = request.headers.get("authorization") || "";
    const bearerToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
    const headerKey = request.headers.get("x-webhook-key") || "";
    const queryKey = url.searchParams.get("key") || "";
    const bodyKey = body.webhookKey || "";

    const rawToken = bearerToken || headerKey || queryKey || bodyKey;

    let userId: string | null = null;
    if (rawToken) {
      userId = verifyUserWebhookKey(rawToken);
    }

    if (!userId) {
      // Fallback ke session user (untuk pengujian dari Simulator UI atau mode dev)
      const sessionUser = await getCurrentUser();
      if (sessionUser) {
        userId = sessionUser.id;
      }
    }

    if (!userId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized: Webhook Key tidak valid atau belum login" },
        { status: 401 }
      );
    }

    // 2. Ambil daftar akun & kategori milik pengguna untuk pencocokan otomatis
    const [userAccounts, userCategories] = await Promise.all([
      db.account.findMany({
        where: { userId, archivedAt: null },
        orderBy: { createdAt: "asc" },
      }),
      db.category.findMany({
        where: { userId, archivedAt: null },
      }),
    ]);

    if (userAccounts.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error: "Anda belum memiliki akun dompet/bank aktif di FinMan. Buat minimal 1 akun terlebih dahulu.",
        },
        { status: 400 }
      );
    }

    // 3. Normalisasi input menjadi array email
    const emailItems: (RawBankEmailInput & { accountId?: string })[] = Array.isArray(body.emails)
      ? body.emails
      : [
          {
            from: body.from || "",
            subject: body.subject || "",
            body: body.body || body.text || body.snippet || "",
            date: body.date,
            messageId: body.messageId,
            accountId: body.accountId,
            preferredAccountName: body.preferredAccountName,
          },
        ];

    const processedResults: any[] = [];
    const skippedResults: any[] = [];

    for (const item of emailItems) {
      const parsed = EmailParserService.parseBankEmail(item);
      if (!parsed) {
        skippedResults.push({
          subject: item.subject || "(Tanpa Subjek)",
          reason: "Tidak ditemukan nominal transaksi Rupiah yang valid di dalam email",
        });
        continue;
      }

      // Cek duplikasi berdasarkan messageId jika dikirim oleh Google Apps Script
      const msgSignature = item.messageId ? ` #${item.messageId.slice(-8)}` : "";
      if (msgSignature) {
        const duplicate = await db.transaction.findFirst({
          where: {
            userId,
            deletedAt: null,
            note: { endsWith: msgSignature },
          },
        });
        if (duplicate) {
          skippedResults.push({
            subject: item.subject,
            reason: "Email ini sudah pernah dicatat sebelumnya (Anti-Duplikat)",
          });
          continue;
        }
      }

      // 4. Pilih akun bank/dompet secara otomatis
      let matchedAccount = item.accountId
        ? userAccounts.find((a) => a.id === item.accountId)
        : undefined;

      if (!matchedAccount && parsed.bankName !== "Bank") {
        const bankLower = parsed.bankName.toLowerCase();
        matchedAccount = userAccounts.find(
          (a) =>
            a.name.toLowerCase().includes(bankLower) ||
            (a.institution && a.institution.toLowerCase().includes(bankLower))
        );
      }

      // Fallback ke akun BANK/EWALLET pertama atau akun pertama
      if (!matchedAccount) {
        matchedAccount =
          userAccounts.find((a) => a.type === "BANK" || a.type === "EWALLET") ||
          userAccounts[0];
      }

      // 5. Pilih kategori secara otomatis berdasarkan categoryHint
      const kindNeeded = parsed.type === "INCOME" ? "INCOME" : "EXPENSE";
      const hintLower = parsed.categoryHint.toLowerCase();

      let matchedCategory = userCategories.find(
        (c) => c.kind === kindNeeded && c.name.toLowerCase().includes(hintLower)
      );

      if (!matchedCategory) {
        matchedCategory =
          userCategories.find(
            (c) => c.kind === kindNeeded && c.name.toLowerCase().includes("lainnya")
          ) || userCategories.find((c) => c.kind === kindNeeded);
      }

      const finalNote = `${parsed.rawSummary}${msgSignature}`.slice(0, 250);

      // 6. Buat transaksi atomik & potong/tambah saldo akun via LedgerService
      const createdTrx = await LedgerService.createTransaction({
        userId,
        type: parsed.type,
        amount: parsed.amount,
        accountId: matchedAccount.id,
        categoryId: matchedCategory?.id,
        occurredAt: parsed.occurredAt,
        note: finalNote,
        source: "SYSTEM",
      });

      // 7. Buat notifikasi in-app agar muncul di lonceng Header
      await db.notification.create({
        data: {
          userId,
          type: "EMAIL_AUTO_SYNC",
          title: `⚡ Auto-Sync ${parsed.bankName}: ${
            parsed.type === "INCOME" ? "+" : "-"
          }${formatIDR(parsed.amount)}`,
          body: `${
            parsed.type === "INCOME" ? "Dana masuk" : "Pembayaran"
          } "${parsed.merchantOrTarget}" otomatis tercatat pada akun ${
            matchedAccount.name
          } (${matchedCategory?.name || "Umum"}).`,
          refType: "TRANSACTION",
          refId: createdTrx.id,
        },
      });

      // 8. Teruskan notifikasi real-time ke Telegram (jika aktif)
      const latestAcc = await db.account.findUnique({
        where: { id: matchedAccount.id },
        select: { currentBalance: true },
      });
      await TelegramService.notifyTransaction({
        userId,
        type: parsed.type,
        amount: parsed.amount,
        accountName: matchedAccount.name,
        categoryName: matchedCategory?.name || "Umum",
        note: parsed.merchantOrTarget || finalNote,
        sourceLabel: `Auto-Email ${parsed.bankName}`,
        newAccountBalance: latestAcc?.currentBalance ?? null,
        occurredAt: parsed.occurredAt,
      });

      processedResults.push({
        transactionId: createdTrx.id,
        bankName: parsed.bankName,
        accountId: matchedAccount.id,
        accountName: matchedAccount.name,
        categoryName: matchedCategory?.name || "Umum",
        type: parsed.type,
        amount: parsed.amount.toString(),
        merchantOrTarget: parsed.merchantOrTarget,
        note: finalNote,
        occurredAt: parsed.occurredAt,
      });
    }

    return NextResponse.json({
      success: true,
      message: `${processedResults.length} transaksi email berhasil dicatat otomatis`,
      processedCount: processedResults.length,
      skippedCount: skippedResults.length,
      processed: processedResults,
      skipped: skippedResults,
    });
  } catch (error: any) {
    console.error("POST /api/webhooks/email-transaction error:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Gagal memproses webhook email bank" },
      { status: 500 }
    );
  }
}

