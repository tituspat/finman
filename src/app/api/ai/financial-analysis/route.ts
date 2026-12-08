import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { AnalyticsService } from "@/services/analyticsService";
import { formatIDR } from "@/lib/utils";

const ALLOWED_MODELS = ["gemini-3.8-flash", "gemini-4-argon", "gemini-3.5-flash-lite"];

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized: Silakan login terlebih dahulu" },
        { status: 401 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const headerKey = request.headers.get("x-gemini-api-key");
    const apiKey = (body.apiKey || headerKey || process.env.GEMINI_API_KEY || "").trim();

    if (!apiKey) {
      return NextResponse.json(
        {
          success: false,
          error: "API Key Gemini belum diatur. Silakan masukkan API Key Anda terlebih dahulu.",
        },
        { status: 400 }
      );
    }

    const requestedModel = body.model || "gemini-3.8-flash";
    const model = ALLOWED_MODELS.includes(requestedModel)
      ? requestedModel
      : "gemini-3.8-flash";
    const customQuestion = body.customQuestion ? String(body.customQuestion).trim() : "";

    const currentMonth = new Date().toISOString().substring(0, 7);

    // 1. Kumpulkan seluruh data finansial user dari database
    const [accounts, installments, subscriptions, monthlyReport, recentTransactions] =
      await Promise.all([
        db.account.findMany({
          where: { userId: user.id, archivedAt: null },
          orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        }),
        db.installment.findMany({
          where: { userId: user.id, status: "ACTIVE" },
          include: { account: true },
        }),
        db.subscription.findMany({
          where: { userId: user.id, status: "ACTIVE" },
          include: { account: true, category: true },
        }),
        AnalyticsService.getMonthlyFinancialReport(user.id, currentMonth),
        db.transaction.findMany({
          where: { userId: user.id, deletedAt: null },
          include: { account: true, toAccount: true, category: true },
          orderBy: { occurredAt: "desc" },
          take: 25,
        }),
      ]);

    // 2. Kelompokkan akun: Uang Lancar vs Tabungan/Investasi (Non-Likuid) vs Hutang
    const liquidAccounts = accounts.filter(
      (a) => a.accountClass === "ASSET" && a.includeInNetWorth !== false
    );
    const investmentAccounts = accounts.filter(
      (a) => a.accountClass === "ASSET" && a.includeInNetWorth === false
    );
    const debtAccounts = accounts.filter((a) => a.accountClass === "LIABILITY");

    const totalLiquidAssets = liquidAccounts.reduce(
      (sum, a) => sum + Number(a.currentBalance),
      0
    );
    const totalInvestments = investmentAccounts.reduce(
      (sum, a) => sum + Number(a.currentBalance),
      0
    );
    const totalDebtBalance = debtAccounts.reduce((sum, a) => {
      const bal = Number(a.currentBalance);
      return sum + (bal < 0 ? -bal : 0);
    }, 0);
    const liquidNetWorth = totalLiquidAssets - totalDebtBalance;

    // 3. Susun ringkasan terstruktur untuk dianalisa AI
    const financialContext = {
      periodeBulan: currentMonth,
      ringkasanUtama: {
        uangLancarTersedia: formatIDR(totalLiquidAssets),
        totalHutangBerjalan: formatIDR(totalDebtBalance),
        kekayaanBersihLancar: formatIDR(liquidNetWorth),
        totalTabunganBerjangkaDanInvestasi: formatIDR(totalInvestments),
        pemasukanBulanIni: formatIDR(monthlyReport.totalIncome),
        pengeluaranKonsumtifBulanIni: formatIDR(monthlyReport.totalExpense),
        arusKasBersihBulanIni: formatIDR(monthlyReport.netCashFlow),
        batasAmanBelanjaHarian: formatIDR(monthlyReport.safeDailySpend),
        sisaHariBulanIni: monthlyReport.daysRemaining,
        rasioCicilanTerhadapPendapatan_DSR: `${monthlyReport.debtServiceRatio}%`,
        tingkatTabungan_SavingsRate: `${monthlyReport.savingsRate}%`,
        kewajibanCicilanPerBulan: formatIDR(monthlyReport.monthlyInstallmentObligation),
      },
      daftarAkunUangLancar: liquidAccounts.map((a) => ({
        nama: a.name,
        tipe: a.type,
        saldo: formatIDR(a.currentBalance),
      })),
      daftarTabunganBerjangkaDanInvestasi: investmentAccounts.map((a) => ({
        nama: a.name,
        kategori: a.institution || a.type,
        saldoTersimpan: formatIDR(a.currentBalance),
      })),
      daftarAkunHutangDanPaylater: debtAccounts.map((a) => ({
        nama: a.name,
        tipe: a.type,
        tagihanBerjalan: formatIDR(
          a.currentBalance < BigInt(0) ? -a.currentBalance : BigInt(0)
        ),
        limitKredit: a.creditLimit ? formatIDR(a.creditLimit) : "Tidak diset",
        jatuhTempoTanggal: a.dueDay || null,
      })),
      cicilanAktif: installments.map((i) => ({
        namaBarang: i.name,
        akunKredit: i.account.name,
        cicilanPerBulan: formatIDR(i.monthlyAmount + i.monthlyFee),
        sisaTenorBulan: i.tenorMonths - i.currentTenor,
        totalTenor: i.tenorMonths,
      })),
      pendapatanRutinTerjadwal: subscriptions
        .filter((s) => s.category?.kind === "INCOME")
        .map((s) => ({
          nama: s.name,
          nominal: formatIDR(s.amount),
          rekeningTujuan: s.account.name,
          tanggalMasukBulanan: s.dayOfMonth || null,
          jadwalMasukBerikutnya: s.nextRunDate.toISOString().substring(0, 10),
        })),
      langgananRutinAktif: subscriptions
        .filter((s) => s.category?.kind !== "INCOME")
        .map((s) => ({
          nama: s.name,
          biaya: formatIDR(s.amount),
          akunPembayar: s.account.name,
          jadwalTagihBerikutnya: s.nextRunDate.toISOString().substring(0, 10),
        })),
      rincianPengeluaranPerKategori: monthlyReport.categoryBreakdown.map((c) => ({
        kategori: c.categoryName,
        kelompok503020: c.budgetGroup || "WANTS",
        anggaran: formatIDR(c.allocatedAmount),
        terpakai: formatIDR(c.actualSpent),
        persentaseTerpakai: `${c.percentage}%`,
        status: c.status,
      })),
      transaksiTerakhir: recentTransactions.slice(0, 12).map((t) => ({
        tanggal: t.occurredAt.toISOString().substring(0, 10),
        jenis: t.type,
        nominal: formatIDR(t.amount),
        akun: t.account.name,
        akunTujuan: t.toAccount?.name || null,
        kategori: t.category?.name || null,
        catatan: t.note || "",
      })),
    };

    const promptInput = `Berikut adalah data keuangan riil saya saat ini di aplikasi FinMan:
${JSON.stringify(financialContext, null, 2)}

${
  customQuestion
    ? `Pertanyaan / Fokus Khusus dari User: "${customQuestion}"\nPastikan Anda menjawab fokus khusus ini di dalam ringkasan dan rekomendasi.`
    : "Berikan analisa kesehatan finansial menyeluruh dan rekomendasi pengelolaan uang yang paling tepat."
}`;

    // 4. Panggil Gemini Interactions API menggunakan @google/genai dan API Key milik user
    const client = new GoogleGenAI({ apiKey });

    const interaction = await client.interactions.create({
      model,
      system_instruction:
        "Anda adalah Perencana Keuangan Tersertifikasi (CFP) pribadi yang cerdas, objektif, dan solutif untuk pengguna di Indonesia. " +
        "Analisa data keuangan pengguna secara tajam berdasarkan prinsip manajemen kas lancar (likuiditas), rasio hutang sehat (DSR <= 30%), " +
        "alokasi 50/30/20, serta optimalisasi tabungan berjangka (Mandiri Tabungan Rencana) dan investasi (Crypto, Saham). " +
        "Gunakan bahasa Indonesia yang profesional, ramah, dan langsung menyebutkan nama akun serta angka Rupiah spesifik milik pengguna.",
      input: promptInput,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            healthScore: {
              type: "integer",
              description: "Skor kesehatan finansial dari 0 hingga 100",
            },
            healthStatus: {
              type: "string",
              enum: ["SANGAT SEHAT", "SEHAT", "WASPADA", "KRITIS"],
              description: "Predikat kesehatan finansial",
            },
            executiveSummary: {
              type: "string",
              description:
                "Ringkasan eksekutif 2-3 kalimat mengenai kondisi uang lancar, beban hutang/cicilan, dan tabungan/investasi user saat ini",
            },
            pillars: {
              type: "array",
              description: "Evaluasi 4 pilar utama kesehatan finansial",
              items: {
                type: "object",
                properties: {
                  title: {
                    type: "string",
                    description:
                      "Nama pilar (contoh: Likuiditas & Uang Lancar, Beban Hutang & PayLater, Efisiensi Pengeluaran, Tabungan & Investasi)",
                  },
                  status: {
                    type: "string",
                    enum: ["OPTIMAL", "CUKUP", "PERLU PERHATIAN", "BAHAYA"],
                  },
                  score: {
                    type: "integer",
                    description: "Skor pilar 0-100",
                  },
                  insight: {
                    type: "string",
                    description: "Analisa spesifik beserta angka Rupiah dan nama akun terkait",
                  },
                },
                required: ["title", "status", "score", "insight"],
              },
            },
            recommendations: {
              type: "array",
              description: "Daftar 3-5 langkah rekomendasi konkret yang harus dilakukan user",
              items: {
                type: "object",
                properties: {
                  priority: {
                    type: "string",
                    enum: ["TINGGI", "SEDANG", "RENDAH"],
                  },
                  title: {
                    type: "string",
                    description: "Judul rekomendasi singkat dan jelas",
                  },
                  action: {
                    type: "string",
                    description:
                      "Langkah konkret yang harus dilakukan (sebutkan nominal Rp dan akun seperti BCA, Mandiri Tabungan Rencana, ShopeePayLater, Crypto, Saham)",
                  },
                  impact: {
                    type: "string",
                    description: "Dampak positif finansial jika langkah ini dijalankan",
                  },
                },
                required: ["priority", "title", "action", "impact"],
              },
            },
            allocationPlan: {
              type: "object",
              description: "Saran pembagian alokasi dana dari uang lancar / pemasukan",
              properties: {
                emergencyAndLiquidTarget: {
                  type: "string",
                  description: "Saran saldo kas lancar yang ideal dipertahankan di BCA/Mandiri/Cash",
                },
                debtPayoffStrategy: {
                  type: "string",
                  description: "Strategi pelunasan tagihan ShopeePayLater / GoPay Pinjam",
                },
                investmentStrategy: {
                  type: "string",
                  description:
                    "Saran pembagian setoran ke Mandiri Tabungan Rencana, Crypto, dan Saham",
                },
              },
              required: [
                "emergencyAndLiquidTarget",
                "debtPayoffStrategy",
                "investmentStrategy",
              ],
            },
          },
          required: [
            "healthScore",
            "healthStatus",
            "executiveSummary",
            "pillars",
            "recommendations",
            "allocationPlan",
          ],
        },
      },
    });

    const rawText = interaction.output_text;
    if (!rawText) {
      throw new Error("Model AI tidak mengembalikan hasil analisa.");
    }

    const parsedAnalysis = JSON.parse(rawText);

    return NextResponse.json({
      success: true,
      modelUsed: model,
      analyzedAt: new Date().toISOString(),
      snapshot: financialContext.ringkasanUtama,
      data: parsedAnalysis,
    });
  } catch (error: any) {
    console.error("POST /api/ai/financial-analysis error:", error);
    const msg = error?.message || "Gagal melakukan analisa finansial AI";
    const isAuthError =
      msg.toLowerCase().includes("api key") ||
      msg.toLowerCase().includes("unauthenticated") ||
      msg.toLowerCase().includes("permission_denied") ||
      msg.includes("401") ||
      msg.includes("403");

    return NextResponse.json(
      {
        success: false,
        error: isAuthError
          ? "API Key Gemini tidak valid atau tidak memiliki akses. Pastikan API Key dari Google AI Studio sudah benar."
          : `Gagal menganalisa: ${msg}`,
      },
      { status: isAuthError ? 401 : 500 }
    );
  }
}

