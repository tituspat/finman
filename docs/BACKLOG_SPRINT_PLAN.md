# Backlog & Sprint Execution Plan — FinMan

Dokumen ini memetakan [PRD.md](file:///d:/Projects/finMan/docs/PRD.md) dan [TECHNICAL_SPEC.md](file:///d:/Projects/finMan/docs/TECHNICAL_SPEC.md) ke dalam tiket sprint yang siap dikerjakan oleh tim engineer (Frontend & Backend).

---

## 1. Ringkasan Sprint & Estimasi

- **Durasi Sprint**: 2 Minggu per Sprint (Total 4 Sprint = 8 Minggu).
- **Kapasitas**: 1–2 Fullstack Developers.
- **Story Points (SP)**: Skala Fibonacci (1, 2, 3, 5, 8).

```
Sprint 1: Fondasi, Auth, Akun & Kategori (26 SP)
Sprint 2: Transaksi, Mutasi Saldo & Riwayat (28 SP)
Sprint 3: Dashboard, Hutang/Kredit, Cicilan, Alokasi & Statistik (34 SP)
Sprint 4: Mesin Langganan (Scheduler), Notifikasi & QA Final (30 SP)
```

---

## 2. Sprint Backlog Details

### Sprint 1: Fondasi, Setup, Auth, & Manajemen Akun (Minggu 1–2) — [STATUS: SELESAI ✅]

| Ticket ID | Judul Tiket | Tipe | SP | Status | Deskripsi & Acceptance Criteria |
|---|---|---|---|:---:|---|
| **FIN-101** | Project Init & PWA Scaffold | Chore | 3 | **SELESAI** ✅ | Setup Next.js 14+ (App Router), TypeScript, Tailwind CSS, service worker PWA, manifest.json. |
| **FIN-102** | Database Setup & Prisma ORM Migrations | Backend | 5 | **SELESAI** ✅ | Inisialisasi PostgreSQL Supabase, schema Prisma, seed kategori bawaan & demo accounts. |
| **FIN-103** | Auth System (Email + Google OAuth) | Fullstack | 5 | **SELESAI** ✅ | Register & Login email/password (min. 8 char huruf & angka), enkripsi bcrypt, token sesi JWT 30 hari via HttpOnly cookie, auto-seed 15 kategori default, tombol 1-Click Akun Demo, menu profil header, isolasi data multi-user. |
| **FIN-104** | Onboarding Wizard | Frontend | 3 | **SELESAI** ✅ | Flow wizard 3 langkah (`/onboarding` & banner Beranda): buat wallet pertama, kartu kredit (opsional), siap pakai. |
| **FIN-105** | CRUD Akun Aset (Cash, Bank, E-Wallet) | Fullstack | 5 | **SELESAI** ✅ | Form tambah akun aset (`/accounts/new`), endpoint `POST /api/accounts`, transaksi saldo awal atomik, daftar wallet, & soft-archive. |
| **FIN-106** | CRUD Akun Kredit (Kartu Kredit, PayLater) | Fullstack | 5 | **SELESAI** ✅ | Form input limit kredit, outstanding awal, tanggal cetak & jatuh tempo, kartu ringkasan limit, dan endpoint API. |

---

### Sprint 2: Engine Transaksi & Riwayat Mutasi (Minggu 3–4) — [STATUS: SELESAI ✅]

| Ticket ID | Judul Tiket | Tipe | SP | Status | Deskripsi & Acceptance Criteria |
|---|---|---|---|:---:|---|
| **FIN-201** | Atomic Transaction Engine (Ledger Service) | Backend | 8 | **SELESAI** ✅ | Service backend atomik `EXPENSE`, `INCOME`, `TRANSFER`, dan `ADJUSTMENT`. Lock transaksi DB & saldo update. |
| **FIN-202** | Form Transaksi Cepat (FAB + Keypad Mobile) | Frontend | 5 | **SELESAI** ✅ | Modal bottom-sheet dengan 3 tab (Pengeluaran, Pemasukan, Transfer). Input nominal ribuan live, tombol FAB global. |
| **FIN-203** | Transfer & Pembayaran Tagihan Kredit | Fullstack | 5 | **SELESAI** ✅ | Form transfer antar akun. Label otomatis "Pembayaran Tagihan" jika target = akun kredit/paylater. Dukungan biaya admin. |
| **FIN-204** | Fitur Rekonsiliasi / Penyesuaian Saldo | Fullstack | 3 | **SELESAI** ✅ | Modal edit saldo di `/accounts`, kalkulasi selisih real-time, pilihan pengeluaran/pemasukan vs mutasi saldo murni. |
| **FIN-205** | Layar Riwayat Transaksi & Filter Interaktif | Frontend | 5 | **SELESAI** ✅ | Grouping transaksi per tanggal, filter tab tipe, filter akun & kategori, pencarian live di `/transactions`. |
| **FIN-206** | Edit & Soft-Delete Transaksi | Fullstack | 2 | **SELESAI** ✅ | Fitur edit & hapus transaksi dengan pengembalian saldo (rollback) atomik melalui `LedgerService`. |
| **FIN-207** | Impor Riwayat Transaksi CSV (Money Manager) | Fullstack | 3 | **SELESAI** ✅ | Parser CSV Money Manager, migrasi data awal massal, auto-create kategori & akun baru. |

---

### Sprint 3: Dashboard, Hutang/Kredit, Cicilan, Alokasi & Statistik (Minggu 5–6) — [STATUS: SELESAI ✅ (Kecuali Export)]

| Ticket ID | Judul Tiket | Tipe | SP | Status | Deskripsi & Acceptance Criteria |
|---|---|---|---|:---:|---|
| **FIN-301** | Endpoint & Service Agregasi Dashboard | Backend | 5 | **SELESAI** ✅ | Query performan untuk kalkulasi: Net Worth, Total Aset, Total Hutang, Cashflow bulan berjalan, dan beban cicilan via `/api/dashboard`. |
| **FIN-302** | Halaman Beranda (Dashboard Mobile) | Frontend | 5 | **SELESAI** ✅ | Implementasi UI kartu Net Worth (toggle privacy mode 👁), ringkasan bulan ini, slider wallet, progress alokasi 50/30/20, & ringkasan tagihan jatuh tempo terdekat. |
| **FIN-303** | Halaman Ringkasan Hutang (Debt Tracker) | Fullstack | 4 | **SELESAI** ✅ | Visualisasi utilisasi kartu kredit (% bar), hitung mundur hari jatuh tempo, tombol shortcut modal "Bayar Tagihan" transfer di `/debts`. |
| **FIN-304** | Modul Pelacakan Cicilan (Installment Tracking) | Fullstack | 5 | **SELESAI** ✅ | Modal tambah cicilan (`AddInstallmentModal`), progress tenor (1/N bln), total angsuran bulanan, lock limit kredit riil, dan fitur pelunasan dipercepat (early payoff). |
| **FIN-305** | Alokasi Dana Bulanan (Budgeting & Pos 50/30/20) | Fullstack | 5 | **SELESAI** ✅ | Modal alokasi dana (`AllocationSettingModal`), kelompok 50/30/20 (Needs, Wants, Savings/Debt), fitur auto-copy alokasi dari bulan lalu (`/api/allocations`). |
| **FIN-306** | Statistik Penggunaan Dana & Analitik Finansial | Fullstack | 6 | **SELESAI** ✅ | Halaman `/analytics`: Safe Daily Spend (budget aman harian), Debt Service Ratio (DSR), alokasi 50/30/20 vs realisasi, status anggaran per kategori (Aman, Waspada, Overbudget). |
| **FIN-307** | CRUD Kategori & Pengaturan Profil | Fullstack | 2 | **SELESAI** ✅ | Modal kelola kategori (`CategoryManageModal`), tambah kategori custom (tipe, ikon, warna), soft-archive kategori via `/api/categories`. |
| **FIN-308** | Export Riwayat Transaksi ke CSV | Backend | 2 | *DILEWATI* ⏸️ | *Dilewati sesuai instruksi klien (menjalankan Sprint 3 kecuali export).* |

---

### Sprint 4: Mesin Langganan, Scheduler & Release Readiness (Minggu 7–8) — [STATUS: SELESAI ✅]

| Ticket ID | Judul Tiket | Tipe | SP | Status | Deskripsi & Acceptance Criteria |
|---|---|---|---|:---:|---|
| **FIN-401** | Mesin Kalkulasi Jadwal (Recurrence Engine) | Backend | 5 | **SELESAI** ✅ | Library fungsi `calculateNextOccurrence` untuk pola `MONTHLY_DATE`, `MONTHLY_WEEKDAY` (hari di minggu ke-X), `WEEKLY`, `YEARLY`. 100% Unit Test Passed. |
| **FIN-402** | CRUD Subscription UI & Preview Jadwal | Fullstack | 5 | **SELESAI** ✅ | Modal `SubscriptionModal.tsx`, endpoint CRUD `/api/subscriptions`, dan live preview 3 jadwal pemotongan berikutnya. |
| **FIN-403** | Server Scheduler (Hourly Cron Job Runner) | Backend | 8 | **SELESAI** ✅ | Worker cron `/api/internal/cron/process-subscriptions` aman Bearer token, auto-post atomik via Ledger, idempotensi teruji. |
| **FIN-404** | Aksi Langganan: Pause, Resume, Skip Occurrence | Fullstack | 3 | **SELESAI** ✅ | Fitur interaktif Jeda/Lanjutkan dan Lewati siklus via `/api/subscriptions/[id]/toggle-pause` dan `/api/subscriptions/[id]/skip`. |
| **FIN-405** | In-App Notification Center | Fullstack | 3 | **SELESAI** ✅ | Drawer notifikasi di header (`NotificationDrawer.tsx`), badge counter unread, dan konfirmasi 1-ketukan untuk mode CONFIRM. |
| **FIN-406** | Testing E2E, Mobile Audit & Handoff | QA/Dev | 6 | **SELESAI** ✅ | Validasi E2E scheduler cron, unit test recurrence (6/6 pass), mobile viewport responsive, HTTP 200 all pages. |

---

## 3. Matriks Ketergantungan (Dependency Graph)

```mermaid
graph TD
    FIN101[FIN-101: Setup PWA] --> FIN103[FIN-103: Auth]
    FIN102[FIN-102: DB Prisma] --> FIN103
    FIN103 --> FIN104[FIN-104: Onboarding]
    FIN102 --> FIN105[FIN-105: Akun Aset]
    FIN102 --> FIN106[FIN-106: Akun Kredit]
    FIN105 & FIN106 --> FIN201[FIN-201: Ledger Engine]
    FIN201 --> FIN202[FIN-202: Form Transaksi]
    FIN201 --> FIN203[FIN-203: Transfer & Bayar Tagihan]
    FIN201 --> FIN204[FIN-204: Rekonsiliasi]
    FIN202 & FIN203 --> FIN205[FIN-205: Riwayat List]
    FIN201 --> FIN301[FIN-301: Agregasi Dashboard]
    FIN301 --> FIN302[FIN-302: Beranda UI]
    FIN106 & FIN201 --> FIN303[FIN-303: Debt Tracker]
    FIN401[FIN-401: Recurrence Engine] --> FIN402[FIN-402: Subscription CRUD]
    FIN401 & FIN201 --> FIN403[FIN-403: Scheduler Cron]
    FIN403 --> FIN405[FIN-405: Notifikasi]
```
