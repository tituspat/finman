# Technical Specification & API Contract — FinMan

Dokumen ini melengkapi [PRD.md](file:///d:/Projects/finMan/docs/PRD.md) sebagai panduan implementasi teknis bagi tim pengembang (Software Engineer & QA).

---

## 1. Arsitektur Sistem & Data Flow

```
┌─────────────────────────────────────────────────────────────┐
│                    Client (Mobile PWA)                      │
│             Next.js 14+ App Router / React / PWA            │
└──────────────────────────────┬──────────────────────────────┘
                               │ HTTPS / JSON API
┌──────────────────────────────▼──────────────────────────────┐
│                  Application Backend Layer                  │
│       - Auth & Session Guard (JWT / Cookie Session)         │
│       - Ledger & Transaction Engine (Atomic Balance Update) │
│       - Recurrence Engine (Subscription Evaluator)          │
└──────────────┬──────────────────────────────┬───────────────┘
               │                              │
┌──────────────▼─────────────┐ ┌──────────────▼───────────────┐
│     PostgreSQL Database    │ │    Cron Trigger (Hourly)     │
│  - ACID Transactions       │ │  - Vercel Cron / pg_cron     │
│  - Row-Level / User Scoped │ │  - Internal API Auth Token   │
└────────────────────────────┘ └──────────────────────────────┘
```

---

## 2. Skema Database (Prisma Schema Reference)

```prisma
datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

generator client {
  provider = "prisma-client-js"
}

enum AccountType {
  CASH
  BANK
  EWALLET
  CREDIT_CARD
  PAYLATER
  LOAN
}

enum AccountClass {
  ASSET
  LIABILITY
}

enum CategoryKind {
  INCOME
  EXPENSE
}

enum TransactionType {
  INCOME
  EXPENSE
  TRANSFER
  ADJUSTMENT
}

enum TransactionDirection {
  IN
  OUT
}

enum TransactionSource {
  MANUAL
  SUBSCRIPTION
  SYSTEM
}

enum ScheduleType {
  MONTHLY_DATE
  MONTHLY_WEEKDAY
  WEEKLY
  YEARLY
}

enum EndType {
  NEVER
  ON_DATE
  AFTER_COUNT
}

enum SubscriptionMode {
  AUTO
  CONFIRM
}

enum SubscriptionStatus {
  ACTIVE
  PAUSED
  ENDED
}

enum RunStatus {
  PENDING_CONFIRMATION
  POSTED
  SKIPPED
  FAILED
}

enum InstallmentStatus {
  ACTIVE
  PAID_OFF
  CANCELLED
}

enum BudgetGroup {
  NEEDS
  WANTS
  SAVINGS_DEBT
}

model User {
  id            String         @id @default(uuid()) @db.Uuid
  name          String         @db.VarChar(100)
  email         String         @unique @db.VarChar(255)
  passwordHash  String?        @map("password_hash") @db.VarChar(255)
  timezone      String         @default("Asia/Jakarta") @db.VarChar(50)
  createdAt     DateTime       @default(now()) @map("created_at") @db.Timestamptz
  updatedAt     DateTime       @updatedAt @map("updated_at") @db.Timestamptz

  accounts      Account[]
  categories    Category[]
  transactions  Transaction[]
  subscriptions Subscription[]
  installments  Installment[]
  allocations   Allocation[]
  notifications Notification[]

  @@map("users")
}

model Account {
  id                 String       @id @default(uuid()) @db.Uuid
  userId             String       @map("user_id") @db.Uuid
  name               String       @db.VarChar(50)
  type               AccountType
  accountClass       AccountClass @map("account_class")
  institution        String?      @db.VarChar(50)
  creditLimit        BigInt?      @default(0) @map("credit_limit")
  statementDay       Int?         @map("statement_day")
  dueDay             Int?         @map("due_day")
  dueReminderDays    Int?         @default(3) @map("due_reminder_days")
  currentBalance     BigInt       @default(0) @map("current_balance")
  includeInNetWorth  Boolean      @default(true) @map("include_in_net_worth")
  color              String?      @db.VarChar(20)
  icon               String?      @db.VarChar(50)
  sortOrder          Int          @default(0) @map("sort_order")
  archivedAt         DateTime?    @map("archived_at") @db.Timestamptz
  createdAt          DateTime     @default(now()) @map("created_at") @db.Timestamptz
  updatedAt          DateTime     @updatedAt @map("updated_at") @db.Timestamptz

  user               User          @relation(fields: [userId], references: [id], onDelete: Cascade)
  sourceTransactions Transaction[] @relation("SourceAccount")
  targetTransactions Transaction[] @relation("TargetAccount")
  subscriptions      Subscription[]
  installments       Installment[]

  @@index([userId, archivedAt])
  @@map("accounts")
}

model Category {
  id         String       @id @default(uuid()) @db.Uuid
  userId     String       @map("user_id") @db.Uuid
  name       String       @db.VarChar(50)
  kind       CategoryKind
  icon       String?      @db.VarChar(50)
  color      String?      @db.VarChar(20)
  isSystem   Boolean      @default(false) @map("is_system")
  archivedAt DateTime?    @map("archived_at") @db.Timestamptz
  createdAt  DateTime     @default(now()) @map("created_at") @db.Timestamptz

  user          User           @relation(fields: [userId], references: [id], onDelete: Cascade)
  transactions  Transaction[]
  subscriptions Subscription[]
  installments  Installment[]
  allocations   Allocation[]

  @@index([userId, kind, archivedAt])
  @@map("categories")
}

model Transaction {
  id                  String                @id @default(uuid()) @db.Uuid
  userId              String                @map("user_id") @db.Uuid
  type                TransactionType
  direction           TransactionDirection?
  amount              BigInt                // Selalu positif (> 0)
  accountId           String                @map("account_id") @db.Uuid
  toAccountId         String?               @map("to_account_id") @db.Uuid
  categoryId          String?               @map("category_id") @db.Uuid
  occurredAt          DateTime              @map("occurred_at") @db.Timestamptz
  note                String?               @db.VarChar(255)
  source              TransactionSource     @default(MANUAL)
  subscriptionId      String?               @map("subscription_id") @db.Uuid
  linkedTransactionId String?               @map("linked_transaction_id") @db.Uuid
  deletedAt           DateTime?             @map("deleted_at") @db.Timestamptz
  createdAt           DateTime              @default(now()) @map("created_at") @db.Timestamptz
  updatedAt           DateTime              @updatedAt @map("updated_at") @db.Timestamptz

  user            User             @relation(fields: [userId], references: [id], onDelete: Cascade)
  account         Account          @relation("SourceAccount", fields: [accountId], references: [id])
  toAccount       Account?         @relation("TargetAccount", fields: [toAccountId], references: [id])
  category        Category?        @relation(fields: [categoryId], references: [id])
  subscription    Subscription?    @relation(fields: [subscriptionId], references: [id])
  subscriptionRun SubscriptionRun?

  @@index([userId, occurredAt(sort: Desc)])
  @@index([accountId])
  @@index([toAccountId])
  @@map("transactions")
}

model Installment {
  id             String            @id @default(uuid()) @db.Uuid
  userId         String            @map("user_id") @db.Uuid
  accountId      String            @map("account_id") @db.Uuid
  categoryId     String            @map("category_id") @db.Uuid
  name           String            @db.VarChar(100)
  totalPrincipal BigInt            @map("total_principal")
  tenorMonths    Int               @map("tenor_months")
  monthlyAmount  BigInt            @map("monthly_amount")
  monthlyFee     BigInt            @default(0) @map("monthly_fee")
  startMonth     String            @map("start_month") @db.VarChar(7) // Format YYYY-MM
  currentTenor   Int               @default(1) @map("current_tenor")
  status         InstallmentStatus @default(ACTIVE)
  note           String?           @db.VarChar(255)
  createdAt      DateTime          @default(now()) @map("created_at") @db.Timestamptz
  updatedAt      DateTime          @updatedAt @map("updated_at") @db.Timestamptz

  user           User              @relation(fields: [userId], references: [id], onDelete: Cascade)
  account        Account           @relation(fields: [accountId], references: [id])
  category       Category          @relation(fields: [categoryId], references: [id])

  @@index([userId, status])
  @@map("installments")
}

model Allocation {
  id          String       @id @default(uuid()) @db.Uuid
  userId      String       @map("user_id") @db.Uuid
  categoryId  String       @map("category_id") @db.Uuid
  targetMonth String       @map("target_month") @db.VarChar(7) // Format YYYY-MM
  amount      BigInt
  budgetGroup BudgetGroup? @default(NEEDS) @map("budget_group")
  createdAt   DateTime     @default(now()) @map("created_at") @db.Timestamptz
  updatedAt   DateTime     @updatedAt @map("updated_at") @db.Timestamptz

  user        User         @relation(fields: [userId], references: [id], onDelete: Cascade)
  category    Category     @relation(fields: [categoryId], references: [id])

  @@unique([userId, categoryId, targetMonth])
  @@index([userId, targetMonth])
  @@map("allocations")
}

model Subscription {
  id                 String             @id @default(uuid()) @db.Uuid
  userId             String             @map("user_id") @db.Uuid
  name               String             @db.VarChar(100)
  amount             BigInt
  accountId          String             @map("account_id") @db.Uuid
  categoryId         String             @map("category_id") @db.Uuid
  scheduleType       ScheduleType       @map("schedule_type")
  interval           Int                @default(1)
  dayOfMonth         Int?               @map("day_of_month")
  weekOfMonth        Int?               @map("week_of_month")
  weekdays           String?            @db.VarChar(50) // Comma-separated: "1,4" (1=Monday)
  month              Int?               // 1-12 untuk YEARLY
  startDate          DateTime           @map("start_date") @db.Date
  endType            EndType            @default(NEVER) @map("end_type")
  endDate            DateTime?          @map("end_date") @db.Date
  maxOccurrences     Int?               @map("max_occurrences")
  occurrencesCount   Int                @default(0) @map("occurrences_count")
  mode               SubscriptionMode   @default(AUTO)
  reminderDaysBefore Int                @default(1) @map("reminder_days_before")
  nextRunDate        DateTime           @map("next_run_date") @db.Date
  status             SubscriptionStatus @default(ACTIVE)
  createdAt          DateTime           @default(now()) @map("created_at") @db.Timestamptz
  updatedAt          DateTime           @updatedAt @map("updated_at") @db.Timestamptz

  user         User              @relation(fields: [userId], references: [id], onDelete: Cascade)
  account      Account           @relation(fields: [accountId], references: [id])
  category     Category          @relation(fields: [categoryId], references: [id])
  runs         SubscriptionRun[]
  transactions Transaction[]

  @@index([status, nextRunDate])
  @@map("subscriptions")
}

model SubscriptionRun {
  id             String    @id @default(uuid()) @db.Uuid
  subscriptionId String    @map("subscription_id") @db.Uuid
  scheduledDate  DateTime  @map("scheduled_date") @db.Date
  status         RunStatus @default(PENDING_CONFIRMATION)
  transactionId  String?   @unique @map("transaction_id") @db.Uuid
  executedAt     DateTime? @map("executed_at") @db.Timestamptz
  errorMessage   String?   @map("error_message") @db.Text
  createdAt      DateTime  @default(now()) @map("created_at") @db.Timestamptz

  subscription Subscription @relation(fields: [subscriptionId], references: [id], onDelete: Cascade)
  transaction  Transaction? @relation(fields: [transactionId], references: [id])

  @@unique([subscriptionId, scheduledDate])
  @@map("subscription_runs")
}

model Notification {
  id        String    @id @default(uuid()) @db.Uuid
  userId    String    @map("user_id") @db.Uuid
  type      String    @db.VarChar(50)
  title     String    @db.VarChar(150)
  body      String    @db.Text
  refType   String?   @map("ref_type") @db.VarChar(50)
  refId     String?   @map("ref_id") @db.Uuid
  readAt    DateTime? @map("read_at") @db.Timestamptz
  createdAt DateTime  @default(now()) @map("created_at") @db.Timestamptz

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId, readAt])
  @@map("notifications")
}
```

---

## 3. Logika Transaksi & Konsistensi Saldo (ACID Pattern)

Setiap mutasi pada tabel `transactions` **wajib** dieksekusi dalam database transaction bersama penyesuaian kolom `accounts.current_balance`.

### 3.1 Pseudocode Atomic Transaction Mutation

```typescript
// CREATE TRANSACTION
async function createTransaction(userId: string, input: CreateTransactionInput) {
  return await db.$transaction(async (tx) => {
    // 1. Validasi kepemilikan akun
    const sourceAcc = await tx.account.findFirstOrThrow({
      where: { id: input.accountId, userId, archivedAt: null }
    });

    // 2. Buat record transaksi
    const trx = await tx.transaction.create({
      data: {
        userId,
        type: input.type,
        direction: input.direction,
        amount: input.amount,
        accountId: input.accountId,
        toAccountId: input.toAccountId,
        categoryId: input.categoryId,
        occurredAt: input.occurredAt,
        note: input.note,
        source: input.source || 'MANUAL',
        subscriptionId: input.subscriptionId
      }
    });

    // 3. Mutasi Saldo Berdasarkan Tipe
    if (input.type === 'EXPENSE') {
      await tx.account.update({
        where: { id: input.accountId },
        data: { currentBalance: { decrement: input.amount } }
      });
    } else if (input.type === 'INCOME') {
      await tx.account.update({
        where: { id: input.accountId },
        data: { currentBalance: { increment: input.amount } }
      });
    } else if (input.type === 'TRANSFER') {
      if (!input.toAccountId) throw new Error('Target account required');
      await tx.account.update({
        where: { id: input.accountId },
        data: { currentBalance: { decrement: input.amount } }
      });
      await tx.account.update({
        where: { id: input.toAccountId },
        data: { currentBalance: { increment: input.amount } }
      });
    } else if (input.type === 'ADJUSTMENT') {
      const delta = input.direction === 'IN' ? input.amount : -input.amount;
      await tx.account.update({
        where: { id: input.accountId },
        data: { currentBalance: { increment: delta } }
      });
    }

    return trx;
  });
}
```

---

## 4. Spesifikasi Kontrak API (Endpoints)

Format response standar:
```json
{
  "success": true,
  "data": { ... },
  "error": null
}
```

### 4.1 Accounts

#### `GET /api/accounts`
- **Output**: Daftar semua akun aktif (dikelompokkan berdasarkan `type` atau `accountClass`) beserta subtotal masing-masing.

#### `POST /api/accounts`
- **Payload**:
  ```json
  {
    "name": "BCA Utama",
    "type": "BANK",
    "institution": "BCA",
    "initialBalance": 5000000,
    "initialDate": "2026-10-10T00:00:00Z",
    "creditLimit": null,
    "statementDay": null,
    "dueDay": null,
    "color": "#00529B"
  }
  ```
- **Handler Behavior**:
  1. Buat akun dengan `currentBalance: initialBalance`.
  2. Jika `initialBalance != 0`, otomatis buat record `Transaction` tipe `ADJUSTMENT`, source `SYSTEM` untuk ledger tracking.

#### `POST /api/accounts/:id/adjust`
- **Payload**: `{ "actualBalance": 4850000, "note": "Rekonsiliasi m-banking" }`
- **Perhitungan**: Selisih `delta = actualBalance - currentBalance`. Buat transaksi penyesuaian otomatis.

---

### 4.2 Transactions

#### `GET /api/transactions`
- **Query Params**:
  - `page` (default: 1), `limit` (default: 30)
  - `startDate`, `endDate` (ISO 8601)
  - `type` (`INCOME`, `EXPENSE`, `TRANSFER`, `ADJUSTMENT`)
  - `accountId` (UUID)
  - `categoryId` (UUID)
  - `search` (string)
- **Response**: Array item grouped by date + ringkasan (`totalIncome`, `totalExpense`, `netChange`).

#### `POST /api/transactions`
- **Payload**:
  ```json
  {
    "type": "EXPENSE",
    "amount": 75000,
    "accountId": "a3b8...",
    "categoryId": "c9d1...",
    "occurredAt": "2026-10-10T12:30:00Z",
    "note": "Makan siang"
  }
  ```

---

### 4.3 Subscriptions & Recurring Scheduler

#### `POST /api/subscriptions`
- **Payload**:
  ```json
  {
    "name": "Netflix Premium",
    "amount": 186000,
    "accountId": "a3b8...",
    "categoryId": "c9d1...",
    "scheduleType": "MONTHLY_DATE",
    "interval": 1,
    "dayOfMonth": 15,
    "startDate": "2026-10-15",
    "endType": "NEVER",
    "mode": "AUTO",
    "reminderDaysBefore": 1
  }
  ```

#### `POST /api/subscriptions/preview`
- Menghitung dan mengembalikan 3–5 tanggal occurrence terdekat dari konfigurasi jadwal tanpa menyimpan ke database.

#### `POST /api/internal/cron/process-subscriptions`
- **Header**: `Authorization: Bearer <CRON_SECRET_TOKEN>`
- **Waktu Eksekusi**: Dijalankan setiap 1 jam via worker/cron scheduler.
- **Langkah-langkah**:
  1. Cari `subscriptions` dengan `status = 'ACTIVE'` dan `nextRunDate <= CURRENT_DATE (zona waktu user)`.
  2. Gunakan `subscription_runs` dengan `(subscription_id, scheduled_date)` untuk mencegah duplicate execution (idempotensi).
  3. Jika `mode == 'AUTO'`: buat transaksi `EXPENSE`, update saldo akun, tandai run `POSTED`.
  4. Jika `mode == 'CONFIRM'`: tandai run `PENDING_CONFIRMATION`, buat in-app notification.
  5. Hitung dan update `nextRunDate` berikutnya untuk subscription tersebut.

---

### 4.4 Installments (Cicilan)

#### `GET /api/installments`
- **Output**: Daftar cicilan aktif dan riwayat lunas, total kewajiban cicilan bulan berjalan, dan total sisa pokok hutang cicilan.

#### `POST /api/installments`
- **Payload**:
  ```json
  {
    "accountId": "a3b8...",
    "categoryId": "c9d1...",
    "name": "MacBook Air M2",
    "totalPrincipal": 18000000,
    "tenorMonths": 12,
    "monthlyAmount": 1500000,
    "monthlyFee": 0,
    "startMonth": "2026-10",
    "currentTenor": 1,
    "note": "Cicilan 0% 12 bulan"
  }
  ```
- **Handler Behavior**:
  1. Validasi akun bertipe `CREDIT_CARD` atau `PAYLATER`.
  2. Simpan record cicilan.
  3. Sisa limit kredit otomatis berkurang sebesar total pokok cicilan yang belum terlunasi:
     $$\text{Sisa Limit} = \text{Credit Limit} - (\text{Outstanding Reguler} + \text{Sisa Pokok Cicilan})$$

#### `POST /api/installments/:id/payoff`
- **Tujuan**: Pelunasan dipercepat (early payoff). Mengubah status menjadi `PAID_OFF` dan membebaskan limit kredit yang terkunci.

---

### 4.5 Allocations & Financial Analytics

#### `GET /api/allocations/:month`
- **Param**: `month` (format `YYYY-MM`)
- **Output**: Target alokasi per kategori, total alokasi per pos (`NEEDS`, `WANTS`, `SAVINGS_DEBT`), realisasi aktual, dan status (Safe, Warning, Overbudget).

#### `PUT /api/allocations/:month`
- **Payload**:
  ```json
  {
    "allocations": [
      { "categoryId": "c1...", "amount": 3000000, "budgetGroup": "NEEDS" },
      { "categoryId": "c2...", "amount": 1000000, "budgetGroup": "WANTS" }
    ]
  }
  ```

#### `GET /api/analytics/summary`
- **Query Params**: `month=2026-10`
- **Output**:
  ```json
  {
    "totalIncome": 15000000,
    "totalExpense": 8500000,
    "totalAllocated": 12000000,
    "safeDailySpend": 216000,
    "burnRateDaily": 283333,
    "debtServiceRatio": 23.3,
    "savingsRate": 43.3,
    "categoryBreakdown": [
      {
        "categoryId": "c1...",
        "categoryName": "Makan & Minum",
        "allocated": 3000000,
        "spent": 2100000,
        "percentage": 70.0,
        "status": "SAFE"
      }
    ]
  }
  ```

---

## 5. Algoritma Kalkulasi Occurrence Jadwal

```typescript
import { 
  addMonths, 
  addWeeks, 
  setDate, 
  lastDayOfMonth, 
  getDay, 
  addDays, 
  startOfMonth 
} from 'date-fns';

/**
 * Menghitung tanggal occurrence berikutnya yang >= fromDate
 */
export function calculateNextOccurrence(sub: {
  scheduleType: string;
  interval: number;
  dayOfMonth?: number | null;
  weekOfMonth?: number | null;
  weekdays?: string | null;
  startDate: Date;
}, fromDate: Date): Date {
  // 1. MONTHLY_DATE: Tanggal X setiap N bulan
  if (sub.scheduleType === 'MONTHLY_DATE') {
    let candidate = new Date(fromDate);
    const targetDay = sub.dayOfMonth || 1;
    
    // Coba bulan berjalan
    const lastDayCurrent = lastDayOfMonth(candidate).getDate();
    candidate.setDate(Math.min(targetDay, lastDayCurrent));
    
    if (candidate < fromDate) {
      // Maju N bulan
      candidate = addMonths(candidate, sub.interval);
      const lastDayNext = lastDayOfMonth(candidate).getDate();
      candidate.setDate(Math.min(targetDay, lastDayNext));
    }
    return candidate;
  }

  // 2. MONTHLY_WEEKDAY: Hari X di minggu ke-Y setiap N bulan
  if (sub.scheduleType === 'MONTHLY_WEEKDAY') {
    // sub.weekdays: 0=Minggu, 1=Senin, ..., 6=Sabtu
    // sub.weekOfMonth: 1..4, atau -1 (minggu terakhir)
    const targetWeekday = parseInt(sub.weekdays || '1', 10);
    const targetWeek = sub.weekOfMonth || 1;
    
    let monthCursor = startOfMonth(fromDate);
    while (true) {
      const match = getNthWeekdayOfMonth(monthCursor, targetWeekday, targetWeek);
      if (match >= fromDate) {
        return match;
      }
      monthCursor = addMonths(monthCursor, sub.interval);
    }
  }

  // 3. WEEKLY: Setiap N minggu pada hari tertentu
  if (sub.scheduleType === 'WEEKLY') {
    const targetWeekday = parseInt(sub.weekdays || '1', 10);
    let candidate = new Date(fromDate);
    const currentDay = getDay(candidate);
    let diff = targetWeekday - currentDay;
    if (diff < 0) diff += 7;
    candidate = addDays(candidate, diff);
    return candidate;
  }

  throw new Error('Unsupported schedule type');
}

function getNthWeekdayOfMonth(monthDate: Date, weekday: number, n: number): Date {
  if (n === -1) {
    // Hari terakhir dalam bulan
    let d = lastDayOfMonth(monthDate);
    while (getDay(d) !== weekday) {
      d = addDays(d, -1);
    }
    return d;
  }

  // Minggu ke-1 s.d ke-4
  let d = startOfMonth(monthDate);
  while (getDay(d) !== weekday) {
    d = addDays(d, 1);
  }
  return addDays(d, (n - 1) * 7);
}
```
