# 💰 FinMan — Mobile Web-First Personal Finance Tracker

[![Next.js](https://img.shields.io/badge/Next.js-14.2-black?style=flat&logo=next.js)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-blue?style=flat&logo=typescript)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/TailwindCSS-3.4-38bdf8?style=flat&logo=tailwind-css)](https://tailwindcss.com/)
[![Prisma ORM](https://img.shields.io/badge/Prisma-5.21-2D3748?style=flat&logo=prisma)](https://www.prisma.io/)
[![Zero Budget](https://img.shields.io/badge/Operational_Cost-Rp_0_%2F_bulan-emerald?style=flat)]()

FinMan adalah aplikasi pencatatan keuangan pribadi **mobile web-first (PWA)** yang dirancang dengan arsitektur standar industri, modular, dan siap dikembangkan secara manual oleh tim developer. Aplikasi ini mengkhususkan diri pada pelacakan multi-wallet, pemotongan langganan otomatis (*recurring subscription*), pelacakan cicilan kartu kredit/PayLater, dan perencanaan alokasi keuangan real-time.

---

## 📑 Daftar Isi

1. [Fitur Utama](#-fitur-utama)
2. [Arsitektur & Standarisasi Kode](#-arsitektur--standarisasi-kode)
3. [Struktur Direktori](#-struktur-direktori)
4. [Arsitektur No/Low-Budget (Rp 0 / Bulan)](#-arsitektur-nolow-budget-rp-0--bulan)
5. [Panduan Instalasi & Menjalankan Lokal](#-panduan-instalasi--menjalankan-lokal)
6. [Panduan Pengembangan Manual (Developer Guide)](#-panduan-pengembangan-manual-developer-guide)
7. [Pengujian Otomatis (Unit Testing)](#-pengujian-otomatis-unit-testing)
8. [Dokumentasi API](#-dokumentasi-api)
9. [Deployment ke Production](#-deployment-ke-production)

---

## 🚀 Fitur Utama

* **📱 Mobile Web-First & PWA**: Tampilan dioptimalkan khusus untuk layar *smartphone* (360–480px) dengan sentuhan native, cepat (< 2 detik), dan dapat di-*install* langsung ke layar utama ponsel (Home Screen).
* **👛 Multi-Wallet Ledger**: Mengelola Cash, Rekening Bank, dan E-Wallet dengan pencatatan mutasi saldo atomik (*ACID ledger*) yang mencegah inkonsistensi saldo.
* **💳 Debt & Installment Tracker**:
  * Melacak saldo hutang kartu kredit dan PayLater.
  * Menghitung sisa limit kredit riil setelah dikurangi **sisa pokok cicilan**.
  * Pengingat hitung mundur hari jatuh tempo (*due date*).
  * Opsi pelunasan dipercepat (*early payoff*).
* **🔁 Auto-Deduct Recurring Subscriptions**:
  * Pemotongan otomatis saldo akun berdasarkan jadwal: tanggal bulanan (`MONTHLY_DATE`), mingguan (`WEEKLY`), tahunan (`YEARLY`), serta **hari tertentu di minggu ke-$X$ dalam sebulan (`MONTHLY_WEEKDAY`, misal: Sabtu minggu ke-2)**.
  * Transaksi tetap dicatat meskipun saldo wallet tidak mencukupi (saldo menjadi minus dengan notifikasi peringatan).
  * Idempotensi 100%: aman dieksekusi berulang tanpa risiko duplikasi transaksi.
* **📊 Alokasi & Perencanaan Keuangan (50/30/20)**:
  * Pembagian pos target pengeluaran: **Kebutuhan (50%)**, **Keinginan (30%)**, dan **Tabungan/Hutang (20%)**.
  * Status visual real-time: 🟢 *Aman* ($\le 75\%$), 🟡 *Waspada* ($76\%-95\%$), 🔴 *Overbudget* ($>95\%$).
  * Rekomendasi **Safe Daily Spend** (sisa batas aman belanja harian hingga akhir bulan).
  * Indikator **Debt Service Ratio (DSR)** untuk memantau batas aman beban cicilan bulanan.

---

## 🏛 Arsitektur & Standarisasi Kode

Aplikasi dibangun dengan pola **Clean Layered Architecture** yang memisahkan logika presentasi, endpoint, bisnis, dan data:

```
┌────────────────────────────────────────────────────────┐
│             Presentation Layer (UI / PWA)              │
│    Next.js App Router, Tailwind CSS, Lucide Icons      │
└───────────────────────────┬────────────────────────────┘
                            │
┌───────────────────────────▼────────────────────────────┐
│              Route Handlers / Controller               │
│   src/app/api/* (Request Validation & HTTP Status)     │
└───────────────────────────┬────────────────────────────┘
                            │
┌───────────────────────────▼────────────────────────────┐
│                Domain & Service Layer                  │
│   - LedgerService        : Mutasi saldo atomik (ACID)  │
│   - InstallmentService   : Kalkulasi limit & cicilan   │
│   - SubscriptionService  : Evaluator jadwal & cron     │
│   - AnalyticsService     : Pos 50/30/20 & burn rate    │
└───────────────────────────┬────────────────────────────┘
                            │
┌───────────────────────────▼────────────────────────────┐
│               Data Persistence Layer                   │
│   Prisma ORM Client & PostgreSQL Relational Database   │
└────────────────────────────────────────────────────────┘
```

---

## 📂 Struktur Direktori

```
finMan/
├── .github/
│   └── workflows/
│       └── subscription-cron.yml # GitHub Actions hourly cron ($0 cost)
├── docs/
│   ├── PRD.md                    # Product Requirements Document resmi (v1.2)
│   ├── TECHNICAL_SPEC.md         # Spesifikasi Teknis & Kontrak API
│   └── BACKLOG_SPRINT_PLAN.md    # Backlog Sprint 1-4 (Jira-style)
├── prisma/
│   ├── schema.prisma             # Skema PostgreSQL lengkap (ACID, Enums)
│   └── seed.ts                   # Data demo & kategori sistem bawaan
├── public/
│   ├── manifest.json             # Manifest PWA standalone
│   └── sw.js                     # Service Worker PWA
├── src/
│   ├── app/                      # Next.js 14 App Router
│   │   ├── api/                  # API Endpoints
│   │   │   └── internal/cron/    # Endpoint eksekusi langganan terjadwal
│   │   ├── globals.css           # Styling dasar, mobile wrapper & theme
│   │   ├── layout.tsx            # Root layout mobile-first
│   │   └── page.tsx              # Beranda / Dashboard utama
│   ├── components/
│   │   ├── dashboard/            # Komponen kartu dashboard (NetWorth, Debt, dll)
│   │   └── layout/               # Header & Bottom Navigation
│   ├── lib/
│   │   ├── db.ts                 # Prisma singleton client instance
│   │   ├── recurrence.ts         # Mesin kalkulasi jadwal langganan (Pure Function)
│   │   ├── test-recurrence.ts    # Unit test suite untuk recurrence engine
│   │   └── utils.ts              # formatIDR, formatDateID, cn merger
│   ├── services/                 # Business Logic Layer (Decoupled & Testable)
│   │   ├── analyticsService.ts   # Perhitungan alokasi 50/30/20 & kesehatan keuangan
│   │   ├── installmentService.ts # Perhitungan hold limit cicilan & payoff
│   │   ├── ledgerService.ts      # Mutasi saldo atomik DB transaction
│   │   └── subscriptionService.ts# Idempotent scheduler runner
│   └── types/                    # Tipe TypeScript global
├── .env.example                  # Template env vars (Supabase, Neon, Local)
├── package.json
├── tailwind.config.ts
└── tsconfig.json
```

---

## 💸 Arsitektur No/Low-Budget (Rp 0 / Bulan)

Aplikasi dirancang untuk dapat di-deploy tanpa biaya server sepeser pun menggunakan paket gratis (*Perpetual Free-Tier*):

| Kebutuhan | Solusi | Biaya |
|---|---|---|
| **Hosting Web & API** | **Vercel Hobby Tier** (Bandwidth 100 GB/bulan) | Rp 0 / bln |
| **Database PostgreSQL** | **Supabase Free Tier** (500 MB DB) atau **Neon.tech** (0.5 GB serverless) | Rp 0 / bln |
| **Scheduler (Hourly Cron)** | **GitHub Actions Scheduled Workflow** (`.github/workflows/subscription-cron.yml`) | Rp 0 / bln |
| **Notifikasi** | Native **Web Push API (VAPID Keys)** | Rp 0 / bln |
| **Total Biaya Operasional** | — | **Rp 0 / bulan** |

---

## 🛠 Panduan Instalasi & Menjalankan Lokal

### 1. Prasyarat
- **Node.js**: Versi 18+ (Disarankan LTS v20 atau v24)
- **NPM**: Bawaan Node.js

### 2. Kloning & Instalasi Dependensi
```bash
# Masuk ke direktori proyek
cd d:\Projects\finMan

# Instalasi packages
npm install
```

### 3. Konfigurasi Environment Variable
Salin template `.env.example` menjadi `.env`:
```bash
cp .env.example .env
```
Isi konfigurasi `DATABASE_URL` dengan database Anda (Supabase / Neon / PostgreSQL lokal):
```env
DATABASE_URL="postgresql://postgres:password@localhost:5432/finman?schema=public"
CRON_SECRET="kunci_rahasia_scheduler_anda"
```

### 4. Sinkronisasi Database & Generate Prisma
```bash
# Menghasilkan Prisma client TypeScript
npm run db:generate

# Menerapkan skema ke database PostgreSQL
npm run db:push

# Mengisi data awal (Kategori bawaan & data demo)
npm run db:seed
```

### 5. Menjalankan Server Development
```bash
npm run dev
```
Buka browser di smartphone atau emulator Anda pada alamat `http://localhost:3000`.

---

## 🧑‍💻 Panduan Pengembangan Manual (Developer Guide)

### A. Menambahkan Mutasi Saldo Baru (Ledger)
Gunakan `LedgerService` agar saldo akun dan riwayat mutasi selalu terikat dalam satu transaksi DB atomik:
```typescript
import { LedgerService } from "@/services/ledgerService";

// Mencatat pengeluaran
await LedgerService.createTransaction({
  userId: "user-uuid",
  type: "EXPENSE",
  amount: BigInt(50000),
  accountId: "account-uuid",
  categoryId: "category-uuid",
  note: "Beli Kopi",
});
```

### B. Menghitung Sisa Limit Akun Kredit & Cicilan
Gunakan `InstallmentService` untuk mendapatkan sisa limit riil yang memperhitungkan sisa pokok seluruh cicilan:
```typescript
import { InstallmentService } from "@/services/installmentService";

const summary = await InstallmentService.getCreditAccountSummary(accountId);
console.log("Limit Tersedia:", summary.availableLimit);
console.log("Utilisasi:", summary.utilizationRate + "%");
console.log("Beban Cicilan Bulan Ini:", summary.currentMonthInstallmentObligation);
```

### C. Menghitung Pola Jadwal Langganan Baru
Mesin penjadwalan berada di `src/lib/recurrence.ts`. Contoh penggunaan:
```typescript
import { calculateNextOccurrence } from "@/lib/recurrence";

// Contoh: Sabtu minggu ke-2 tiap bulan
const nextDate = calculateNextOccurrence({
  scheduleType: "MONTHLY_WEEKDAY",
  weekOfMonth: 2,
  weekdays: "6", // 6 = Sabtu
  startDate: new Date(),
}, new Date());
```

---

## 🧪 Pengujian Otomatis (Unit Testing)

Telah disediakan suite unit test untuk menguji akurasi algoritma kalkulasi jadwal berulang (termasuk kasus akhir bulan, kabisat 29 Feb, dan hari di minggu ke-$X$):

```bash
npm run test:recurrence
```

Output:
```
[PASS] 1. MONTHLY_DATE day=31, interval=1
[PASS] 2. MONTHLY_DATE day=15, interval=3
[PASS] 3. MONTHLY_WEEKDAY week=2, Sabtu (weekday=6)
[PASS] 4. MONTHLY_WEEKDAY week=-1 (terakhir), Jumat (weekday=5)
[PASS] 5. WEEKLY Senin (weekday=1), interval=1
[PASS] 6. YEARLY 29 Feb
Summary: 6 passed, 0 failed.
```

---

## 📡 Dokumentasi API

Endpoint utama yang disediakan:

| Method | Endpoint | Deskripsi |
|---|---|---|
| `GET` | `/api/accounts` | Mengambil seluruh wallet dan akun kredit |
| `POST` | `/api/accounts/:id/adjust` | Rekonsiliasi saldo akun dengan saldo aktual m-banking |
| `GET` | `/api/transactions` | Riwayat mutasi transaksi (filter tanggal, akun, kategori) |
| `POST` | `/api/transactions` | Membuat transaksi baru (*atomik mutasi saldo*) |
| `GET` | `/api/installments` | Daftar cicilan aktif, tenor tersisa, dan sisa pokok |
| `POST` | `/api/installments/:id/payoff` | Pelunasan cicilan dipercepat (*release credit limit*) |
| `GET` | `/api/analytics/summary` | Laporan alokasi 50/30/20, *safe daily spend*, dan DSR |
| `POST` | `/api/internal/cron/process-subscriptions` | Worker cron idempoten untuk mengeksekusi langganan jatuh tempo |

---

## 🚀 Deployment ke Production

1. **Push ke GitHub**: Buat repositori baru di GitHub dan lakukan push.
2. **Deploy di Vercel**:
   - Impor repositori di dashboard Vercel.
   - Atur Environment Variables (`DATABASE_URL`, `CRON_SECRET`, `NEXT_PUBLIC_APP_URL`).
   - Tekan **Deploy**.
3. **Setup Hourly Cron**:
   - Di tab *Settings > Secrets* repositori GitHub, tambahkan `APP_URL` (URL Vercel Anda) dan `CRON_SECRET`.
   - Workflow `.github/workflows/subscription-cron.yml` otomatis berjalan setiap jam untuk mengeksekusi pemotongan langganan secara gratis.

