"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Landmark, Smartphone, Banknote, CreditCard, ShieldAlert, Check, PiggyBank, TrendingUp, Coins } from "lucide-react";
import Link from "next/link";
import CustomSelect from "@/components/ui/CustomSelect";

export default function NewAccountPage() {
  const router = useRouter();
  const [accountCategory, setAccountCategory] = useState<"ASSET" | "INVESTMENT" | "LIABILITY">("ASSET");

  // Form states
  const [type, setType] = useState<string>("BANK");
  const [investmentSubType, setInvestmentSubType] = useState<"SAVINGS" | "CRYPTO" | "STOCK">("SAVINGS");
  const [name, setName] = useState<string>("");
  const [institution, setInstitution] = useState<string>("");
  const [initialBalance, setInitialBalance] = useState<string>("");
  const [creditLimit, setCreditLimit] = useState<string>("");
  const [statementDay, setStatementDay] = useState<string>("10");
  const [dueDay, setDueDay] = useState<string>("25");
  const [dueReminderDays, setDueReminderDays] = useState<string>("3");
  const [color, setColor] = useState<string>("#10b981");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Preset Institutions
  const bankPresets = ["BCA", "Mandiri", "SeaBank", "BNI", "BRI", "Bank Jago", "Jenius", "CIMB Niaga"];
  const ewalletPresets = ["GoPay", "ShopeePay", "LinkAja", "OVO", "DANA"];
  const investmentPresets = ["Mandiri Tabungan Rencana", "Crypto", "Saham", "Reksadana Bibit", "Deposito"];
  const creditPresets = ["GoPay Pinjam", "ShopeePayLater", "BCA Visa", "Mandiri Platinum", "Kredivo"];

  const handleCategorySwitch = (cat: "ASSET" | "INVESTMENT" | "LIABILITY") => {
    setAccountCategory(cat);
    if (cat === "ASSET") {
      setType("BANK");
      setColor("#10b981");
    } else if (cat === "INVESTMENT") {
      setType("BANK");
      setInvestmentSubType("SAVINGS");
      setColor("#f59e0b");
    } else {
      setType("CREDIT_CARD");
      setColor("#f43f5e");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError("Nama akun wajib diisi");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const payload: any = {
        name: name.trim(),
        type: accountCategory === "INVESTMENT" ? (investmentSubType === "SAVINGS" ? "BANK" : "EWALLET") : type,
        institution:
          institution ||
          (accountCategory === "INVESTMENT"
            ? investmentSubType === "SAVINGS"
              ? "Tabungan Berjangka"
              : investmentSubType === "CRYPTO"
              ? "Investasi Crypto"
              : "Investasi Saham"
            : null),
        initialBalance: initialBalance ? parseFloat(initialBalance.replace(/\D/g, "")) : 0,
        includeInNetWorth: accountCategory !== "INVESTMENT",
        icon:
          accountCategory === "INVESTMENT"
            ? investmentSubType === "SAVINGS"
              ? "PiggyBank"
              : investmentSubType === "CRYPTO"
              ? "Coins"
              : "TrendingUp"
            : null,
        color,
      };

      if (accountCategory === "LIABILITY") {
        payload.creditLimit = creditLimit ? parseFloat(creditLimit.replace(/\D/g, "")) : 0;
        payload.statementDay = statementDay ? parseInt(statementDay, 10) : null;
        payload.dueDay = dueDay ? parseInt(dueDay, 10) : null;
        payload.dueReminderDays = dueReminderDays ? parseInt(dueReminderDays, 10) : 3;
      }

      const res = await fetch("/api/accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const rawText = await res.text();
      let json: any = null;
      try {
        json = JSON.parse(rawText);
      } catch {
        throw new Error(`Server mengembalikan respons non-JSON (HTTP ${res.status}): ${rawText.slice(0, 140)}`);
      }
      if (!res.ok || !json.success) {
        throw new Error(json.error || `Gagal membuat akun (HTTP ${res.status})`);
      }

      // Gunakan navigasi penuh agar daftar akun di /accounts selalu 100% fresh dari database
      window.location.assign("/accounts");
    } catch (err: any) {
      setError(err?.message || "Terjadi kesalahan");
    } finally {
      setLoading(false);
    }
  };

  const formatNumberInput = (val: string) => {
    const raw = val.replace(/\D/g, "");
    if (!raw) return "";
    return parseInt(raw, 10).toLocaleString("id-ID");
  };

  return (
    <div className="space-y-4 pb-24">
      {/* Top Bar */}
      <div className="flex items-center gap-3">
        <Link
          href="/accounts"
          className="p-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white"
        >
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div>
          <h1 className="text-xl font-extrabold text-white tracking-tight">Tambah Akun Baru</h1>
          <p className="text-xs text-zinc-400">Dompet Tunai, Rekening, atau Akun Kredit</p>
        </div>
      </div>

      {/* Category Toggle: Aset Lancar vs Tabungan/Investasi vs Kredit */}
      <div className="grid grid-cols-3 gap-1.5 bg-zinc-900 p-1 rounded-2xl border border-zinc-800">
        <button
          type="button"
          onClick={() => handleCategorySwitch("ASSET")}
          className={`py-2 text-[11px] font-bold rounded-xl transition-all ${
            accountCategory === "ASSET"
              ? "bg-emerald-500 text-black shadow-lg"
              : "text-zinc-400 hover:text-zinc-200"
          }`}
        >
          Aset Lancar
        </button>
        <button
          type="button"
          onClick={() => handleCategorySwitch("INVESTMENT")}
          className={`py-2 text-[11px] font-bold rounded-xl transition-all ${
            accountCategory === "INVESTMENT"
              ? "bg-amber-500 text-black shadow-lg"
              : "text-zinc-400 hover:text-zinc-200"
          }`}
        >
          Tabungan / Investasi
        </button>
        <button
          type="button"
          onClick={() => handleCategorySwitch("LIABILITY")}
          className={`py-2 text-[11px] font-bold rounded-xl transition-all ${
            accountCategory === "LIABILITY"
              ? "bg-rose-500 text-white shadow-lg"
              : "text-zinc-400 hover:text-zinc-200"
          }`}
        >
          Kredit / Hutang
        </button>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-3 bg-rose-500/10 border border-rose-500/20 text-rose-400 rounded-2xl text-xs">
          <ShieldAlert className="w-4 h-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Type Selector */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-4 space-y-3">
          <label className="text-xs font-semibold text-zinc-300">Tipe Akun</label>

          {accountCategory === "ASSET" ? (
            <div className="grid grid-cols-3 gap-2">
              {[
                { val: "BANK", label: "Bank", icon: Landmark },
                { val: "EWALLET", label: "E-Wallet", icon: Smartphone },
                { val: "CASH", label: "Cash / Tunai", icon: Banknote },
              ].map((item) => {
                const Icon = item.icon;
                const isSelected = type === item.val;
                return (
                  <button
                    key={item.val}
                    type="button"
                    onClick={() => setType(item.val)}
                    className={`flex flex-col items-center justify-center p-3 rounded-2xl border transition-all ${
                      isSelected
                        ? "bg-emerald-500/10 border-emerald-500/50 text-emerald-400 font-bold"
                        : "bg-zinc-950/60 border-zinc-800/80 text-zinc-400 hover:border-zinc-700"
                    }`}
                  >
                    <Icon className="w-5 h-5 mb-1" />
                    <span className="text-[11px]">{item.label}</span>
                  </button>
                );
              })}
            </div>
          ) : accountCategory === "INVESTMENT" ? (
            <div className="space-y-2">
              <div className="grid grid-cols-3 gap-2">
                {[
                  { val: "SAVINGS", label: "Tabungan Rencana", icon: PiggyBank },
                  { val: "CRYPTO", label: "Crypto", icon: Coins },
                  { val: "STOCK", label: "Saham / RDN", icon: TrendingUp },
                ].map((item) => {
                  const Icon = item.icon;
                  const isSelected = investmentSubType === item.val;
                  return (
                    <button
                      key={item.val}
                      type="button"
                      onClick={() => setInvestmentSubType(item.val as any)}
                      className={`flex flex-col items-center justify-center p-3 rounded-2xl border transition-all ${
                        isSelected
                          ? "bg-amber-500/10 border-amber-500/50 text-amber-400 font-bold"
                          : "bg-zinc-950/60 border-zinc-800/80 text-zinc-400 hover:border-zinc-700"
                      }`}
                    >
                      <Icon className="w-5 h-5 mb-1" />
                      <span className="text-[11px] text-center">{item.label}</span>
                    </button>
                  );
                })}
              </div>
              <p className="text-[10px] text-amber-400/90 bg-amber-500/10 border border-amber-500/20 rounded-xl px-3 py-2">
                Akun ini otomatis dikecualikan dari <strong>Kekayaan Bersih (Uang Lancar)</strong> di Dashboard.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2">
              {[
                { val: "CREDIT_CARD", label: "Kartu Kredit", icon: CreditCard },
                { val: "PAYLATER", label: "PayLater", icon: Smartphone },
                { val: "LOAN", label: "Pinjaman", icon: Landmark },
              ].map((item) => {
                const Icon = item.icon;
                const isSelected = type === item.val;
                return (
                  <button
                    key={item.val}
                    type="button"
                    onClick={() => setType(item.val)}
                    className={`flex flex-col items-center justify-center p-3 rounded-2xl border transition-all ${
                      isSelected
                        ? "bg-rose-500/10 border-rose-500/50 text-rose-400 font-bold"
                        : "bg-zinc-950/60 border-zinc-800/80 text-zinc-400 hover:border-zinc-700"
                    }`}
                  >
                    <Icon className="w-5 h-5 mb-1" />
                    <span className="text-[11px]">{item.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Name & Preset Selector */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-4 space-y-3">
          <div>
            <label className="text-xs font-semibold text-zinc-300 block mb-1">Nama Akun</label>
            <input
              type="text"
              placeholder={
                accountCategory === "ASSET"
                  ? "Contoh: BCA Tabungan Utama"
                  : accountCategory === "INVESTMENT"
                  ? "Contoh: Mandiri Tabungan Rencana / Crypto / Saham"
                  : "Contoh: GoPay Pinjam"
              }
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-zinc-950 border border-zinc-800 rounded-2xl px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500 transition-colors"
              required
            />
          </div>

          {/* Quick Presets */}
          <div>
            <label className="text-[11px] text-zinc-400 block mb-1.5">Pilih Preset Institusi:</label>
            <div className="flex flex-wrap gap-1.5">
              {(accountCategory === "ASSET"
                ? type === "BANK"
                  ? bankPresets
                  : type === "EWALLET"
                  ? ewalletPresets
                  : ["Dompet", "Brankas"]
                : accountCategory === "INVESTMENT"
                ? investmentPresets
                : creditPresets
              ).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setInstitution(preset);
                    if (!name) setName(preset);
                  }}
                  className={`text-[11px] px-2.5 py-1 rounded-xl border transition-colors ${
                    institution === preset
                      ? "bg-zinc-800 text-white border-zinc-600 font-semibold"
                      : "bg-zinc-950 text-zinc-400 border-zinc-800/80 hover:text-zinc-200"
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Balance & Limit Fields */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-4 space-y-3">
          {accountCategory !== "LIABILITY" ? (
            <div>
              <label className="text-xs font-semibold text-zinc-300 block mb-1">Saldo Awal</label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-zinc-400">Rp</span>
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="0"
                  value={initialBalance}
                  onChange={(e) => setInitialBalance(formatNumberInput(e.target.value))}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-2xl pl-10 pr-3.5 py-2.5 text-base font-bold text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <p className="text-[10px] text-zinc-500 mt-1">Saldo saat ini di dompet atau rekening Anda</p>
            </div>
          ) : (
            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-zinc-300 block mb-1">Limit Kredit</label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-zinc-400">Rp</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="Contoh: 10.000.000"
                    value={creditLimit}
                    onChange={(e) => setCreditLimit(formatNumberInput(e.target.value))}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-2xl pl-10 pr-3.5 py-2.5 text-base font-bold text-white placeholder-zinc-500 focus:outline-none focus:border-rose-500"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-zinc-300 block mb-1">Tagihan Saat Ini (Outstanding)</label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-zinc-400">Rp</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="0"
                    value={initialBalance}
                    onChange={(e) => setInitialBalance(formatNumberInput(e.target.value))}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-2xl pl-10 pr-3.5 py-2.5 text-base font-bold text-rose-400 placeholder-zinc-500 focus:outline-none focus:border-rose-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <div>
                  <label className="text-[11px] text-zinc-400 block mb-1">Tgl Cetak Tagihan</label>
                  <CustomSelect
                    size="sm"
                    accent="rose"
                    value={statementDay}
                    onChange={setStatementDay}
                    searchPlaceholder="Cari tanggal..."
                    options={Array.from({ length: 31 }, (_, i) => i + 1).map((d) => ({
                      value: String(d),
                      label: `Tanggal ${d}`,
                    }))}
                  />
                </div>

                <div>
                  <label className="text-[11px] text-zinc-400 block mb-1">Tgl Jatuh Tempo</label>
                  <CustomSelect
                    size="sm"
                    accent="rose"
                    value={dueDay}
                    onChange={setDueDay}
                    searchPlaceholder="Cari tanggal..."
                    options={Array.from({ length: 31 }, (_, i) => i + 1).map((d) => ({
                      value: String(d),
                      label: `Tanggal ${d}`,
                    }))}
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Submit Button */}
        <button
          type="submit"
          disabled={loading}
          className={`w-full py-3.5 rounded-2xl font-bold text-sm transition-all shadow-xl flex items-center justify-center gap-2 ${
            accountCategory === "ASSET"
              ? "bg-emerald-500 hover:bg-emerald-400 text-black"
              : accountCategory === "INVESTMENT"
              ? "bg-amber-500 hover:bg-amber-400 text-black"
              : "bg-rose-500 hover:bg-rose-400 text-white"
          } ${loading ? "opacity-50 cursor-not-allowed" : ""}`}
        >
          {loading ? (
            <span>Menyimpan...</span>
          ) : (
            <>
              <Check className="w-4 h-4 stroke-[2.5]" />
              <span>Simpan Akun</span>
            </>
          )}
        </button>
      </form>
    </div>
  );
}

