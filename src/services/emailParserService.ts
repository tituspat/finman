import { TransactionType } from "@prisma/client";

export interface RawBankEmailInput {
  from?: string;
  subject?: string;
  body: string;
  date?: string;
  messageId?: string;
  preferredAccountName?: string;
}

export interface ParsedEmailTransaction {
  bankName: string;
  type: TransactionType;
  amount: bigint;
  merchantOrTarget: string;
  categoryHint: string;
  occurredAt: Date;
  rawSummary: string;
  confidence: "HIGH" | "MEDIUM" | "LOW";
}

/**
 * Layanan Auto-Parser Email Notifikasi Bank & E-Wallet Indonesia
 * Mendukung: BCA, Mandiri (Livin'), BRI (BRImo), BNI (wondr), Bank Jago,
 * SeaBank, Blu by BCA, Permata, CIMB Niaga, BSI, GoPay, OVO, ShopeePay, & Universal.
 */
export class EmailParserService {
  /**
   * Mendeteksi nama bank/institusi dari pengirim, subjek, dan isi email
   */
  static detectBankName(from: string, subject: string, body: string): string {
    const combined = `${from} ${subject} ${body}`.toLowerCase();

    if (combined.includes("blubybcadigital") || combined.includes("blu by bca")) return "Blu BCA";
    if (combined.includes("bca.co.id") || combined.includes("klikbca") || combined.includes("mybca") || combined.includes("bank central asia") || /\bbca\b/.test(combined)) {
      return "BCA";
    }
    if (combined.includes("bankmandiri") || combined.includes("livin") || /\bmandiri\b/.test(combined)) {
      return "Mandiri";
    }
    if (combined.includes("bri.co.id") || combined.includes("brimo") || /\bbri\b/.test(combined)) {
      return "BRI";
    }
    if (combined.includes("bni.co.id") || combined.includes("wondr") || /\bbni\b/.test(combined)) {
      return "BNI";
    }
    if (combined.includes("jago.com") || combined.includes("bank jago") || /\bjago\b/.test(combined)) {
      return "Jago";
    }
    if (combined.includes("seabank") || combined.includes("sea bank")) {
      return "SeaBank";
    }
    if (combined.includes("bsi") || combined.includes("bank syariah indonesia") || combined.includes("byond")) {
      return "BSI";
    }
    if (combined.includes("cimb") || combined.includes("octo")) {
      return "CIMB Niaga";
    }
    if (combined.includes("jenius") || combined.includes("btpn")) {
      return "Jenius";
    }
    if (combined.includes("permata")) {
      return "Permata";
    }
    if (combined.includes("gopay") || combined.includes("gojek")) {
      return "GoPay";
    }
    if (combined.includes("spaylater") || combined.includes("shopeepaylater") || combined.includes("shopee paylater")) {
      return "ShopeePayLater";
    }
    if (combined.includes("shopeepay") || combined.includes("shopee")) {
      return "ShopeePay";
    }
    if (combined.includes("linkaja") || combined.includes("link aja")) {
      return "Link Aja";
    }
    if (combined.includes("ovo")) {
      return "OVO";
    }
    if (combined.includes("dana")) {
      return "DANA";
    }

    return "Bank";
  }

  /**
   * Mengekstrak nominal Rupiah dari teks email
   * Mendukung format:
   * - Rp 150.000,00 / Rp150.000 / IDR 150,000.00 / IDR 150.000
   * - Nominal : Rp 45.500
   * - Sejumlah Rp 1.250.000
   */
  static extractAmount(text: string): bigint | null {
    // Bersihkan HTML tags jika email berformat HTML
    const cleanText = text
      .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, " ")
      .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/gi, " ")
      .replace(/\s+/g, " ");

    // Prioritas 1: Label eksplisit (Nominal / Jumlah / Total / Sejumlah / Amount) diikuti Rp/IDR
    const labeledPatterns = [
      /(?:nominal|jumlah|total\s+bayar|total\s+transaksi|total|sejumlah|amount|nilai\s+transaksi)\s*[:=-]?\s*(?:rp\.?|idr)\s*([0-9][0-9.,]*)/i,
      /(?:rp\.?|idr)\s*([0-9]{1,3}(?:[.,][0-9]{3})+(?:[.,][0-9]{1,2})?)/i,
      /(?:rp\.?|idr)\s*([0-9]{4,}(?:[.,][0-9]{1,2})?)/i,
    ];

    for (const pattern of labeledPatterns) {
      const match = cleanText.match(pattern);
      if (match && match[1]) {
        const parsed = this.parseIndonesianCurrencyString(match[1]);
        if (parsed && parsed > BigInt(0)) {
          return parsed;
        }
      }
    }

    return null;
  }

  /**
   * Mengonversi string angka berformat Indonesia/Inggris menjadi BigInt Rupiah bulat
   * Contoh:
   * "150.000,00" -> 150000n
   * "150,000.00" -> 150000n
   * "45.500" -> 45500n
   * "1,250,000" -> 1250000n
   */
  static parseIndonesianCurrencyString(raw: string): bigint | null {
    let cleaned = raw.trim().replace(/[^0-9.,]/g, "");
    if (!cleaned) return null;

    // Jika diakhiri desimal 2 digit sen (,00 atau .00)
    if (/[.,][0-9]{2}$/.test(cleaned)) {
      cleaned = cleaned.slice(0, -3);
    } else if (/[.,][0-9]{1}$/.test(cleaned)) {
      cleaned = cleaned.slice(0, -2);
    }

    // Hapus semua pemisah ribuan (. maupun ,)
    const digitsOnly = cleaned.replace(/[.,]/g, "");
    if (!digitsOnly || !/^\d+$/.test(digitsOnly)) return null;

    try {
      return BigInt(digitsOnly);
    } catch {
      return null;
    }
  }

  /**
   * Mendeteksi apakah email merupakan Pemasukan (INCOME) atau Pengeluaran (EXPENSE)
   */
  static detectTransactionType(subject: string, body: string): TransactionType {
    const combined = `${subject} ${body}`.toLowerCase();

    const incomeKeywords = [
      "dana masuk",
      "uang masuk",
      "transfer masuk",
      "menerima uang",
      "menerima transfer",
      "berhasil diterima",
      "telah diterima",
      "pengkreditan",
      "kredit rekening",
      "incoming transfer",
      "credit advice",
      "bunga tabungan",
      "cashback",
      "refund",
      "gaji",
    ];

    const expenseKeywords = [
      "pembayaran",
      "pembelian",
      "qris",
      "transfer ke",
      "transfer berhasil",
      "berhasil melakukan",
      "tarik tunai",
      "top up",
      "top-up",
      "autodebet",
      "auto debit",
      "pendebetan",
      "debet rekening",
      "biaya",
      "payment",
      "purchase",
      "uang keluar",
      "dana keluar",
    ];

    for (const kw of incomeKeywords) {
      if (combined.includes(kw)) {
        return "INCOME";
      }
    }

    for (const kw of expenseKeywords) {
      if (combined.includes(kw)) {
        return "EXPENSE";
      }
    }

    return "EXPENSE";
  }

  /**
   * Mengekstrak nama Merchant / Penerima / Keterangan dari isi email bank
   */
  static extractMerchantOrTarget(subject: string, body: string, bankName: string): string {
    const cleanText = body
      .replace(/<[^>]+>/g, "\n")
      .replace(/&nbsp;/gi, " ")
      .replace(/\r/g, "");

    const patterns = [
      /(?:merchant|nama\s+merchant|toko|outlet)\s*[:=-]\s*([^\n\r<]{2,50})/i,
      /(?:penerima|nama\s+penerima|kepada|ke\s+rekening|beneficiary|tujuan)\s*[:=-]\s*([^\n\r<]{2,50})/i,
      /(?:pengirim|dari)\s*[:=-]\s*([^\n\r<]{2,50})/i,
      /(?:jenis\s+transaksi|transaksi|layanan)\s*[:=-]\s*([^\n\r<]{2,50})/i,
      /(?:pembayaran\s+ke|pembelian\s+di|bayar\s+ke|qris\s+di|di\s+merchant)\s+([A-Za-z0-9 .,&'_-]{2,40})/i,
      /(?:berita|keterangan|catatan|remarks|deskripsi)\s*[:=-]\s*([^\n\r<]{2,50})/i,
    ];

    for (const pattern of patterns) {
      const match = cleanText.match(pattern);
      if (match && match[1]) {
        const candidate = match[1]
          .replace(/\s+/g, " ")
          .replace(/(?:nominal|jumlah|tanggal|waktu|status|no\.?\s*ref).*$/i, "")
          .trim();

        if (candidate.length >= 2 && !/^(berhasil|sukses|rp|idr)$/i.test(candidate)) {
          return candidate.slice(0, 60);
        }
      }
    }

    // Jika tidak ketemu dari body, gunakan subject yang dibersihkan
    const cleanSubject = subject
      .replace(/^(re:|fwd:|fw:)\s*/i, "")
      .trim();

    if (cleanSubject) {
      return cleanSubject.slice(0, 60);
    }

    return `Transaksi Otomatis ${bankName}`;
  }

  /**
   * Menentukan hint kategori secara cerdas berdasarkan merchant / isi email
   */
  static inferCategoryHint(merchant: string, subject: string, body: string, type: TransactionType): string {
    const text = `${merchant} ${subject} ${body}`.toLowerCase();

    if (type === "INCOME") {
      if (/gaji|payroll|salary/.test(text)) return "Gaji Bulanan";
      if (/bonus|thr|insentif/.test(text)) return "Bonus & THR";
      if (/cashback|refund|bunga/.test(text)) return "Cashback & Refund";
      if (/usaha|invoice|klien|dagang/.test(text)) return "Hasil Usaha";
      return "Pemasukan Lainnya";
    }

    if (/kopi|coffee|fore|kenangan|janji jiwa|starbucks|resto|makan|food|gofood|grabfood|shopeefood|kfc|mcd|hokben|warung|bakery|roti|cafe|sushi|ramen|mie|ayam|bakso/.test(text)) {
      return "Makan & Minum";
    }
    if (/grab|gojek|goride|gocar|bluebird|taksi|pertamina|shell|bp|vivo|bensin|parkir|tol|flazz|emoney|kai|kereta|mrt|lrt|transjakarta|tiket|traveloka/.test(text)) {
      return "Transportasi";
    }
    if (/pln|listrik|token|pdam|air|indihome|biznet|firstmedia|wifi|internet|telkomsel|xl|indosat|tri|smartfren|pulsa|paket data|bpjs|tagihan/.test(text)) {
      return "Tagihan & Utilitas";
    }
    if (/netflix|spotify|youtube|apple|icloud|google|disney|vidio|prime|chatgpt|openai|claude|bioskop|xxi|cgv|steam|playstation|game/.test(text)) {
      return "Langganan & Hiburan";
    }
    if (/tokopedia|shopee|lazada|blibli|tiktok|alfamart|indomaret|superindo|hypermart|ikea|uniqlo|zara|sociolla|guardian|watson|belanja|mart/.test(text)) {
      return "Belanja & Kebutuhan";
    }
    if (/rs\b|rumah sakit|klinik|apotek|halodoc|kimia farma|k24|dokter|obat|lab/.test(text)) {
      return "Kesehatan";
    }
    if (/kursus|udemy|sekolah|kampus|universitas|buku|gramedia|pendidikan/.test(text)) {
      return "Pendidikan & Karir";
    }
    if (/zakat|infaq|sedekah|donasi|kitabisa|amal/.test(text)) {
      return "Keluarga & Donasi";
    }
    if (/biaya admin|admin bank|bunga|materai/.test(text)) {
      return "Biaya Admin & Bunga";
    }

    return "Pengeluaran Lainnya";
  }

  /**
   * Fungsi utama untuk mem-parsing email notifikasi bank menjadi struktur siap simpan
   */
  static parseBankEmail(input: RawBankEmailInput): ParsedEmailTransaction | null {
    const from = input.from || "";
    const subject = input.subject || "";
    const body = input.body || "";

    const amount = this.extractAmount(`${subject}\n${body}`);
    if (!amount || amount <= BigInt(0)) {
      return null;
    }

    const bankName = input.preferredAccountName || this.detectBankName(from, subject, body);
    const type = this.detectTransactionType(subject, body);
    const merchantOrTarget = this.extractMerchantOrTarget(subject, body, bankName);
    const categoryHint = this.inferCategoryHint(merchantOrTarget, subject, body, type);

    let occurredAt = new Date();
    if (input.date) {
      const parsedDate = new Date(input.date);
      if (!isNaN(parsedDate.getTime())) {
        occurredAt = parsedDate;
      }
    }

    const rawSummary = `[Auto-Email ${bankName}] ${merchantOrTarget}`;

    return {
      bankName,
      type,
      amount,
      merchantOrTarget,
      categoryHint,
      occurredAt,
      rawSummary,
      confidence: bankName !== "Bank" ? "HIGH" : "MEDIUM",
    };
  }
}

