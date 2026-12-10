import test, { describe, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";

import { formatIDR, formatDateID, formatDateTimeID, cn } from "../src/lib/utils";
import {
  hashPassword,
  verifyPassword,
  createSessionToken,
  verifySessionToken,
  generateUserWebhookKey,
  verifyUserWebhookKey,
} from "../src/lib/auth";
import { middleware } from "../src/middleware";
import { calculateNextOccurrence, getUpcomingOccurrences } from "../src/lib/recurrence";
import { EmailParserService } from "../src/services/emailParserService";
import { LedgerService } from "../src/services/ledgerService";
import { AnalyticsService } from "../src/services/analyticsService";
import { db, normalizeDatabaseUrl } from "../src/lib/db";

// ============================================================================
// 1. UTILITIES & FORMATTING TESTS
// ============================================================================
import {
  buildCategoryTree,
  buildCategorySelectOptions,
  formatCategoryDisplayName,
  RECOMMENDED_CATEGORY_TREE,
} from "../src/lib/categories";
import {
  escapeTelegramHtml,
  maskTelegramToken,
  formatTransactionTelegramMessage,
} from "../src/services/telegramService";

describe("1. Utilities & Formatting (src/lib/utils.ts)", () => {
  test("formatIDR memformat angka positif, negatif, nol, BigInt, dan string", () => {
    assert.equal(formatIDR(1500000), "Rp 1.500.000");
    assert.equal(formatIDR(-25000), "-Rp 25.000");
    assert.equal(formatIDR(0), "Rp 0");
    assert.equal(formatIDR(BigInt(8378100)), "Rp 8.378.100");
    assert.equal(formatIDR("450000"), "Rp 450.000");
    assert.equal(formatIDR(null), "Rp 0");
    assert.equal(formatIDR(undefined), "Rp 0");
    assert.equal(formatIDR("invalid-number"), "Rp 0");
  });

  test("formatDateID dan formatDateTimeID menghasilkan format tanggal Indonesia", () => {
    const sampleDate = new Date(2026, 9, 21, 14, 30); // 21 Okt 2026 14:30
    assert.equal(formatDateID(sampleDate), "21 Okt 2026");
    assert.equal(formatDateTimeID(sampleDate), "21 Okt 2026, 14:30");
  });

  test("cn menggabungkan dan menimpa class Tailwind dengan benar", () => {
    assert.equal(cn("px-2 py-1", "px-4"), "py-1 px-4");
  });

  test("normalizeDatabaseUrl membersihkan tanda kutip dan menambahkan pgbouncer & sslmode pada Supabase pooler", () => {
    const raw =
      '"postgresql://postgres.projref:pass@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres"';
    const normalized = normalizeDatabaseUrl(raw)!;
    assert.ok(!normalized.startsWith('"'));
    assert.ok(normalized.includes("pgbouncer=true"));
    assert.ok(normalized.includes("connection_limit=5"));
    assert.ok(normalized.includes("sslmode=require"));
  });
});

// ============================================================================
// 2. AUTHENTICATION, JWT & HMAC WEBHOOK SECURITY TESTS
// ============================================================================
describe("2. Auth, JWT Session & HMAC Webhook Security (src/lib/auth.ts)", () => {
  test("hashPassword & verifyPassword mengenkripsi dan memverifikasi sandi dengan benar", async () => {
    const plain = "FinManAman2026";
    const hash1 = await hashPassword(plain);
    const hash2 = await hashPassword(plain);

    assert.notEqual(hash1, plain);
    assert.notEqual(hash1, hash2, "Setiap hash harus memiliki salt unik");
    assert.equal(await verifyPassword(plain, hash1), true);
    assert.equal(await verifyPassword("SalahPassword123", hash1), false);
  });

  test("createSessionToken & verifySessionToken memvalidasi JWT dan menolak token palsu", async () => {
    const payload = {
      userId: "1060386d-6aca-46fa-ad01-9327bc7a9798",
      email: "owner@finman.local",
      name: "Patrick",
    };

    const token = await createSessionToken(payload);
    const decoded = await verifySessionToken(token);

    assert.ok(decoded, "Token valid harus terdekode");
    assert.equal(decoded?.userId, payload.userId);
    assert.equal(decoded?.email, payload.email);
    assert.equal(decoded?.name, payload.name);

    // Token dimodifikasi (tampered)
    const tampered = `${token.slice(0, -4)}xxxx`;
    assert.equal(await verifySessionToken(tampered), null);
    assert.equal(await verifySessionToken("not-a-jwt"), null);
  });

  test("generateUserWebhookKey & verifyUserWebhookKey memvalidasi HMAC token email bank", () => {
    const userId = "1060386d-6aca-46fa-ad01-9327bc7a9798";
    const key = generateUserWebhookKey(userId);

    assert.ok(key.startsWith(`fm_wh_${userId}_`));
    assert.equal(verifyUserWebhookKey(key), userId);

    // Signature dipalsukan
    const fakeKey = `${key.slice(0, -2)}00`;
    assert.equal(verifyUserWebhookKey(fakeKey), null);
    assert.equal(verifyUserWebhookKey("invalid_token"), null);
    assert.equal(verifyUserWebhookKey(""), null);
  });
});

// ============================================================================
// 3. SINGLE-OWNER MIDDLEWARE TESTS (NO LOGIN / NO REGISTER)
// ============================================================================
describe("3. Single-Owner Middleware — Tanpa Login (src/middleware.ts)", () => {
  test("Izinkan akses langsung ke /, /accounts, /transactions tanpa cookie login", async () => {
    const pages = ["/", "/accounts", "/transactions", "/debts", "/analytics", "/subscriptions"];
    for (const p of pages) {
      const req = new NextRequest(`http://localhost:3000${p}`);
      const res = await middleware(req);
      assert.equal(res.status, 200, `Halaman ${p} harus bisa diakses langsung tanpa login`);
    }
  });

  test("Izinkan akses langsung ke API internal (/api/accounts, /api/transactions) tanpa cookie", async () => {
    const apis = ["/api/accounts", "/api/transactions", "/api/dashboard"];
    for (const p of apis) {
      const req = new NextRequest(`http://localhost:3000${p}`);
      const res = await middleware(req);
      assert.equal(res.status, 200, `API ${p} harus lolos langsung di mode single-owner`);
    }
  });

  test("Arahkan rute lama /login dan /register otomatis ke Beranda (/)", async () => {
    const reqLogin = new NextRequest("http://localhost:3000/login");
    const resLogin = await middleware(reqLogin);
    assert.equal(resLogin.status, 307);
    assert.equal(new URL(resLogin.headers.get("location")!).pathname, "/");

    const reqRegister = new NextRequest("http://localhost:3000/register");
    const resRegister = await middleware(reqRegister);
    assert.equal(resRegister.status, 307);
    assert.equal(new URL(resRegister.headers.get("location")!).pathname, "/");
  });
});

// ============================================================================
// 4. RECURRENCE ENGINE TESTS (LANGGANAN OTOMATIS)
// ============================================================================
describe("4. Subscription Recurrence Engine (src/lib/recurrence.ts)", () => {
  const toYMD = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

  test("MONTHLY_DATE tanggal 31 otomatis clamp ke 28 Feb di tahun non-kabisat", () => {
    const dates = getUpcomingOccurrences(
      {
        scheduleType: "MONTHLY_DATE",
        interval: 1,
        dayOfMonth: 31,
        startDate: new Date(2026, 0, 31),
      },
      3
    );

    assert.deepEqual(dates.map(toYMD), ["2026-01-31", "2026-02-28", "2026-03-31"]);
  });

  test("MONTHLY_WEEKDAY (Sabtu minggu ke-2 & Jumat terakhir)", () => {
    const sabtu2 = getUpcomingOccurrences(
      {
        scheduleType: "MONTHLY_WEEKDAY",
        interval: 1,
        weekOfMonth: 2,
        weekdays: "6",
        startDate: new Date(2026, 9, 1),
      },
      3
    );
    assert.deepEqual(sabtu2.map(toYMD), ["2026-10-10", "2026-11-14", "2026-12-12"]);

    const jumatTerakhir = getUpcomingOccurrences(
      {
        scheduleType: "MONTHLY_WEEKDAY",
        interval: 1,
        weekOfMonth: -1,
        weekdays: "5",
        startDate: new Date(2026, 9, 1),
      },
      3
    );
    assert.deepEqual(jumatTerakhir.map(toYMD), ["2026-10-30", "2026-11-27", "2026-12-25"]);
  });

  test("WEEKLY setiap hari Senin dengan interval 1 minggu", () => {
    const mondays = getUpcomingOccurrences(
      {
        scheduleType: "WEEKLY",
        interval: 1,
        weekdays: "1",
        startDate: new Date(2026, 9, 12),
      },
      3
    );
    assert.deepEqual(mondays.map(toYMD), ["2026-10-12", "2026-10-19", "2026-10-26"]);
  });

  test("YEARLY 29 Feb menangani tahun kabisat (2028) dan non-kabisat (2027, 2029)", () => {
    const dates = getUpcomingOccurrences(
      {
        scheduleType: "YEARLY",
        interval: 1,
        month: 2,
        dayOfMonth: 29,
        startDate: new Date(2027, 0, 1),
      },
      3
    );
    assert.deepEqual(dates.map(toYMD), ["2027-02-28", "2028-02-29", "2029-02-28"]);

    const exactNext = calculateNextOccurrence(
      {
        scheduleType: "YEARLY",
        interval: 1,
        month: 2,
        dayOfMonth: 29,
        startDate: new Date(2028, 0, 1),
      },
      new Date(2028, 0, 1)
    );
    assert.equal(toYMD(exactNext), "2028-02-29");
  });
});

// ============================================================================
// 5. BANK EMAIL AUTO-PARSER TESTS
// ============================================================================
describe("5. Indonesian Bank Email Parser (src/services/emailParserService.ts)", () => {
  test("Parsing email BCA QRIS Kopi Kenangan (Rp 48.500,00 -> EXPENSE Makan & Minum)", () => {
    const parsed = EmailParserService.parseBankEmail({
      from: "bca@bca.co.id",
      subject: "Internet Transaction Journal - Pembayaran QRIS",
      body: `
        Jenis Transaksi : Pembayaran QRIS
        Nama Merchant : KOPI KENANGAN GI
        Nominal : Rp 48.500,00
        Status : Berhasil
      `,
      date: "2026-12-01T08:15:00.000Z",
    });

    assert.ok(parsed);
    assert.equal(parsed.bankName, "BCA");
    assert.equal(parsed.type, "EXPENSE");
    assert.equal(parsed.amount, BigInt(48500));
    assert.equal(parsed.merchantOrTarget, "KOPI KENANGAN GI");
    assert.equal(parsed.categoryHint, "Makan & Minum");
    assert.equal(parsed.confidence, "HIGH");
  });

  test("Parsing email Mandiri Livin' belanja Indomaret (Rp 82.000)", () => {
    const parsed = EmailParserService.parseBankEmail({
      from: "noreply.livin@bankmandiri.co.id",
      subject: "Bukti Transaksi Livin' by Mandiri - Pembayaran Berhasil",
      body: `
        Merchant : INDOMARET POINT SUDIRMAN
        Total Transaksi : Rp 82.000
        Status : Berhasil
      `,
    });

    assert.ok(parsed);
    assert.equal(parsed.bankName, "Mandiri");
    assert.equal(parsed.type, "EXPENSE");
    assert.equal(parsed.amount, BigInt(82000));
    assert.equal(parsed.categoryHint, "Belanja & Kebutuhan");
  });

  test("Parsing email SeaBank / BCA dana masuk gaji (IDR 12,500,000.00 -> INCOME Gaji Bulanan)", () => {
    const parsed = EmailParserService.parseBankEmail({
      from: "noreply@seabank.co.id",
      subject: "Notifikasi Dana Masuk - Payroll Gaji",
      body: `
        Dana masuk telah diterima ke rekening SeaBank Anda.
        Pengirim : PT TEKNOLOGI NUSANTARA
        Jumlah : IDR 12,500,000.00
      `,
    });

    assert.ok(parsed);
    assert.equal(parsed.bankName, "SeaBank");
    assert.equal(parsed.type, "INCOME");
    assert.equal(parsed.amount, BigInt(12500000));
    assert.equal(parsed.categoryHint, "Gaji Bulanan");
  });

  test("Parsing email HTML GoPay bayar token PLN -> Tagihan & Utilitas", () => {
    const parsed = EmailParserService.parseBankEmail({
      from: "noreply@gopay.co.id",
      subject: "Pembayaran Berhasil",
      body: `<html><body><div><p>Merchant: PLN Prabayar</p><p>Total Bayar: <b>Rp 200.000</b></p></div></body></html>`,
    });

    assert.ok(parsed);
    assert.equal(parsed.bankName, "GoPay");
    assert.equal(parsed.amount, BigInt(200000));
    assert.equal(parsed.categoryHint, "Tagihan & Utilitas");
  });

  test("Mengabaikan email promo / non-transaksi tanpa nominal (return null)", () => {
    const parsed = EmailParserService.parseBankEmail({
      from: "promo@bca.co.id",
      subject: "Promo Diskon Akhir Tahun!",
      body: "Dapatkan cashback menarik untuk transaksi akhir pekan Anda di merchant pilihan.",
    });
    assert.equal(parsed, null);
  });
});

// ============================================================================
// 6. ATOMIC LEDGER & ANALYTICS SERVICE TESTS (MOCKED IN-MEMORY PRISMA DB)
// ============================================================================
describe("6. LedgerService & AnalyticsService (In-Memory Mocked DB)", () => {
  let originalTransaction: any;
  let originalAccount: any;
  let originalCategory: any;
  let originalTrxModel: any;
  let originalAllocation: any;
  let originalInstallment: any;

  // In-memory store
  let accountsStore: Record<string, any>;
  let transactionsStore: any[];
  let categoriesStore: any[];
  let allocationsStore: any[];
  let installmentsStore: any[];
  let idSeq = 1;

  const userId = "user-test-1";

  beforeEach(() => {
    originalTransaction = db.$transaction;
    originalAccount = db.account;
    originalCategory = db.category;
    originalTrxModel = db.transaction;
    originalAllocation = db.allocation;
    originalInstallment = db.installment;

    idSeq = 1;
    accountsStore = {
      "acc-bca": {
        id: "acc-bca",
        userId,
        name: "BCA",
        type: "BANK",
        accountClass: "ASSET",
        currentBalance: BigInt(10_000_000),
        includeInNetWorth: true,
        archivedAt: null,
      },
      "acc-mtr": {
        id: "acc-mtr",
        userId,
        name: "MANDIRI TABUNGAN RENCANA",
        type: "BANK",
        accountClass: "ASSET",
        currentBalance: BigInt(2_000_000),
        includeInNetWorth: false,
        archivedAt: null,
      },
      "acc-spay": {
        id: "acc-spay",
        userId,
        name: "SHOPEEPAYLATER",
        type: "PAYLATER",
        accountClass: "LIABILITY",
        currentBalance: BigInt(-500_000),
        includeInNetWorth: true,
        archivedAt: null,
      },
    };

    categoriesStore = [
      { id: "cat-makan", userId, name: "Makan & Minum", kind: "EXPENSE", color: "#f97316" },
      { id: "cat-belanja", userId, name: "Belanja & Kebutuhan", kind: "EXPENSE", color: "#ec4899" },
      { id: "cat-admin", userId, name: "Biaya Admin & Bunga", kind: "EXPENSE", color: "#64748b" },
      { id: "cat-gaji", userId, name: "Gaji Bulanan", kind: "INCOME", color: "#10b981" },
    ];

    transactionsStore = [];
    allocationsStore = [];
    installmentsStore = [];

    const mockTx: any = {
      account: {
        findFirst: async ({ where }: any) => {
          const acc = accountsStore[where.id];
          if (!acc) return null;
          if (where.userId && acc.userId !== where.userId) return null;
          if (where.archivedAt === null && acc.archivedAt !== null) return null;
          return acc;
        },
        findFirstOrThrow: async ({ where }: any) => {
          const acc = await mockTx.account.findFirst({ where });
          if (!acc) throw new Error("Account not found");
          return acc;
        },
        update: async ({ where, data }: any) => {
          const acc = accountsStore[where.id];
          if (!acc) throw new Error("Account not found");
          if (data.currentBalance !== undefined) {
            if (typeof data.currentBalance === "bigint") {
              acc.currentBalance = data.currentBalance;
            } else if (data.currentBalance.increment !== undefined) {
              acc.currentBalance += data.currentBalance.increment;
            } else if (data.currentBalance.decrement !== undefined) {
              acc.currentBalance -= data.currentBalance.decrement;
            }
          }
          return acc;
        },
      },
      category: {
        findFirst: async ({ where }: any) => {
          return (
            categoriesStore.find((c) => {
              if (where.userId && c.userId !== where.userId) return false;
              if (where.kind && c.kind !== where.kind) return false;
              if (where.name?.contains && !c.name.includes(where.name.contains)) return false;
              return true;
            }) || null
          );
        },
      },
      transaction: {
        create: async ({ data }: any) => {
          const created = {
            id: `trx-${idSeq++}`,
            ...data,
            deletedAt: null,
            createdAt: new Date(),
          };
          transactionsStore.push(created);
          return created;
        },
        findFirst: async ({ where }: any) => {
          return (
            transactionsStore.find((t) => {
              if (where.id && t.id !== where.id) return false;
              if (where.userId && t.userId !== where.userId) return false;
              if (where.linkedTransactionId && t.linkedTransactionId !== where.linkedTransactionId)
                return false;
              if (where.deletedAt === null && t.deletedAt !== null) return false;
              return true;
            }) || null
          );
        },
        findMany: async ({ where }: any) => {
          return transactionsStore
            .filter((t) => {
              if (where.userId && t.userId !== where.userId) return false;
              if (where.deletedAt === null && t.deletedAt !== null) return false;
              if (where.type?.in && !where.type.in.includes(t.type)) return false;
              if (where.occurredAt?.gte && t.occurredAt < where.occurredAt.gte) return false;
              if (where.occurredAt?.lte && t.occurredAt > where.occurredAt.lte) return false;
              return true;
            })
            .map((t) => ({
              ...t,
              category: categoriesStore.find((c) => c.id === t.categoryId) || null,
            }));
        },
        update: async ({ where, data }: any) => {
          const trx = transactionsStore.find((t) => t.id === where.id);
          if (!trx) throw new Error("Transaction not found");
          Object.assign(trx, data);
          return trx;
        },
      },
      allocation: {
        findMany: async ({ where }: any) =>
          allocationsStore
            .filter((a) => a.userId === where.userId && a.targetMonth === where.targetMonth)
            .map((a) => ({
              ...a,
              category: categoriesStore.find((c) => c.id === a.categoryId),
            })),
      },
      installment: {
        findMany: async ({ where }: any) =>
          installmentsStore.filter(
            (i) => i.userId === where.userId && i.status === where.status
          ),
      },
    };

    (db as any).$transaction = async (fn: any) => fn(mockTx);
    (db as any).account = mockTx.account;
    (db as any).category = mockTx.category;
    (db as any).transaction = mockTx.transaction;
    (db as any).allocation = mockTx.allocation;
    (db as any).installment = mockTx.installment;
  });

  afterEach(() => {
    (db as any).$transaction = originalTransaction;
    (db as any).account = originalAccount;
    (db as any).category = originalCategory;
    (db as any).transaction = originalTrxModel;
    (db as any).allocation = originalAllocation;
    (db as any).installment = originalInstallment;
  });

  test("LedgerService menolak nominal <= 0 dan transfer ke akun yang sama", async () => {
    await assert.rejects(
      () =>
        LedgerService.createTransaction({
          userId,
          type: "EXPENSE",
          amount: BigInt(0),
          accountId: "acc-bca",
        }),
      /lebih besar dari 0/
    );

    await assert.rejects(
      () =>
        LedgerService.createTransaction({
          userId,
          type: "TRANSFER",
          amount: BigInt(100_000),
          accountId: "acc-bca",
          toAccountId: "acc-bca",
        }),
      /tidak boleh sama/
    );
  });

  test("LedgerService EXPENSE & INCOME memutasi saldo secara atomik", async () => {
    await LedgerService.createTransaction({
      userId,
      type: "EXPENSE",
      amount: BigInt(250_000),
      accountId: "acc-bca",
      categoryId: "cat-makan",
      note: "Makan siang tim",
    });
    assert.equal(accountsStore["acc-bca"].currentBalance, BigInt(9_750_000));

    await LedgerService.createTransaction({
      userId,
      type: "INCOME",
      amount: BigInt(5_000_000),
      accountId: "acc-bca",
      categoryId: "cat-gaji",
      note: "Bonus proyek",
    });
    assert.equal(accountsStore["acc-bca"].currentBalance, BigInt(14_750_000));
  });

  test("LedgerService TRANSFER + adminFee memotong sumber, menambah tujuan, dan rollback sempurna saat dihapus", async () => {
    // Transfer Rp 1.000.000 dari BCA ke Mandiri Tabungan Rencana + biaya admin Rp 2.500
    const trx = await LedgerService.createTransaction({
      userId,
      type: "TRANSFER",
      amount: BigInt(1_000_000),
      accountId: "acc-bca",
      toAccountId: "acc-mtr",
      adminFee: BigInt(2_500),
      note: "Setoran rutin Tabungan Rencana",
    });

    assert.equal(accountsStore["acc-bca"].currentBalance, BigInt(8_997_500));
    assert.equal(accountsStore["acc-mtr"].currentBalance, BigInt(3_000_000));
    assert.equal(transactionsStore.length, 2, "Transaksi transfer + biaya admin tertaut harus tercatat");

    // Hapus transaksi transfer -> kedua akun dan biaya admin harus kembali utuh
    await LedgerService.deleteTransaction(userId, trx.id);
    assert.equal(accountsStore["acc-bca"].currentBalance, BigInt(10_000_000));
    assert.equal(accountsStore["acc-mtr"].currentBalance, BigInt(2_000_000));
    assert.ok(transactionsStore.every((t) => t.deletedAt !== null));
  });

  test("LedgerService reconcileAccount mencatat selisih saldo naik (IN) dan turun (OUT)", async () => {
    await LedgerService.reconcileAccount(userId, "acc-bca", BigInt(10_500_000), "Bunga bank");
    assert.equal(accountsStore["acc-bca"].currentBalance, BigInt(10_500_000));
    assert.equal(transactionsStore[0].type, "ADJUSTMENT");
    assert.equal(transactionsStore[0].direction, "IN");
    assert.equal(transactionsStore[0].amount, BigInt(500_000));

    await LedgerService.reconcileAccount(userId, "acc-bca", BigInt(10_200_000), "Selisih kas");
    assert.equal(accountsStore["acc-bca"].currentBalance, BigInt(10_200_000));
    assert.equal(transactionsStore[1].direction, "OUT");
    assert.equal(transactionsStore[1].amount, BigInt(300_000));
  });

  test("AnalyticsService menghitung DSR, Savings Rate, 50/30/20, Donut Distribution & 6-Month Trend", async () => {
    // Seed transaksi bulan 2026-10 & 2026-11
    transactionsStore.push(
      {
        id: "t1",
        userId,
        type: "INCOME",
        amount: BigInt(10_000_000),
        accountId: "acc-bca",
        categoryId: "cat-gaji",
        occurredAt: new Date(2026, 10, 1), // Nov 2026
        deletedAt: null,
      },
      {
        id: "t2",
        userId,
        type: "EXPENSE",
        amount: BigInt(2_400_000),
        accountId: "acc-bca",
        categoryId: "cat-makan",
        occurredAt: new Date(2026, 10, 10), // Nov 2026
        deletedAt: null,
      },
      {
        id: "t3",
        userId,
        type: "EXPENSE",
        amount: BigInt(600_000),
        accountId: "acc-bca",
        categoryId: "cat-belanja",
        occurredAt: new Date(2026, 10, 15), // Nov 2026
        deletedAt: null,
      },
      {
        id: "t4",
        userId,
        type: "INCOME",
        amount: BigInt(8_000_000),
        accountId: "acc-bca",
        categoryId: "cat-gaji",
        occurredAt: new Date(2026, 9, 1), // Okt 2026
        deletedAt: null,
      }
    );

    allocationsStore.push(
      {
        id: "al1",
        userId,
        categoryId: "cat-makan",
        targetMonth: "2026-11",
        amount: BigInt(3_000_000), // terpakai 2.4jt = 80% (WARNING)
        budgetGroup: "NEEDS",
      },
      {
        id: "al2",
        userId,
        categoryId: "cat-belanja",
        targetMonth: "2026-11",
        amount: BigInt(500_000), // terpakai 600rb = 120% (OVERBUDGET)
        budgetGroup: "WANTS",
      }
    );

    installmentsStore.push({
      id: "inst1",
      userId,
      status: "ACTIVE",
      monthlyAmount: BigInt(1_500_000),
      monthlyFee: BigInt(0),
    });

    const report = await AnalyticsService.getMonthlyFinancialReport(userId, "2026-11");
    assert.equal(report.totalIncome, BigInt(10_000_000));
    assert.equal(report.totalExpense, BigInt(3_000_000));
    assert.equal(report.netCashFlow, BigInt(7_000_000));
    assert.equal(report.debtServiceRatio, 15); // 1.5jt / 10jt = 15%
    assert.equal(report.savingsRate, 70); // (10jt - 3jt) / 10jt = 70%

    const makanBreakdown = report.categoryBreakdown.find((c) => c.categoryId === "cat-makan");
    const belanjaBreakdown = report.categoryBreakdown.find((c) => c.categoryId === "cat-belanja");
    assert.equal(makanBreakdown?.status, "WARNING");
    assert.equal(belanjaBreakdown?.status, "OVERBUDGET");

    // Donut Distribution (2.4jt = 80%, 600rb = 20%)
    assert.equal(report.expenseDistribution.length, 2);
    assert.equal(report.expenseDistribution[0].categoryName, "Makan & Minum");
    assert.equal(report.expenseDistribution[0].percentage, 80);
    assert.equal(report.expenseDistribution[1].percentage, 20);

    // 6-Month Cashflow Trend ending Nov 2026 (Jun..Nov)
    const trend = await AnalyticsService.getSixMonthCashflowTrend(userId, "2026-11");
    assert.equal(trend.length, 6);
    assert.equal(trend[0].month, "2026-06");
    assert.equal(trend[4].month, "2026-10");
    assert.equal(trend[4].income, BigInt(8_000_000));
    assert.equal(trend[5].month, "2026-11");
    assert.equal(trend[5].income, BigInt(10_000_000));
    assert.equal(trend[5].expense, BigInt(3_000_000));
    assert.equal(trend[5].net, BigInt(7_000_000));
  });
});

// ============================================================================
// 7. Category & Sub-Category Hierarchy (src/lib/categories.ts)
// ============================================================================
describe("7. Category & Sub-Category Hierarchy (src/lib/categories.ts)", () => {
  const sampleCategories = [
    { id: "p-pacar", name: "Pacar / Pasangan", kind: "EXPENSE" as const, parentId: null, color: "#ec4899" },
    { id: "c-kencan", name: "Kencan & Makan", kind: "EXPENSE" as const, parentId: "p-pacar", color: "#ec4899" },
    { id: "c-kado", name: "Kado & Kejutan", kind: "EXPENSE" as const, parentId: "p-pacar", color: null },
    { id: "p-makan", name: "Makan & Minum", kind: "EXPENSE" as const, parentId: null, color: "#f97316" },
    { id: "c-harian", name: "Makan Harian", kind: "EXPENSE" as const, parentId: "p-makan", color: "#f97316" },
    { id: "p-gaji", name: "Gaji Bulanan", kind: "INCOME" as const, parentId: null, color: "#10b981" },
  ];

  test("buildCategoryTree mengelompokkan sub-kategori di bawah induknya dan memfilter kind", () => {
    const expTree = buildCategoryTree(sampleCategories, "EXPENSE");
    assert.equal(expTree.length, 2);
    assert.equal(expTree[0].name, "Makan & Minum");
    assert.equal(expTree[0].children.length, 1);
    assert.equal(expTree[1].name, "Pacar / Pasangan");
    assert.equal(expTree[1].children.length, 2);
    assert.equal(expTree[1].children[0].name, "Kado & Kejutan");
    assert.equal(expTree[1].children[1].name, "Kencan & Makan");
  });

  test("buildCategorySelectOptions memformat label Induk › Sub-Kategori dan mewarisi warna induk", () => {
    const opts = buildCategorySelectOptions(sampleCategories, "EXPENSE");
    assert.equal(opts.length, 5);
    const pacarParent = opts.find((o) => o.value === "p-pacar");
    const kadoSub = opts.find((o) => o.value === "c-kado");
    assert.equal(pacarParent?.badge, "Utama");
    assert.equal(kadoSub?.label, "Pacar / Pasangan › Kado & Kejutan");
    assert.equal(kadoSub?.dotColor, "#ec4899");
  });

  test("formatCategoryDisplayName dan RECOMMENDED_CATEGORY_TREE valid & tidak kosong", () => {
    assert.equal(
      formatCategoryDisplayName({ name: "Kopi & Jajan", parent: { name: "Makan & Minum" } }),
      "Makan & Minum › Kopi & Jajan"
    );
    assert.equal(formatCategoryDisplayName({ name: "Kesehatan", parent: null }), "Kesehatan");
    assert.ok(RECOMMENDED_CATEGORY_TREE.some((c) => c.name === "Pacar / Pasangan" && c.children.length >= 3));
  });
});

// ============================================================================
// 8. Telegram Notification Formatter & Escaping (src/services/telegramService.ts)
// ============================================================================
describe("8. Telegram Notification Formatter (src/services/telegramService.ts)", () => {
  test("escapeTelegramHtml mengamankan karakter HTML &, <, > agar tidak error di Bot API", () => {
    assert.equal(escapeTelegramHtml("Kopi & Roti <Promo>"), "Kopi &amp; Roti &lt;Promo&gt;");
  });

  test("maskTelegramToken menyembunyikan bagian tengah token bot", () => {
    assert.equal(maskTelegramToken("7421098765:AAHabcdefghijk1234"), "742109••••••1234");
    assert.equal(maskTelegramToken(null), null);
  });

  test("formatTransactionTelegramMessage memformat struk pengeluaran & pemasukan dengan rapi", () => {
    const expMsg = formatTransactionTelegramMessage({
      userId: "u1",
      type: "EXPENSE",
      amount: BigInt(48500),
      accountName: "BCA",
      categoryName: "Makan & Minum › Kopi & Jajan",
      note: "Kopi & Donat",
      sourceLabel: "Auto-Email BCA",
      newAccountBalance: BigInt(1991217),
    });
    assert.ok(expMsg.includes("Pengeluaran Tercatat"));
    assert.ok(expMsg.includes("-Rp"));
    assert.ok(expMsg.includes("48.500"));
    assert.ok(expMsg.includes("Kopi &amp; Donat"));
    assert.ok(expMsg.includes("Saldo BCA"));

    const incMsg = formatTransactionTelegramMessage({
      userId: "u1",
      type: "INCOME",
      amount: BigInt(7939750),
      accountName: "MANDIRI",
      categoryName: "Gaji Bulanan",
      sourceLabel: "Pendapatan Rutin Otomatis",
    });
    assert.ok(incMsg.includes("Pemasukan Tercatat"));
    assert.ok(incMsg.includes("+Rp"));
    assert.ok(incMsg.includes("7.939.750"));
  });
});
