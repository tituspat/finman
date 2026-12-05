# PRD — FinMan: Aplikasi Pencatatan Keuangan Pribadi (Mobile Web-First)

| Item | Keterangan |
|---|---|
| Versi dokumen | 1.2 (Cicilan, Alokasi & Arsitektur No-Low Budget) |
| Tanggal | 10 Oktober 2026 |
| Penulis | Senior Product Manager |
| Stakeholder | Client (Product Owner / End User), Tim Developer, QA |
| Status | **Approved by Client Review (Ready for Dev Handover)** |

---

## Daftar Isi
1. [Ringkasan](#1-ringkasan)
2. [Latar Belakang & Masalah](#2-latar-belakang--masalah)
3. [Tujuan & Non-Goals](#3-tujuan--non-goals)
4. [Persona](#4-persona)
5. [Glosarium](#5-glosarium)
6. [Ruang Lingkup & Prioritas](#6-ruang-lingkup--prioritas)
7. [Kebutuhan Fungsional](#7-kebutuhan-fungsional)
8. [Aturan Bisnis & Perhitungan](#8-aturan-bisnis--perhitungan)
9. [Model Data](#9-model-data)
10. [Spesifikasi Scheduler Langganan](#10-spesifikasi-scheduler-langganan)
11. [Arsitektur Informasi & Layar](#11-arsitektur-informasi--layar)
12. [Kebutuhan Non-Fungsional](#12-kebutuhan-non-fungsional)
13. [Edge Cases](#13-edge-cases)
14. [Metrik Keberhasilan](#14-metrik-keberhasilan)
15. [Rencana Rilis & Milestone](#15-rencana-rilis--milestone)
16. [Rekomendasi Teknis (Non-Binding)](#16-rekomendasi-teknis-non-binding)
17. [Open Questions & Asumsi](#17-open-questions--asumsi)
18. [Definition of Done](#18-definition-of-done)

---

## 1. Ringkasan

FinMan adalah aplikasi web **mobile-first** (dapat di-install sebagai PWA) untuk mencatat keuangan pribadi. Pengguna dapat:

1. Mencatat **pemasukan, pengeluaran, dan transfer** menggunakan berbagai sumber dana: **Cash, Rekening Bank, E-Wallet, dan Akun Kredit** (kartu kredit, PayLater, pinjaman).
2. Melihat **saldo setiap wallet** secara real-time dan total kekayaan bersih (net worth).
3. Memantau **status hutang/kredit per akun**: outstanding, sisa limit, tanggal jatuh tempo.
4. Mengelola **langganan (subscription)** yang **otomatis memotong saldo** dari akun yang ditentukan pada jadwal tertentu (tanggal tiap bulan, hari tertentu tiap minggu, atau hari tertentu pada minggu ke-X).

---

## 2. Latar Belakang & Masalah

| # | Masalah saat ini | Dampak |
|---|---|---|
| P1 | Dana tersebar di banyak tempat (cash, beberapa bank, beberapa e-wallet) | Sulit mengetahui total uang yang benar-benar dimiliki |
| P2 | Menggunakan beberapa akun kredit (kartu kredit/PayLater) | Tidak tahu total hutang, sisa limit, dan kapan harus bayar → risiko denda/bunga |
| P3 | Banyak langganan (streaming, cloud, gym, dll.) memotong otomatis | Pengeluaran "tak terlihat", saldo tiba-tiba berkurang, lupa langganan aktif |
| P4 | Pencatatan manual (spreadsheet/notes) lambat di HP | Banyak transaksi tidak tercatat |

---

## 3. Tujuan & Non-Goals

### 3.1 Tujuan (Goals)
- **G1** — Pencatatan transaksi cepat di HP: ≤ 10 detik per transaksi.
- **G2** — Saldo setiap wallet dan total net worth selalu akurat & konsisten dengan riwayat transaksi.
- **G3** — Visibilitas penuh atas hutang per akun kredit (outstanding, limit, jatuh tempo).
- **G4** — Langganan tercatat otomatis tepat waktu tanpa input manual, 100% akurat terhadap jadwal.

### 3.2 Non-Goals (Tidak dikerjakan di versi ini)
- Integrasi otomatis dengan bank / e-wallet (open banking, scraping, baca SMS/email). **Semua pencatatan manual** kecuali langganan.
- Aplikasi native Android/iOS (cukup PWA).
- Investasi (saham, reksa dana, kripto) dan valuasi aset.
- Multi-mata uang (MVP hanya **IDR**).
- Fitur kolaborasi/berbagi akun dengan pengguna lain.
- Perhitungan bunga, denda, dan minimum payment kartu kredit secara otomatis.

---

## 4. Persona

**"Client" — Profesional urban, 25–40 tahun**
- Memiliki 1 dompet cash, 2–3 rekening bank, 2–4 e-wallet, 1–3 akun kredit (kartu kredit / PayLater).
- Memiliki 3–10 langganan aktif.
- Mayoritas mengakses lewat smartphone, sesekali dari laptop.
- Kebutuhan utama: *"Saya ingin tahu berapa uang saya sekarang, berapa hutang saya, dan ke mana uang saya pergi."*

---

## 5. Glosarium

| Istilah | Definisi |
|---|---|
| **Akun / Wallet** | Tempat penyimpanan dana atau sumber kredit. Terdiri dari tipe Aset dan Kredit. |
| **Akun Aset** | Akun yang menyimpan uang milik pengguna: `CASH`, `BANK`, `EWALLET`. |
| **Akun Kredit** | Akun yang merepresentasikan hutang: `CREDIT_CARD`, `PAYLATER`, `LOAN`. |
| **Saldo (Balance)** | Nilai bertanda (signed) suatu akun. Akun aset umumnya positif; akun kredit umumnya negatif (hutang). |
| **Outstanding** | Total hutang pada akun kredit = `-balance` (ditampilkan sebagai angka positif). |
| **Limit** | Batas maksimum kredit suatu akun kredit. |
| **Sisa Limit** | `limit - outstanding`. |
| **Tanggal Cetak Tagihan (Statement Day)** | Tanggal penutupan siklus tagihan bulanan akun kredit. |
| **Tanggal Jatuh Tempo (Due Day)** | Tanggal batas pembayaran tagihan akun kredit. |
| **Transaksi** | Catatan perpindahan uang: `INCOME`, `EXPENSE`, `TRANSFER`, `ADJUSTMENT`. |
| **Cicilan (Installment)** | Pembelian dengan pembayaran bertahap selama N bulan (tenor) pada akun kredit. Mengunci limit kredit sebesar sisa pokok dan membebankan angsuran berkala per siklus tagihan. |
| **Alokasi Keuangan (Allocation / Budget)** | Rencana alokasi dana ke dalam pos pengeluaran/kategori (misal metode pos amplop atau rasio 50/30/20) untuk perencanaan finansial. |
| **Langganan (Subscription)** | Aturan pembayaran berulang yang otomatis membuat transaksi `EXPENSE` sesuai jadwal. |
| **Subscription Run** | Satu kali eksekusi (occurrence) langganan pada tanggal tertentu. |
| **Net Worth** | Total saldo seluruh akun aset dikurangi total outstanding seluruh akun kredit. |

---

## 6. Ruang Lingkup & Prioritas

Prioritas menggunakan MoSCoW: **M** = Must (MVP), **S** = Should (MVP bila waktu cukup / v1.1), **C** = Could (v2), **W** = Won't (saat ini).

| Modul | Fitur | Prioritas |
|---|---|---|
| Autentikasi | Register/Login email + password, Login Google | M |
| Autentikasi | Lupa password (reset via email) | M |
| Akun/Wallet | CRUD akun aset (Cash, Bank, E-Wallet) dengan saldo awal | M |
| Akun/Wallet | CRUD akun kredit (Kartu Kredit, PayLater, Pinjaman) dengan limit, tanggal cetak, jatuh tempo | M |
| Akun/Wallet | Arsipkan akun (tanpa menghapus riwayat) | M |
| Akun/Wallet | Urutkan akun & ikon/warna akun | S |
| Kategori | Kategori default + CRUD kategori pemasukan/pengeluaran | M |
| Kategori | Sub-kategori | C |
| Transaksi | Catat Pemasukan, Pengeluaran, Transfer (termasuk bayar tagihan kredit) | M |
| Transaksi | Edit & hapus transaksi (saldo terhitung ulang) | M |
| Transaksi | Penyesuaian saldo (rekonsiliasi) | M |
| Transaksi | Biaya admin pada transfer | S |
| Transaksi | Riwayat transaksi dengan filter & pencarian | M |
| Transaksi | Lampiran foto struk | C |
| Kredit & Cicilan | Ringkasan hutang per akun: outstanding, sisa limit, utilisasi, jatuh tempo berikutnya | M |
| Kredit & Cicilan | Pengeluaran siklus tagihan berjalan | S |
| Kredit & Cicilan | **Pelacakan Cicilan (Installment Tracking)**: tenor, sisa bulan, angsuran per bulan, sisa pokok | M |
| Kredit & Cicilan | Pelunasan cicilan dipercepat (early payoff) | S |
| Kredit & Cicilan | Hutang-piutang ke perorangan | C |
| Langganan | CRUD langganan dengan jadwal bulanan (tanggal), mingguan (hari), bulanan (hari pada minggu ke-X), tahunan | M |
| Langganan | Auto-post transaksi via scheduler server (saldo minus jika tak cukup) | M |
| Langganan | Pause / Resume / Lewati satu periode | M |
| Langganan | Mode "Konfirmasi dulu" (reminder, bukan auto-post) | S |
| Langganan | Total biaya langganan per bulan | M |
| Alokasi & Budget | **Alokasi Dana Bulanan**: target batas pengeluaran per kategori / pos keuangan | M |
| Statistik & Rencana | **Statistik Penggunaan Dana**: visualisasi realisasi vs alokasi (safe, warning, overbudget) | M |
| Statistik & Rencana | Analisis arus kas bulanan & rata-rata burn rate harian | M |
| Statistik & Rencana | Indikator rasio cicilan terhadap pendapatan (Debt Service Ratio) | S |
| Dashboard | Net worth, total aset, total hutang, daftar wallet, upcoming langganan, progress alokasi bulanan | M |
| Laporan | Pengeluaran per kategori per bulan (chart interaktif) | M |
| Laporan | Tren bulanan pemasukan vs pengeluaran | S |
| Notifikasi | Notifikasi in-app (langganan terpotong, saldo minus, jatuh tempo kredit, budget alert) | M |
| Notifikasi | Web Push notification (PWA) | S |
| Data | Export CSV | S |
| Data | Import CSV | C |
| PWA | Installable (manifest + service worker) | M |
| PWA | Mode offline penuh (input saat offline lalu sinkron) | C |
| Lainnya | Multi-currency, integrasi bank otomatis | W |

---

## 7. Kebutuhan Fungsional

> Format: setiap requirement memiliki ID (`FR-xxx`), user story, dan acceptance criteria (AC). AC wajib dijadikan dasar test case QA.

### 7.1 Autentikasi & Profil

**FR-101 Register & Login** — *Sebagai pengguna, saya ingin membuat akun dan login agar data keuangan saya aman dan bisa diakses dari perangkat mana pun.*
- AC1: Pengguna dapat mendaftar dengan nama, email, password (min. 8 karakter, kombinasi huruf & angka).
- AC2: Pengguna dapat login dengan email/password atau Google OAuth.
- AC3: Sesi login bertahan minimal 30 hari di perangkat yang sama (remember me) kecuali logout.
- AC4: Pengguna hanya dapat melihat & mengubah data miliknya sendiri (otorisasi per `user_id` di semua endpoint).

**FR-102 Lupa Password** — AC: Link reset dikirim ke email, berlaku 1 jam, sekali pakai.

**FR-103 Pengaturan Profil**
- AC1: Ubah nama, password.
- AC2: Pengaturan zona waktu (default `Asia/Jakarta`) — dipakai untuk penjadwalan langganan.
- AC3: Hapus akun beserta seluruh data (dengan konfirmasi ketik ulang "HAPUS").

**FR-104 Onboarding** — *Sebagai pengguna baru, saya ingin langsung diarahkan membuat wallet pertama saya.*
- AC1: Setelah register pertama kali, tampil wizard 3 langkah: (1) tambah akun aset, (2) tambah akun kredit (boleh skip), (3) tambah langganan (boleh skip).
- AC2: Kategori default otomatis dibuat (lihat [7.3](#73-kategori)).

---

### 7.2 Manajemen Akun / Wallet

**FR-201 Tambah Akun Aset** — *Sebagai pengguna, saya ingin menambahkan cash, rekening bank, dan e-wallet beserta saldo saat ini.*

| Field | Tipe | Wajib | Validasi / Catatan |
|---|---|---|---|
| Nama akun | text | Ya | Maks. 50 karakter, unik per pengguna (case-insensitive, akun aktif) |
| Tipe | enum | Ya | `CASH`, `BANK`, `EWALLET` |
| Institusi | text | Tidak | Mis. "BCA", "GoPay". Opsional: pilih dari daftar preset dengan logo |
| Saldo awal | number | Ya | Boleh 0. Boleh negatif hanya untuk `BANK` (overdraft) — dengan konfirmasi |
| Tanggal saldo awal | date | Ya | Default hari ini |
| Warna / ikon | enum | Tidak | Default berdasarkan tipe |
| Disertakan di Net Worth | boolean | Ya | Default `true` |

- AC1: Setelah disimpan, akun muncul di daftar wallet & dashboard dengan saldo = saldo awal.
- AC2: Saldo awal disimpan sebagai transaksi sistem bertipe `ADJUSTMENT` (label "Saldo Awal") agar seluruh saldo dapat ditelusuri dari riwayat transaksi.

**FR-202 Tambah Akun Kredit** — *Sebagai pengguna, saya ingin menambahkan kartu kredit / PayLater / pinjaman beserta limit dan tagihan saat ini.*

| Field | Tipe | Wajib | Validasi / Catatan |
|---|---|---|---|
| Nama akun | text | Ya | Sama seperti akun aset |
| Tipe | enum | Ya | `CREDIT_CARD`, `PAYLATER`, `LOAN` |
| Institusi | text | Tidak | Mis. "BCA Visa", "Kredivo", "SPayLater" |
| Limit kredit | number | Ya untuk `CREDIT_CARD` & `PAYLATER` | > 0. Untuk `LOAN` = jumlah pokok pinjaman (opsional) |
| Outstanding saat ini | number | Ya | ≥ 0. Disimpan sebagai saldo awal negatif |
| Tanggal cetak tagihan | int (1–31) | Tidak | Jika > jumlah hari di bulan tsb → hari terakhir bulan |
| Tanggal jatuh tempo | int (1–31) | Ya untuk `CREDIT_CARD` & `PAYLATER` | Idem |
| Pengingat jatuh tempo | int (hari) | Tidak | Default 3 hari sebelum |

- AC1: Akun kredit tampil dengan **outstanding**, **sisa limit**, dan **utilisasi (%)**.
- AC2: Outstanding awal disimpan sebagai transaksi `ADJUSTMENT` bernilai negatif.

**FR-203 Daftar Akun**
- AC1: Akun dikelompokkan: **Cash**, **Bank**, **E-Wallet**, **Kredit**. Setiap grup menampilkan subtotal.
- AC2: Setiap item menampilkan nama, institusi/ikon, saldo (aset) atau outstanding + sisa limit (kredit).
- AC3: Saldo negatif pada akun aset ditampilkan berwarna merah.

**FR-204 Detail Akun**
- AC1: Menampilkan saldo saat ini, ringkasan pemasukan & pengeluaran bulan ini, dan riwayat transaksi akun tersebut (termasuk transfer masuk/keluar).
- AC2: Untuk akun kredit: tampilkan juga limit, sisa limit, utilisasi, tanggal jatuh tempo berikutnya, dan tombol **"Bayar Tagihan"** (shortcut ke form transfer dengan akun tujuan = akun kredit ini).
- AC3: Menampilkan daftar langganan yang menggunakan akun ini.

**FR-205 Edit Akun** — Semua field dapat diubah kecuali tipe grup (Aset ↔ Kredit tidak boleh diubah; tipe dalam grup yang sama boleh, mis. `BANK` → `EWALLET`). Mengubah saldo awal akan menghitung ulang saldo.

**FR-206 Arsip & Hapus Akun**
- AC1: **Arsip**: akun disembunyikan dari daftar & form input, riwayat transaksi tetap ada, saldo tidak dihitung di net worth jika saldo = 0. Jika saldo ≠ 0, tampilkan peringatan.
- AC2: **Hapus**: hanya diizinkan jika akun tidak memiliki transaksi selain saldo awal. Jika ada, sarankan arsip.
- AC3: Akun yang dipakai langganan aktif tidak bisa diarsip/dihapus sebelum langganan dipindah ke akun lain atau dihentikan.

---

### 7.3 Kategori

**FR-301 Kategori Default** (dibuat otomatis saat register):
- **Pengeluaran**: Makan & Minum, Transportasi, Belanja, Tagihan & Utilitas, Langganan, Hiburan, Kesehatan, Pendidikan, Rumah Tangga, Keluarga, Donasi, Biaya Admin & Bunga, Lainnya.
- **Pemasukan**: Gaji, Bonus, Usaha, Investasi, Hadiah, Refund, Lainnya.

**FR-302 CRUD Kategori**
- AC1: Pengguna dapat menambah, mengubah nama/ikon/warna, dan mengarsipkan kategori.
- AC2: Kategori yang sudah dipakai transaksi tidak dapat dihapus permanen, hanya diarsip.
- AC3: Kategori "Lainnya" tidak dapat dihapus/diarsip.

---

### 7.4 Transaksi

**FR-401 Catat Pengeluaran** — *Sebagai pengguna, saya ingin mencatat pengeluaran dari cash, rekening, e-wallet, atau akun kredit.*

| Field | Wajib | Catatan |
|---|---|---|
| Nominal | Ya | > 0, keypad numerik, format ribuan otomatis (Rp 1.250.000) |
| Akun sumber | Ya | Semua akun aktif (aset & kredit). Default: akun terakhir dipakai |
| Kategori | Ya | Kategori pengeluaran |
| Tanggal & jam | Ya | Default sekarang. Boleh tanggal lampau; tanggal masa depan diizinkan maks. hari ini +0 (lihat [13](#13-edge-cases)) |
| Catatan | Tidak | Maks. 200 karakter |

- AC1: Pengeluaran dari akun aset **mengurangi saldo**.
- AC2: Pengeluaran dari akun kredit **menambah outstanding** dan mengurangi sisa limit.
- AC3: Jika saldo akun aset tidak cukup → tampilkan peringatan non-blocking *"Saldo akan menjadi minus"*; pengguna tetap dapat menyimpan.
- AC4: Jika melebihi sisa limit akun kredit → peringatan non-blocking *"Melebihi limit"*.

**FR-402 Catat Pemasukan**
- Field sama dengan pengeluaran, kategori = kategori pemasukan.
- AC1: Pemasukan ke akun aset **menambah saldo**.
- AC2: Pemasukan ke akun kredit (mis. refund/cashback ke kartu kredit) **mengurangi outstanding**.

**FR-403 Transfer** — *Sebagai pengguna, saya ingin memindahkan uang antar akun, termasuk top-up e-wallet, tarik tunai, dan bayar tagihan kartu kredit.*

| Field | Wajib | Catatan |
|---|---|---|
| Nominal | Ya | > 0 |
| Dari akun | Ya | Akun aktif apa pun |
| Ke akun | Ya | Akun aktif apa pun, ≠ akun asal |
| Biaya admin | Tidak (S) | Jika diisi, otomatis membuat transaksi `EXPENSE` terpisah di akun asal dengan kategori "Biaya Admin & Bunga", saling terhubung (`linked_transaction_id`) |
| Tanggal & jam, Catatan | — | Sama seperti di atas |

- AC1: Saldo akun asal berkurang sebesar nominal, saldo akun tujuan bertambah sebesar nominal.
- AC2: Transfer **tidak** dihitung sebagai pemasukan/pengeluaran dalam ringkasan & laporan.
- AC3: Contoh kasus yang harus didukung:
  - Bank → E-Wallet (top up)
  - Bank → Cash (tarik tunai)
  - Bank → Kartu Kredit (**bayar tagihan** → outstanding berkurang)
  - Kartu Kredit → Cash (tarik tunai kartu kredit → outstanding bertambah)
- AC4: Transfer ke akun kredit diberi label UI **"Pembayaran Tagihan"**.

**FR-404 Penyesuaian Saldo (Rekonsiliasi)** — *Sebagai pengguna, saya ingin menyamakan saldo di aplikasi dengan saldo riil (mis. di m-banking).*
- AC1: Pengguna memasukkan **saldo aktual**; sistem menghitung selisih dan membuat transaksi `ADJUSTMENT` sebesar selisih.
- AC2: Transaksi penyesuaian ditampilkan di riwayat dengan label "Penyesuaian Saldo" dan **tidak** dihitung sebagai pemasukan/pengeluaran di laporan.
- AC3: Untuk akun kredit, input berupa *outstanding aktual*.

**FR-405 Edit & Hapus Transaksi**
- AC1: Semua field transaksi dapat diedit, termasuk tipe dan akun. Saldo seluruh akun terdampak terhitung ulang secara konsisten (atomik).
- AC2: Hapus transaksi meminta konfirmasi; menghapus transfer dengan biaya admin juga menghapus transaksi biaya admin terkait.
- AC3: Transaksi hasil langganan dapat diedit/dihapus; aksi ini **tidak** mengubah aturan langganan dan **tidak** memicu pembuatan ulang transaksi untuk periode tersebut.
- AC4 (S): Snackbar "Undo" selama 5 detik setelah hapus.

**FR-406 Riwayat Transaksi**
- AC1: Daftar dikelompokkan per tanggal (terbaru di atas) dengan subtotal harian (pemasukan/pengeluaran).
- AC2: Filter: rentang tanggal (preset: hari ini, minggu ini, bulan ini, bulan lalu, custom), tipe, akun (multi), kategori (multi), sumber (manual/langganan).
- AC3: Pencarian berdasarkan catatan & nama kategori.
- AC4: Infinite scroll / pagination (20–50 item per halaman).
- AC5: Ringkasan di atas daftar: total pemasukan, total pengeluaran, selisih untuk filter aktif.
- AC6: Transaksi hasil langganan memiliki badge/ikon "🔁 Langganan".

**FR-407 Input Cepat** — Form transaksi dibuka dari tombol **FAB (+)** yang selalu tersedia di navigasi bawah, berupa bottom sheet/full screen dengan tab **Pengeluaran | Pemasukan | Transfer**. Fokus awal pada field nominal dengan keypad numerik.

---

### 7.5 Akun Kredit & Status Hutang

**FR-501 Halaman Ringkasan Hutang** — *Sebagai pengguna, saya ingin melihat status hutang saya di setiap akun kredit dalam satu layar.*
- AC1: Header: **Total Outstanding** seluruh akun kredit, **Total Limit**, **Total Sisa Limit**, **Utilisasi keseluruhan (%)**.
- AC2: Per akun kredit (kartu) menampilkan:
  - Nama & institusi
  - Outstanding
  - Limit & sisa limit + progress bar utilisasi (hijau < 30%, kuning 30–70%, merah > 70%)
  - Tanggal jatuh tempo berikutnya + hitung mundur ("Jatuh tempo 5 hari lagi")
  - (S) Pengeluaran siklus berjalan = total pengeluaran sejak tanggal cetak tagihan terakhir
- AC3: Urutan default: jatuh tempo terdekat.
- AC4: Tombol "Bayar" pada tiap kartu membuka form Transfer dengan akun tujuan terisi.

**FR-502 Perhitungan Jatuh Tempo Berikutnya**
- Jika hari ini ≤ `due_day` bulan ini → jatuh tempo = `due_day` bulan ini; selain itu bulan depan.
- Jika `due_day` > jumlah hari bulan tersebut → hari terakhir bulan tersebut.
- Jika outstanding = 0 → tampilkan "Tidak ada tagihan" (tanpa hitung mundur).

**FR-503 Pengingat Jatuh Tempo** — Notifikasi in-app (dan push bila aktif) H-`reminder_days` dan pada hari H jika outstanding > 0.

**FR-504 Manajemen Cicilan (Installments)** — *Sebagai pengguna, saya ingin mencatat pembelian dengan cicilan (tenor) di kartu kredit/PayLater agar saya tahu sisa tenor, total beban cicilan bulanan, dan sisa limit riil saya.*

| Field | Tipe | Wajib | Validasi / Catatan |
|---|---|---|---|
| Nama Barang / Transaksi | text | Ya | Maks. 100 karakter, mis. "Laptop Kerja", "iPhone 15" |
| Akun Kredit | UUID | Ya | Akun bertipe `CREDIT_CARD` atau `PAYLATER` |
| Total Pokok Transaksi | number | Ya | > 0 |
| Tenor (Bulan) | int | Ya | 3, 6, 12, 18, 24, atau custom (2–60) |
| Angsuran Pokok / Bulan | number | Ya | Auto: `Total Pokok / Tenor` (bisa disesuaikan manual) |
| Bunga / Biaya per Bulan | number | Tidak | Default 0. Total tagihan per bulan = Angsuran Pokok + Bunga |
| Bulan Mulai | month/year | Ya | Format `YYYY-MM`. Default bulan berjalan |
| Cicilan Berjalan Saat Ini | int | Ya | Default 1 (bisa diisi misal bulan ke-4 jika mencatat cicilan lama) |
| Kategori | UUID | Ya | Kategori pengeluaran (mis. Gadget, Elektronik) |
| Catatan | text | Tidak | Maks. 200 karakter |

- AC1: **Pengaruh ke Limit Kredit**: Sisa pokok cicilan (`(tenor - cicilan_berjalan + 1) * angsuran_pokok`) otomatis mengunci limit akun kredit terkait:
  $$\text{Sisa Limit Riil} = \text{Credit Limit} - (\text{Outstanding Reguler} + \text{Sisa Pokok Cicilan})$$
- AC2: **Pengakuan Tagihan Bulanan**: Setiap siklus bulanan akun kredit, nilai angsuran bulan berjalan dihitung ke dalam kewajiban pembayaran bulan tersebut.
- AC3: **Visualisasi di Halaman Hutang**:
  - Tab "Daftar Cicilan Aktif": kartu per item cicilan menampilkan nama barang, institusi akun, progress bar tenor (contoh: "Bulan ke-5 dari 12"), sisa bulan ("7 bulan tersisa"), nominal tagihan bulanan, dan sisa total pokok.
  - Card ringkasan di atas: **Total Kewajiban Cicilan Bulan Ini** (misal: Rp 3.250.000 / bln) dan **Total Sisa Pokok Seluruh Cicilan** (misal: Rp 18.500.000).
- AC4: **Opsi Pelunasan Dipercepat (Early Payoff)**: Pengguna dapat menandai cicilan "Lunas Lebih Cepat", sistem menghitung sisa pokok yang dilunasi dan membebaskan limit kredit.

---

### 7.6 Langganan (Subscription)

**FR-601 Tambah Langganan** — *Sebagai pengguna, saya ingin mendaftarkan langganan yang otomatis memotong saldo dari akun tertentu pada jadwal tertentu.*

| Field | Wajib | Catatan |
|---|---|---|
| Nama langganan | Ya | Mis. "Netflix", "iCloud 200GB" |
| Nominal | Ya | > 0 |
| Akun sumber | Ya | Akun aset atau akun kredit aktif |
| Kategori | Ya | Default "Langganan" |
| Pola jadwal | Ya | Lihat tabel pola jadwal di bawah |
| Tanggal mulai | Ya | Default hari ini. Occurrence pertama = tanggal pertama yang cocok dengan pola dan ≥ tanggal mulai |
| Berakhir | Ya | `Tidak pernah` / `Pada tanggal` / `Setelah N kali` |
| Mode eksekusi | Ya | `AUTO` (default — langsung tercatat) / `CONFIRM` (S — buat pengingat, pengguna konfirmasi) |
| Pengingat sebelum potong | Tidak | 0–7 hari, default 1 hari |
| Catatan | Tidak | |

**Pola Jadwal yang didukung:**

| Kode | Deskripsi | Parameter | Contoh |
|---|---|---|---|
| `MONTHLY_DATE` | Setiap N bulan pada tanggal tertentu | `interval` (1–12), `day_of_month` (1–31) | Netflix setiap tanggal 15 tiap bulan |
| `MONTHLY_WEEKDAY` | Setiap N bulan pada hari tertentu di minggu ke-X | `interval`, `week_of_month` (1, 2, 3, 4, atau `-1` = terakhir), `weekday` (Senin–Minggu) | Arisan setiap **Sabtu minggu ke-2** tiap bulan |
| `WEEKLY` | Setiap N minggu pada hari tertentu | `interval` (1–4), `weekdays` (satu atau lebih hari) | Laundry setiap **Senin** tiap minggu |
| `YEARLY` | Setiap tahun pada tanggal tertentu | `month`, `day_of_month` | Domain website setiap 3 Maret |

- AC1: Form menampilkan **preview 3 tanggal potong berikutnya** secara real-time saat pola diubah.
- AC2: Jika `day_of_month` > jumlah hari di bulan tersebut (mis. 31 di Februari) → dieksekusi pada **hari terakhir bulan tersebut**. Ditampilkan info kecil di form.
- AC3: Setelah disimpan, `next_run_date` terhitung dan tampil di daftar.
- AC4: Jika tanggal mulai di masa lalu, sistem bertanya: *"Catat juga N transaksi yang seharusnya sudah terjadi sejak [tanggal mulai]?"* (Ya/Tidak). Default: Tidak.

**FR-602 Eksekusi Otomatis (Auto-Post)**
- AC1: Pada tanggal occurrence, sistem (server-side, tidak bergantung pada aplikasi dibuka) membuat transaksi `EXPENSE` dengan: nominal, akun, kategori langganan; catatan = nama langganan; `subscription_id` terisi; tanggal = tanggal occurrence (jam 00:00 waktu lokal pengguna, atau jam eksekusi job).
- AC2: Saldo akun sumber berkurang (aset) / outstanding bertambah (kredit) sesuai aturan [8](#8-aturan-bisnis--perhitungan).
- AC3: Eksekusi tetap dilakukan meskipun saldo tidak cukup; pengguna mendapat notifikasi peringatan *"Saldo [akun] minus setelah pemotongan [langganan]"*.
- AC4: Tidak boleh ada transaksi ganda untuk satu langganan pada satu tanggal occurrence (idempoten).
- AC5: Notifikasi in-app: *"Netflix Rp 186.000 telah dicatat dari BCA"*.
- AC6 (Mode `CONFIRM`): sistem membuat notifikasi + item "Menunggu Konfirmasi" di dashboard; transaksi baru dibuat saat pengguna menekan **Konfirmasi** (bisa mengubah nominal) atau dilewati saat menekan **Lewati**.

**FR-603 Daftar Langganan**
- AC1: Header: **Total biaya langganan per bulan** (dinormalisasi: mingguan × 52/12, tahunan ÷ 12, interval N bulan ÷ N) dan jumlah langganan aktif.
- AC2: Tab/Filter: Aktif, Dijeda, Selesai.
- AC3: Setiap item: nama, nominal, akun sumber, deskripsi jadwal yang mudah dibaca ("Setiap tanggal 15", "Setiap Sabtu minggu ke-2", "Setiap Senin"), tanggal potong berikutnya.
- AC4: Urutan default: tanggal potong terdekat.

**FR-604 Detail Langganan**
- AC1: Info lengkap + riwayat seluruh transaksi yang pernah dibuat langganan ini + total yang sudah dibayarkan.
- AC2: Aksi: Edit, Jeda/Lanjutkan, Lewati periode berikutnya, Hentikan, Hapus.

**FR-605 Edit Langganan**
- AC1: Perubahan (nominal, akun, jadwal, kategori) **hanya berlaku untuk occurrence berikutnya**; transaksi lampau tidak berubah.
- AC2: `next_run_date` dihitung ulang dari hari ini (tidak membuat catch-up).

**FR-606 Jeda / Lanjutkan / Lewati / Hentikan / Hapus**
- **Jeda**: tidak ada transaksi dibuat selama dijeda. Saat dilanjutkan, `next_run_date` = occurrence berikutnya ≥ hari ini (periode selama dijeda **tidak** di-catch-up).
- **Lewati periode berikutnya**: occurrence berikutnya ditandai `SKIPPED`, `next_run_date` maju ke occurrence setelahnya.
- **Hentikan**: status `ENDED`, tidak ada eksekusi lagi, riwayat tetap.
- **Hapus**: menghapus aturan langganan. Konfirmasi pilihan: *"Pertahankan transaksi yang sudah tercatat"* (default) atau *"Hapus juga semua transaksinya"*.

**FR-607 Pengingat Sebelum Potong** — Notifikasi H-`reminder_days_before`: *"Besok Spotify Rp 54.990 akan dipotong dari GoPay (saldo saat ini Rp 30.000)"* — sertakan peringatan bila saldo kurang.

---

### 7.7 Dashboard (Beranda)

**FR-701** — *Sebagai pengguna, saat membuka aplikasi saya ingin langsung melihat kondisi keuangan saya.*

Komponen (urutan dari atas ke bawah):
1. **Kartu Net Worth**: Net worth besar, di bawahnya *Total Aset* dan *Total Hutang*. Tombol 👁 untuk menyembunyikan nominal (privacy mode, disimpan di preferensi).
2. **Ringkasan Bulan Ini & Status Alokasi**: Pemasukan, Pengeluaran, Selisih, serta progress bar ringkas alokasi dana ("Terpakai Rp 4.200.000 dari Alokasi Rp 6.000.000 — 70%").
3. **Menunggu Konfirmasi** (jika ada langganan mode `CONFIRM`).
4. **Wallet Saya**: carousel horizontal / daftar ringkas akun aset beserta saldo, tombol "Lihat semua".
5. **Hutang, Kredit & Beban Cicilan**: daftar ringkas akun kredit (outstanding, sisa limit, jatuh tempo, serta tagihan cicilan bulan ini). Highlight merah bila jatuh tempo ≤ 3 hari.
6. **Langganan Mendatang (7 hari ke depan)**: nama, nominal, akun, tanggal.
7. **Transaksi Terakhir**: 5 transaksi terbaru, tombol "Lihat semua".

- AC1: Seluruh angka konsisten dengan halaman detail (sumber data dan rumus yang sama).
- AC2: Dashboard termuat < 2 detik di jaringan 4G.

---

### 7.8 Alokasi Keuangan & Statistik Penggunaan Dana (Must - MVP)

Modul ini menjawab kebutuhan perencanaan finansial pengguna dengan membagi dana ke dalam pos alokasi serta menyediakan analitik visual kesehatan keuangan.

**FR-801 Alokasi Dana Bulanan (Budget & Envelope Allocation)** — *Sebagai pengguna, saya ingin menentukan rencana alokasi dana per kategori/pos agar pengeluaran saya terkontrol dan sesuai rencana keuangan.*
- AC1: Pengguna dapat menetapkan nominal alokasi target per kategori pengeluaran untuk setiap bulan kalender (misal: Makan & Minum Rp 3.000.000, Transportasi Rp 800.000, Langganan Rp 500.000).
- AC2: Pengguna dapat mengelompokkan kategori ke dalam 3 pos perencanaan (Metode 50/30/20):
  - **Kebutuhan (Needs / 50%)**: Makan, Tempat Tinggal, Tagihan, Transportasi.
  - **Keinginan (Wants / 30%)**: Hiburan, Belanja, Hobi.
  - **Tabungan & Cicilan (Savings & Debt / 20%)**: Angsuran kredit, tabungan masa depan.
- AC3: Alokasi bulanan otomatis disalin dari bulan sebelumnya jika belum disetel di bulan baru (pengguna tetap dapat mengubah kapan saja).
- AC4: Ringkasan perencanaan menampilkan: **Total Alokasi Rencana**, **Ekspektasi Pemasukan**, dan **Sisa Dana Bersih yang Belum Dialokasikan**.

**FR-802 Statistik & Analitik Penggunaan Dana Real-Time** — *Sebagai pengguna, saya ingin melihat statistik penggunaan dana secara visual agar saya tahu apakah saya boros atau masih aman.*
- AC1: **Visualisasi Realisasi vs Alokasi**:
  - Donut chart interaktif breakdown pengeluaran aktual per kategori.
  - Progress bar per kategori dengan indikator warna status otomatis:
    - **Hijau (Aman)**: Realisasi $\le 75\%$ dari alokasi target.
    - **Kuning (Waspada)**: Realisasi $76\% - 95\%$ dari alokasi target.
    - **Merah (Overbudget)**: Realisasi $> 95\%$ atau telah melebihi alokasi.
- AC2: **Rekomendasi Burn Rate & Safe Daily Spend**:
  - Menampilkan rata-rata pengeluaran aktual harian.
  - Menghitung sisa batas aman belanja per hari:
    $$\text{Safe Daily Spend} = \frac{\text{Sisa Alokasi Anggaran}}{\text{Jumlah Hari Tersisa di Bulan Ini}}$$
- AC3: **Analisis Arus Kas (Cash Flow Trends)**: Grafik batang perbandingan pemasukan vs pengeluaran bulanan (MoM).

**FR-803 Indikator Kesehatan & Perencanaan Keuangan (Financial Health Snapshot)**
- AC1: **Debt Service Ratio (Beban Hutang & Cicilan)**:
  $$\text{DSR} = \frac{\text{Total Kewajiban Cicilan Bulanan} + \text{Tagihan Kredit}}{\text{Total Pemasukan}} \times 100\%$$
  - Indikator: Hijau bila $\le 30\%$ (sehat), Kuning bila $31\% - 40\%$, Merah bila $> 40\%$ (beban hutang berisiko).
- AC2: **Savings Rate**: Persentase sisa dana bersih (pemasukan - pengeluaran) terhadap total pemasukan.

**FR-804 Export CSV** — Export transaksi & data alokasi berdasarkan rentang tanggal aktif. Kolom: tanggal, tipe, akun, kategori, pos alokasi, nominal, catatan, sumber.

---

### 7.9 Notifikasi

**FR-901 Pusat Notifikasi In-App** — Ikon lonceng dengan badge jumlah belum dibaca. Jenis notifikasi:

| Event | Waktu | Contoh Pesan |
|---|---|---|
| Langganan akan dipotong | H-`reminder_days_before`, jam 08:00 lokal | "Besok Netflix Rp 186.000 dipotong dari BCA" |
| Langganan tercatat | Saat eksekusi | "Netflix Rp 186.000 telah dicatat dari BCA" |
| Saldo minus akibat langganan | Saat eksekusi | "Saldo GoPay menjadi -Rp 24.990 setelah Spotify" |
| Menunggu konfirmasi langganan | Pada tanggal occurrence | "Konfirmasi pembayaran Listrik bulan ini" |
| Jatuh tempo kredit | H-`reminder_days` & hari H, jam 08:00 lokal | "Tagihan BCA Visa Rp 2.350.000 jatuh tempo 3 hari lagi" |

**FR-902 Web Push (Should)** — Opt-in dari halaman Pengaturan. Catatan: di iOS hanya berfungsi bila PWA sudah di-install ke Home Screen (iOS 16.4+).

---

## 8. Aturan Bisnis & Perhitungan

### 8.1 Konvensi Saldo (Single Signed Ledger)
- Setiap akun memiliki **saldo bertanda**: `balance = Σ(arus masuk) − Σ(arus keluar)` termasuk saldo awal.
- Akun aset: saldo positif = uang tersedia.
- Akun kredit: saldo negatif = hutang. **Outstanding = −balance** (ditampilkan positif). Jika balance kredit > 0 (kelebihan bayar), tampilkan sebagai "Kelebihan bayar Rp X".
- **Nominal transaksi selalu disimpan positif**; arah ditentukan oleh tipe & posisi akun (sumber/tujuan).

### 8.2 Efek Transaksi terhadap Saldo

| Tipe | Akun | Efek pada `balance` | Arti untuk Akun Aset | Arti untuk Akun Kredit |
|---|---|---|---|---|
| `EXPENSE` | account | − amount | Saldo berkurang | Outstanding bertambah |
| `INCOME` | account | + amount | Saldo bertambah | Outstanding berkurang (refund) |
| `TRANSFER` | account (asal) | − amount | Saldo berkurang | Outstanding bertambah (tarik tunai) |
| `TRANSFER` | to_account (tujuan) | + amount | Saldo bertambah | Outstanding berkurang (**bayar tagihan**) |
| `ADJUSTMENT` | account | ± amount (signed) | Koreksi / saldo awal | Koreksi / outstanding awal |

> Untuk `ADJUSTMENT`, gunakan field `amount` positif + `direction` (`IN`/`OUT`) agar konsisten dengan aturan "amount selalu positif".

### 8.3 Rumus Agregat

```
Total Aset          = Σ balance akun aset aktif (include_in_net_worth = true)
Total Hutang        = Σ max(0, −balance) akun kredit aktif (include_in_net_worth = true)
Net Worth           = Total Aset − Total Hutang
Sisa Limit (akun)   = credit_limit − outstanding
Utilisasi (akun)    = outstanding / credit_limit × 100%
Pemasukan Bulan Ini = Σ amount INCOME pada bulan berjalan (zona waktu pengguna)
Pengeluaran Bln Ini = Σ amount EXPENSE pada bulan berjalan (termasuk via kredit)
```

> **Catatan penting:** Pengeluaran via kartu kredit dihitung sebagai pengeluaran saat transaksi terjadi. Pembayaran tagihan kartu kredit adalah **transfer**, BUKAN pengeluaran — agar tidak terhitung dua kali.

### 8.4 Konsistensi Saldo
- Saldo dapat dihitung on-the-fly dari ledger **atau** di-cache di kolom `accounts.current_balance`. Jika di-cache, **wajib** diperbarui dalam satu database transaction yang sama dengan insert/update/delete transaksi.
- Wajib tersedia job/endpoint internal untuk *recompute balance* dari ledger (untuk audit & perbaikan).

### 8.5 Uang & Format
- Simpan nominal sebagai **integer (BIGINT) dalam satuan Rupiah** (tanpa desimal/float). Jika ke depan multi-currency, gunakan satuan terkecil (minor units).
- Format tampilan: locale `id-ID`, contoh `Rp 1.250.000`. Nilai negatif: `-Rp 24.990`.
- Batas nominal per transaksi: 1 s.d. 999.999.999.999.

### 8.6 Waktu
- Simpan timestamp dalam **UTC**; tampilkan & lakukan perhitungan periode (hari, bulan, jadwal langganan) berdasarkan **zona waktu pengguna** (default `Asia/Jakarta`).

---

## 9. Model Data

### 9.1 ERD

```mermaid
erDiagram
    USERS ||--o{ ACCOUNTS : owns
    USERS ||--o{ CATEGORIES : owns
    USERS ||--o{ TRANSACTIONS : owns
    USERS ||--o{ SUBSCRIPTIONS : owns
    USERS ||--o{ NOTIFICATIONS : receives
    ACCOUNTS ||--o{ TRANSACTIONS : "source account"
    ACCOUNTS ||--o{ TRANSACTIONS : "destination account"
    CATEGORIES ||--o{ TRANSACTIONS : categorizes
    ACCOUNTS ||--o{ SUBSCRIPTIONS : "charged to"
    CATEGORIES ||--o{ SUBSCRIPTIONS : categorizes
    SUBSCRIPTIONS ||--o{ SUBSCRIPTION_RUNS : has
    SUBSCRIPTION_RUNS |o--o| TRANSACTIONS : produces

    USERS {
        uuid id PK
        string name
        string email
        string password_hash
        string timezone
        timestamp created_at
    }
    ACCOUNTS {
        uuid id PK
        uuid user_id FK
        string name
        string type
        string account_class
        string institution
        bigint credit_limit
        int statement_day
        int due_day
        int due_reminder_days
        bigint current_balance
        bool include_in_net_worth
        string color
        string icon
        int sort_order
        timestamp archived_at
    }
    CATEGORIES {
        uuid id PK
        uuid user_id FK
        string name
        string kind
        string icon
        string color
        bool is_system
        timestamp archived_at
    }
    TRANSACTIONS {
        uuid id PK
        uuid user_id FK
        string type
        string direction
        bigint amount
        uuid account_id FK
        uuid to_account_id FK
        uuid category_id FK
        timestamp occurred_at
        string note
        string source
        uuid subscription_id FK
        uuid linked_transaction_id FK
        timestamp deleted_at
    }
    SUBSCRIPTIONS {
        uuid id PK
        uuid user_id FK
        string name
        bigint amount
        uuid account_id FK
        uuid category_id FK
        string schedule_type
        int interval
        int day_of_month
        int week_of_month
        string weekdays
        int month
        date start_date
        string end_type
        date end_date
        int max_occurrences
        int occurrences_count
        string mode
        int reminder_days_before
        date next_run_date
        string status
    }
    SUBSCRIPTION_RUNS {
        uuid id PK
        uuid subscription_id FK
        date scheduled_date
        string status
        uuid transaction_id FK
        timestamp executed_at
        string error_message
    }
    NOTIFICATIONS {
        uuid id PK
        uuid user_id FK
        string type
        string title
        string body
        string ref_type
        uuid ref_id
        timestamp read_at
        timestamp created_at
    }
```

### 9.2 Enum & Constraint Penting

| Tabel.Kolom | Nilai |
|---|---|
| `accounts.type` | `CASH`, `BANK`, `EWALLET`, `CREDIT_CARD`, `PAYLATER`, `LOAN` |
| `accounts.account_class` | `ASSET`, `LIABILITY` (diturunkan dari `type`) |
| `categories.kind` | `INCOME`, `EXPENSE` |
| `transactions.type` | `INCOME`, `EXPENSE`, `TRANSFER`, `ADJUSTMENT` |
| `transactions.direction` | `IN`, `OUT` (hanya untuk `ADJUSTMENT`, null untuk lainnya) |
| `transactions.source` | `MANUAL`, `SUBSCRIPTION`, `SYSTEM` (saldo awal) |
| `subscriptions.schedule_type` | `MONTHLY_DATE`, `MONTHLY_WEEKDAY`, `WEEKLY`, `YEARLY` |
| `subscriptions.end_type` | `NEVER`, `ON_DATE`, `AFTER_COUNT` |
| `subscriptions.mode` | `AUTO`, `CONFIRM` |
| `subscriptions.status` | `ACTIVE`, `PAUSED`, `ENDED` |
| `subscription_runs.status` | `PENDING_CONFIRMATION`, `POSTED`, `SKIPPED`, `FAILED` |

**Constraint:**
- `UNIQUE (subscription_id, scheduled_date)` pada `subscription_runs` → menjamin idempotensi.
- `CHECK (amount > 0)` pada `transactions` dan `subscriptions`.
- `TRANSFER` wajib `to_account_id` dan `to_account_id <> account_id`; `category_id` null.
- `INCOME`/`EXPENSE` wajib `category_id` dengan `kind` yang sesuai; `to_account_id` null.
- Semua query wajib di-scope `user_id` (pertimbangkan Row Level Security bila menggunakan PostgreSQL/Supabase).
- Index: `transactions (user_id, occurred_at DESC)`, `transactions (account_id)`, `transactions (to_account_id)`, `subscriptions (status, next_run_date)`.

---

## 10. Spesifikasi Scheduler Langganan

### 10.1 Alur

```mermaid
flowchart TD
    A["Cron job berjalan tiap jam"] --> B["Ambil subscriptions: status ACTIVE dan next_run_date <= hari ini (zona waktu user)"]
    B --> C{"Ada data?"}
    C -- Tidak --> Z["Selesai"]
    C -- Ya --> D["Untuk setiap subscription, loop setiap occurrence yang jatuh tempo"]
    D --> E["Insert subscription_runs (subscription_id, scheduled_date) - ON CONFLICT DO NOTHING"]
    E --> F{"Insert berhasil?"}
    F -- "Tidak (sudah ada)" --> J["Lewati - idempoten"]
    F -- Ya --> G{"Mode?"}
    G -- AUTO --> H["DB transaction: buat EXPENSE + update saldo + run POSTED"]
    G -- CONFIRM --> I["Run PENDING_CONFIRMATION + notifikasi"]
    H --> K["Buat notifikasi + cek saldo minus"]
    I --> L["Hitung next_run_date berikutnya"]
    K --> L
    J --> L
    L --> M{"Sudah mencapai end_date atau max_occurrences?"}
    M -- Ya --> N["status = ENDED"]
    M -- Tidak --> D
```

### 10.2 Ketentuan
1. **Frekuensi job**: setiap jam (menit ke-5). Dengan per-jam, pengguna di zona waktu berbeda tetap dieksekusi segera setelah tengah malam lokal mereka.
2. **Catch-up**: Jika job sempat mati, seluruh occurrence yang terlewat (dengan `scheduled_date` ≤ hari ini) tetap dieksekusi saat job berjalan kembali, dengan `occurred_at` = tanggal occurrence (bukan tanggal eksekusi).
3. **Idempotensi**: dijamin oleh `UNIQUE (subscription_id, scheduled_date)`. Job aman dijalankan berulang/paralel.
4. **Atomik**: pembuatan transaksi, update saldo, dan update status run dalam satu DB transaction. Jika gagal → run `FAILED` + `error_message`, dicoba ulang pada job berikutnya (maks. 3x, kemudian notifikasi ke pengguna).
5. **Akun sumber diarsip/terhapus**: tidak diizinkan oleh FR-206 AC3; sebagai pengaman, job menandai run `FAILED` dan mengirim notifikasi.
6. **Perhitungan occurrence** (fungsi murni, wajib unit test):
   - `MONTHLY_DATE`: tanggal `min(day_of_month, lastDay(bulan))` setiap `interval` bulan sejak bulan `start_date`.
   - `MONTHLY_WEEKDAY`: hari `weekday` ke-`week_of_month` dalam bulan (`-1` = terakhir dalam bulan). Jika `week_of_month` = 5 tidak didukung (gunakan `-1`).
   - `WEEKLY`: setiap hari dalam `weekdays` pada minggu ke-`k × interval` sejak minggu `start_date` (minggu dimulai **Senin**, ISO-8601).
   - `YEARLY`: `month`/`day_of_month`; 29 Feb pada tahun non-kabisat → 28 Feb.
7. **Pengingat** (H-n): job harian jam 08:00 lokal pengguna memindai `next_run_date = hari ini + reminder_days_before`.

### 10.3 Test Case Wajib untuk Kalkulasi Jadwal

| # | Pola | Start | Ekspektasi 3 occurrence pertama |
|---|---|---|---|
| 1 | `MONTHLY_DATE` day=31, interval=1 | 2026-01-10 | 2026-01-31, 2026-02-28, 2026-03-31 |
| 2 | `MONTHLY_DATE` day=15, interval=3 | 2026-10-20 | 2027-01-15, 2027-04-15, 2027-07-15 |
| 3 | `MONTHLY_WEEKDAY` week=2, Sabtu | 2026-10-01 | 2026-10-10, 2026-11-14, 2026-12-12 |
| 4 | `MONTHLY_WEEKDAY` week=-1, Jumat | 2026-10-01 | 2026-10-30, 2026-11-27, 2026-12-25 |
| 5 | `WEEKLY` Senin, interval=1 | 2026-10-10 (Sabtu) | 2026-10-12, 2026-10-19, 2026-10-26 |
| 6 | `WEEKLY` Senin & Kamis, interval=2 | 2026-10-12 (Senin) | 2026-10-12, 2026-10-15, 2026-10-26 |
| 7 | `YEARLY` 29 Feb | 2027-01-01 | 2027-02-28, 2028-02-29, 2029-02-28 |

---

## 11. Arsitektur Informasi & Layar

### 11.1 Sitemap & Navigasi

```mermaid
flowchart TD
    Root["App"] --> Auth["Login / Register / Lupa Password"]
    Root --> Onb["Onboarding Wizard"]
    Root --> Nav["Bottom Navigation"]
    Nav --> Home["Beranda"]
    Nav --> Trx["Transaksi"]
    Nav --> FAB["+ Tambah Transaksi"]
    Nav --> Acc["Akun"]
    Nav --> Sub["Langganan"]
    Acc --> AccDetail["Detail Akun"]
    Acc --> Debt["Ringkasan Hutang"]
    Acc --> AccForm["Form Akun"]
    Sub --> SubDetail["Detail Langganan"]
    Sub --> SubForm["Form Langganan"]
    Trx --> TrxDetail["Detail / Edit Transaksi"]
    Home --> Notif["Notifikasi"]
    Home --> Settings["Pengaturan"]
    Settings --> Cat["Kategori"]
    Settings --> Profile["Profil & Zona Waktu"]
    Settings --> Export["Export Data"]
```

**Bottom Navigation (5 item):** Beranda · Transaksi · **(+)** · Akun · Langganan
**Header:** Judul halaman, ikon 🔔 Notifikasi, avatar → Pengaturan.

### 11.2 Daftar Layar

| ID | Layar | Komponen Utama | FR Terkait |
|---|---|---|---|
| S01 | Login / Register | Form email/password, tombol Google | FR-101–102 |
| S02 | Onboarding | Wizard 3 langkah | FR-104 |
| S03 | Beranda | Lihat [7.7](#77-dashboard-beranda) | FR-701 |
| S04 | Form Transaksi | Tab Pengeluaran/Pemasukan/Transfer, keypad nominal, picker akun (bottom sheet dengan saldo), picker kategori (grid ikon), tanggal, catatan | FR-401–404, 407 |
| S05 | Riwayat Transaksi | Ringkasan, filter chips, list per tanggal, search | FR-406 |
| S06 | Detail Transaksi | Info lengkap, Edit, Hapus | FR-405 |
| S07 | Daftar Akun | Grup Cash/Bank/E-Wallet/Kredit + subtotal, tombol tambah | FR-203 |
| S08 | Form Akun | Pilih tipe dulu → field dinamis (aset vs kredit) | FR-201–202, 205 |
| S09 | Detail Akun | Saldo, aksi (Transfer, Sesuaikan Saldo, Bayar Tagihan), riwayat | FR-204, 404 |
| S10 | Ringkasan Hutang | Header total, kartu per akun kredit | FR-501 |
| S11 | Daftar Langganan | Total/bulan, tab status, list | FR-603 |
| S12 | Form Langganan | Field + pemilih pola jadwal + preview 3 tanggal | FR-601, 605 |
| S13 | Detail Langganan | Info, riwayat pembayaran, aksi | FR-604, 606 |
| S14 | Notifikasi | List, tandai sudah dibaca | FR-901 |
| S15 | Pengaturan | Profil, zona waktu, kategori, push, export, logout, hapus akun | FR-103, 302, 802, 902 |
| S16 | Laporan (S) | Donut kategori, filter bulan/akun | FR-801 |

### 11.3 Panduan UX Mobile-First
- Desain dasar untuk lebar **360–430 px**; responsif hingga desktop (konten maks. ~480–600 px di tengah atau layout 2 kolom di ≥ 1024 px).
- Target sentuh minimal **44×44 px**; aksi utama di jangkauan jempol (bagian bawah layar).
- Input nominal: `inputmode="numeric"`, format ribuan saat mengetik, tidak ada desimal.
- Picker akun & kategori menggunakan **bottom sheet**, bukan dropdown native.
- Warna semantik konsisten: pemasukan **hijau**, pengeluaran **merah**, transfer **abu/biru**.
- Empty state yang informatif dengan CTA (mis. "Belum ada langganan — Tambah langganan pertama").
- Skeleton loading untuk dashboard & list.
- Dukungan **dark mode** mengikuti sistem (S).
- Privacy mode (sembunyikan nominal) dari kartu Net Worth.
- Bahasa UI: **Bahasa Indonesia**.

---

## 12. Kebutuhan Non-Fungsional

| Kategori | Kebutuhan |
|---|---|
| **Performa** | LCP < 2.5 s, INP < 200 ms di perangkat Android kelas menengah dengan 4G. Simpan transaksi < 1 s (gunakan optimistic UI). |
| **PWA** | Web App Manifest, service worker, installable di Android & iOS, ikon & splash screen. Cache app shell; data terakhir dapat dilihat saat offline (read-only, S). |
| **Keamanan** | HTTPS wajib; password di-hash (bcrypt/argon2); cookie session `HttpOnly`, `Secure`, `SameSite`; proteksi CSRF; rate limiting login (5 percobaan/15 menit); validasi input di server; otorisasi per `user_id` di setiap query. |
| **Privasi** | Data keuangan tidak dibagikan ke pihak ketiga. Tidak ada analytics yang mengirim nominal/catatan transaksi. |
| **Keandalan** | Scheduler langganan idempoten & tahan restart. Backup database harian, retensi 7–30 hari. |
| **Integritas Data** | Operasi multi-tabel (transaksi + saldo) atomik. Soft delete untuk transaksi (`deleted_at`) agar dapat di-undo/audit. |
| **Aksesibilitas** | Kontras WCAG AA, label pada semua input, dukungan screen reader dasar, tidak bergantung warna saja (sertakan ikon/tanda +/−). |
| **Kompatibilitas** | Chrome Android (2 versi terakhir), Safari iOS 16.4+, Chrome/Edge/Safari/Firefox desktop terbaru. |
| **Lokalisasi** | `id-ID`, format tanggal "10 Okt 2026", minggu dimulai Senin. |
| **Observability** | Logging error (mis. Sentry), log eksekusi job scheduler (jumlah run sukses/gagal). |

---

## 13. Edge Cases

| # | Kasus | Perilaku yang diharapkan |
|---|---|---|
| E1 | Pengeluaran melebihi saldo akun aset | Peringatan non-blocking, saldo boleh minus |
| E2 | Pengeluaran melebihi sisa limit kredit | Peringatan non-blocking, tetap tersimpan |
| E3 | Transaksi bertanggal lampau | Diizinkan, saldo terhitung ulang. Tanggal masa depan **tidak diizinkan** untuk transaksi manual (gunakan langganan untuk transaksi terjadwal) |
| E4 | Edit transaksi mengubah akun | Saldo akun lama dikembalikan, saldo akun baru disesuaikan — atomik |
| E5 | Ubah tipe akun Bank → E-Wallet | Diizinkan. Aset ↔ Kredit tidak diizinkan |
| E6 | Langganan tanggal 29/30/31 | Dieksekusi di hari terakhir bulan bila tanggal tidak ada |
| E7 | Server down saat jadwal langganan | Catch-up saat job berjalan kembali, `occurred_at` = tanggal jadwal |
| E8 | Job berjalan dua kali bersamaan | Tidak ada duplikasi (unique constraint) |
| E9 | Pengguna menghapus transaksi hasil langganan | Tidak dibuat ulang; run tetap `POSTED` dengan `transaction_id` null |
| E10 | Pengguna mengubah zona waktu | Jadwal berikutnya mengikuti zona waktu baru; run yang sudah ada tidak berubah |
| E11 | Langganan dengan tanggal mulai di masa lalu | Tanyakan apakah ingin mencatat occurrence lampau (FR-601 AC4) |
| E12 | Akun kredit kelebihan bayar | Balance positif, tampil "Kelebihan bayar Rp X", outstanding = 0 |
| E13 | Transfer ke akun yang sama | Ditolak dengan validasi |
| E14 | Nominal 0 atau kosong | Tombol simpan nonaktif |
| E15 | Kategori diarsip yang masih dipakai langganan | Langganan tetap berjalan; saat edit langganan, minta pilih kategori aktif |
| E16 | Double tap tombol simpan | Tombol disabled saat submit + idempotency key pada request create transaksi |
| E17 | Langganan mencapai `max_occurrences` | Status otomatis `ENDED` setelah run terakhir |

---

## 14. Metrik Keberhasilan

| Metrik | Target |
|---|---|
| Waktu rata-rata input 1 transaksi (buka FAB → simpan) | ≤ 10 detik |
| Akurasi eksekusi langganan (run tepat tanggal, tanpa duplikat) | 100% |
| Selisih saldo cache vs hasil recompute ledger | 0 |
| Crash-free sessions | ≥ 99.5% |
| Lighthouse (mobile) — Performance / PWA / Accessibility | ≥ 90 / Installable / ≥ 90 |
| Retensi pribadi: hari aktif mencatat per minggu (setelah 1 bulan) | ≥ 5 hari |

---

## 15. Rencana Rilis & Milestone

Estimasi untuk 1–2 developer full-stack, sprint 1 minggu.

```mermaid
flowchart LR
    M0["M0 - Setup (Minggu 1): repo, CI/CD, DB, auth, design system, PWA shell"] --> M1["M1 - Akun & Kategori (Minggu 2): CRUD akun aset & kredit, kategori default, onboarding"]
    M1 --> M2["M2 - Transaksi (Minggu 3-4): income, expense, transfer, adjustment, edit/hapus, riwayat & filter"]
    M2 --> M3["M3 - Dashboard & Hutang (Minggu 5): beranda, ringkasan hutang, jatuh tempo"]
    M3 --> M4["M4 - Langganan (Minggu 6-7): CRUD, kalkulasi jadwal, scheduler, pause/skip, notifikasi in-app"]
    M4 --> M5["M5 - Hardening (Minggu 8): QA, performa, aksesibilitas, UAT client, rilis MVP"]
    M5 --> V11["v1.1: web push, laporan kategori, export CSV, mode CONFIRM, biaya admin"]
```

**Kriteria rilis MVP:** semua requirement prioritas **M** lolos acceptance criteria, test case jadwal (10.3) lulus, UAT disetujui client.

---

## 16. Rekomendasi Teknis No/Low-Budget ($0 / Bulan)

Aplikasi dirancang khusus untuk berjalan di atas ekosistem **Free-Tier Perpetual** yang stabil dan bebas biaya operasional bulanan tanpa mengorbankan performa atau keamanan data.

| Layer | Solusi / Provider | Paket | Biaya | Alasan & Kapasitas |
|---|---|---|---|---|
| **Frontend & API** | **Next.js (App Router) + TypeScript** di **Vercel** | Hobby Tier | **Rp 0** | Mendukung edge routing, server actions, dan PWA mobile web. Kuota 100 GB bandwidth/bulan (sangat mencukupi untuk penggunaan pribadi). |
| **Database** | **PostgreSQL** di **Supabase** atau **Neon** | Free Tier | **Rp 0** | Storage 500 MB (cukup menampung > 200.000 transaksi dan mutasi saldo), koneksi aman TLS/SSL, backup snapshot bawaan. |
| **ORM** | **Prisma** atau **Drizzle ORM** | Open Source | **Rp 0** | Type-safety penuh TypeScript, migrasi terkelola otomatis, proteksi SQL Injection. |
| **Autentikasi** | **Supabase Auth** atau **Auth.js (NextAuth)** | Free / Open Source | **Rp 0** | Mendukung Email/Password + Google OAuth tanpa biaya (hingga 50.000 pengguna aktif bulanan). |
| **Scheduler (Cron)** | **GitHub Actions Cron** + **Vercel Cron** | Free Tier | **Rp 0** | GitHub Actions menjalankan workflow terjadwal setiap jam (curl ke endpoint `/api/internal/cron/process-subscriptions` ber-secret token) + Vercel Cron harian untuk pengingat jatuh tempo. Bebas biaya. |
| **Notifikasi** | **Web Push API (VAPID)** bawaan browser | Native Web API | **Rp 0** | Mengirimkan notifikasi langsung ke smartphone tanpa vendor pihak ketiga berbayar. |
| **UI & Visualisasi** | **Tailwind CSS + shadcn/ui + Recharts** | Open Source | **Rp 0** | Desain modern mobile-first, komponen bottom sheet responsif, donut chart & grafik arus kas interaktif. |
| **TOTAL BIAYA** | — | — | **Rp 0 / bln** | **100% Bebas Biaya Operasional (Zero Budget)** |

**Daftar Endpoint API Lengkap:**

```
POST/GET        /api/accounts                      GET/PATCH/DELETE /api/accounts/:id
POST            /api/accounts/:id/adjust           (penyesuaian saldo rekonsiliasi)
POST/GET        /api/installments                  GET/PATCH/DELETE /api/installments/:id
POST            /api/installments/:id/payoff       (pelunasan dipercepat)
POST/GET        /api/allocations                   GET/PUT          /api/allocations/:month
GET             /api/analytics/summary             (statistik realisasi vs alokasi)
POST/GET        /api/categories                    PATCH/DELETE     /api/categories/:id
POST/GET        /api/transactions                  GET/PATCH/DELETE /api/transactions/:id
POST/GET        /api/subscriptions                 GET/PATCH/DELETE /api/subscriptions/:id
POST            /api/subscriptions/:id/(pause|resume|skip|end)
POST            /api/subscriptions/preview
POST            /api/subscription-runs/:id/(confirm|skip)
GET             /api/dashboard                     GET              /api/debts/summary
GET/PATCH       /api/notifications
POST            /api/internal/cron/subscriptions   (cron hourly dengan Bearer token)
POST            /api/internal/cron/reminders       (cron daily reminder)
GET             /api/export/transactions.csv
```

---

## 17. Open Questions & Asumsi

Status keputusan per review client:

| # | Pertanyaan | Status & Keputusan |
|---|---|---|
| Q1 | Apakah aplikasi hanya untuk Anda sendiri, atau perlu dipakai bersama (mis. pasangan/keluarga)? | Asumsi default: Multi-user mandiri (data tiap pengguna terpisah) |
| Q2 | Maksud "day in x week": pola hari tertentu di minggu ke-X dalam bulan (mis. Sabtu minggu ke-2)? | **Terkonfirmasi Client**: Wajib didukung (`MONTHLY_WEEKDAY`), bersamaan dengan opsi mingguan reguler (`WEEKLY`) |
| Q3 | Apakah langganan harus tetap memotong saldo walaupun saldo tidak cukup? | **Terkonfirmasi Client**: Setuju tetap dicatat otomatis, saldo menjadi negatif, dan memicu notifikasi peringatan |
| Q4 | Apakah butuh mode "konfirmasi dulu" untuk langganan yang nominalnya berubah-ubah (listrik, air)? | Asumsi default: Ya, sebagai prioritas Should |
| Q5 | Apakah PayLater/kartu kredit memakai **cicilan** (tenor) yang perlu dilacak per bulan? | **Terkonfirmasi Client**: **Wajib (Must - MVP)**. Pelacakan tenor, angsuran bulanan, sisa pokok, dan hold limit kredit diakomodasi penuh (`FR-504`). |
| Q6 | Apakah perlu mencatat **hutang/piutang ke perorangan** (mis. pinjam uang ke teman)? | Tidak di MVP (prioritas Could). Sementara dapat memakai akun tipe `LOAN` |
| Q7 | Apakah butuh mata uang selain Rupiah? | Tidak, hanya IDR |
| Q8 | Metode login yang diinginkan? | Email/password + Google |
| Q9 | Kebutuhan statistik penggunaan dana & alokasi keuangan / perencanaan keuangan? | **Terkonfirmasi Client**: **Wajib (Must - MVP)**. Modul Alokasi Dana Bulanan (pos 50/30/20 / kategori), Donut/Bar Realisasi vs Alokasi, Safe Daily Spend, dan Debt Service Ratio (`FR-801 s.d. FR-803`). |
| Q10 | Apakah ada data lama (spreadsheet) yang perlu di-import? | Tidak di MVP (Could) |
| Q11 | Apakah transaksi manual boleh bertanggal masa depan? | Tidak — gunakan fitur langganan/cicilan untuk transaksi berulang/terjadwal |
| Q12 | Preferensi hosting/budget infrastruktur? | **Terkonfirmasi Client**: **No/Low Budget Project (Rp 0/bulan)** menggunakan stack Free-Tier Perpetual (Vercel + Supabase/Neon + GitHub Actions Cron). |
| Q13 | Apakah ada preferensi brand (nama aplikasi, logo, warna)? | Nama kerja "FinMan", palet netral dengan aksen hijau emerald |

---

## 18. Definition of Done

Sebuah fitur dianggap selesai bila:
- [ ] Semua acceptance criteria pada FR terkait terpenuhi dan diverifikasi QA.
- [ ] Unit test untuk logika bisnis (perhitungan saldo, agregat dashboard, kalkulasi jadwal langganan) dengan coverage ≥ 80% pada modul tersebut; test case di [10.3](#103-test-case-wajib-untuk-kalkulasi-jadwal) lulus.
- [ ] E2E test alur utama pada viewport mobile (390×844): register → buat akun → catat pengeluaran → transfer bayar kartu kredit → buat langganan → eksekusi scheduler.
- [ ] Tampilan diuji di Chrome Android & Safari iOS (perangkat nyata atau emulator).
- [ ] Tidak ada error di console; Lighthouse mobile memenuhi target di [14](#14-metrik-keberhasilan).
- [ ] Endpoint terlindungi otorisasi per pengguna (diuji: pengguna A tidak bisa mengakses data pengguna B).
- [ ] Migrasi database tercatat & dapat dijalankan ulang.
- [ ] Dokumentasi singkat (README: setup lokal, env vars, cara menjalankan cron) diperbarui.
