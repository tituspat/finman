"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Landmark, Smartphone, Banknote, CreditCard, Repeat, Check, ArrowRight, Sparkles, AlertCircle } from "lucide-react";

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState<number>(1);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Step 1: Asset Wallet
  const [walletType, setWalletType] = useState<string>("BANK");
  const [walletName, setWalletName] = useState<string>("BCA Utama");
  const [walletBalance, setWalletBalance] = useState<string>("5.000.000");

  // Step 2: Credit Account (Optional)
  const [creditType, setCreditType] = useState<string>("CREDIT_CARD");
  const [creditName, setCreditName] = useState<string>("");
  const [creditLimit, setCreditLimit] = useState<string>("");
  const [creditOutstanding, setCreditOutstanding] = useState<string>("");

  // Step 3: Subscription (Optional)
  const [subName, setSubName] = useState<string>("");
  const [subAmount, setSubAmount] = useState<string>("");
  const [subDay, setSubDay] = useState<string>("15");

  const formatNumber = (val: string) => {
    const raw = val.replace(/\D/g, "");
    if (!raw) return "";
    return parseInt(raw, 10).toLocaleString("id-ID");
  };

  const handleStep1Submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: walletName,
          type: walletType,
          initialBalance: walletBalance ? parseFloat(walletBalance.replace(/\D/g, "")) : 0,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Gagal menyimpan akun wallet");
      }
      setStep(2);
    } catch (err: any) {
      console.error(err);
      setError(err?.message || "Gagal menyimpan akun wallet");
    } finally {
      setLoading(false);
    }
  };

  const handleStep2Submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (creditName.trim()) {
      setLoading(true);
      try {
        const res = await fetch("/api/accounts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: creditName,
            type: creditType,
            creditLimit: creditLimit ? parseFloat(creditLimit.replace(/\D/g, "")) : 0,
            initialBalance: creditOutstanding ? parseFloat(creditOutstanding.replace(/\D/g, "")) : 0,
          }),
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json.error || "Gagal menyimpan akun kredit");
        }
      } catch (err: any) {
        console.error(err);
        setError(err?.message || "Gagal menyimpan akun kredit");
        setLoading(false);
        return;
      } finally {
        setLoading(false);
      }
    }
    setStep(3);
  };

  const handleFinish = () => {
    window.location.assign("/");
  };

  return (
    <div className="py-4 space-y-5">
      {error && (
        <div className="flex items-start gap-2 p-3 bg-rose-500/10 border border-rose-500/30 rounded-2xl text-xs text-rose-300">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}
      {/* Step Indicator */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs text-zinc-400">
          <span className="font-semibold text-emerald-400">Langkah {step} dari 3</span>
          <span>{step === 1 ? "Dompet Aset" : step === 2 ? "Akun Kredit" : "Langganan"}</span>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <div className={`h-1.5 rounded-full transition-all ${step >= 1 ? "bg-emerald-500" : "bg-zinc-800"}`} />
          <div className={`h-1.5 rounded-full transition-all ${step >= 2 ? "bg-emerald-500" : "bg-zinc-800"}`} />
          <div className={`h-1.5 rounded-full transition-all ${step >= 3 ? "bg-emerald-500" : "bg-zinc-800"}`} />
        </div>
      </div>

      {/* STEP 1: Akun Aset Pertama */}
      {step === 1 && (
        <form onSubmit={handleStep1Submit} className="space-y-4">
          <div>
            <h2 className="text-xl font-extrabold text-white tracking-tight">Atur Wallet Pertama Anda</h2>
            <p className="text-xs text-zinc-400 mt-1">
              Catat rekening bank, e-wallet, atau uang tunai yang paling sering Anda gunakan sehari-hari.
            </p>
          </div>

          <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-4 space-y-3">
            <label className="text-xs font-semibold text-zinc-300">Pilih Tipe Wallet</label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { val: "BANK", label: "Bank", icon: Landmark },
                { val: "EWALLET", label: "E-Wallet", icon: Smartphone },
                { val: "CASH", label: "Cash", icon: Banknote },
              ].map((item) => {
                const Icon = item.icon;
                const isSelected = walletType === item.val;
                return (
                  <button
                    key={item.val}
                    type="button"
                    onClick={() => setWalletType(item.val)}
                    className={`p-3 rounded-2xl border flex flex-col items-center gap-1 transition-all ${
                      isSelected
                        ? "bg-emerald-500/10 border-emerald-500/50 text-emerald-400 font-bold"
                        : "bg-zinc-950 border-zinc-800 text-zinc-400"
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                    <span className="text-[11px]">{item.label}</span>
                  </button>
                );
              })}
            </div>

            <div>
              <label className="text-xs font-semibold text-zinc-300 block mb-1">Nama Wallet</label>
              <input
                type="text"
                value={walletName}
                onChange={(e) => setWalletName(e.target.value)}
                placeholder="Contoh: BCA Tabungan Utama"
                className="w-full bg-zinc-950 border border-zinc-800 rounded-2xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
                required
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-zinc-300 block mb-1">Saldo Saat Ini</label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-zinc-400">Rp</span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={walletBalance}
                  onChange={(e) => setWalletBalance(formatNumber(e.target.value))}
                  placeholder="0"
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-2xl pl-10 pr-3.5 py-2.5 text-base font-bold text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-sm rounded-2xl shadow-xl flex items-center justify-center gap-2 transition-all"
          >
            <span>Lanjut ke Langkah 2</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      )}

      {/* STEP 2: Akun Kredit (Opsional) */}
      {step === 2 && (
        <form onSubmit={handleStep2Submit} className="space-y-4">
          <div>
            <h2 className="text-xl font-extrabold text-white tracking-tight">Punya Kartu Kredit / PayLater?</h2>
            <p className="text-xs text-zinc-400 mt-1">
              Langkah ini opsional. Jika punya, FinMan akan membantu memantau limit dan jatuh tempo tagihan Anda.
            </p>
          </div>

          <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-4 space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setCreditType("CREDIT_CARD")}
                className={`p-3 rounded-2xl border flex items-center justify-center gap-2 text-xs font-semibold ${
                  creditType === "CREDIT_CARD"
                    ? "bg-rose-500/10 border-rose-500/50 text-rose-400"
                    : "bg-zinc-950 border-zinc-800 text-zinc-400"
                }`}
              >
                <CreditCard className="w-4 h-4" />
                <span>Kartu Kredit</span>
              </button>
              <button
                type="button"
                onClick={() => setCreditType("PAYLATER")}
                className={`p-3 rounded-2xl border flex items-center justify-center gap-2 text-xs font-semibold ${
                  creditType === "PAYLATER"
                    ? "bg-rose-500/10 border-rose-500/50 text-rose-400"
                    : "bg-zinc-950 border-zinc-800 text-zinc-400"
                }`}
              >
                <Smartphone className="w-4 h-4" />
                <span>PayLater</span>
              </button>
            </div>

            <div>
              <label className="text-xs font-semibold text-zinc-300 block mb-1">Nama Akun Kredit</label>
              <input
                type="text"
                value={creditName}
                onChange={(e) => setCreditName(e.target.value)}
                placeholder="Contoh: Mandiri Platinum / SPayLater"
                className="w-full bg-zinc-950 border border-zinc-800 rounded-2xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-rose-500"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-zinc-300 block mb-1">Limit Kredit</label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-zinc-400">Rp</span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={creditLimit}
                  onChange={(e) => setCreditLimit(formatNumber(e.target.value))}
                  placeholder="0"
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-2xl pl-10 pr-3.5 py-2.5 text-sm font-bold text-white focus:outline-none focus:border-rose-500"
                />
              </div>
            </div>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setStep(3)}
              className="w-1/2 py-3.5 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 font-semibold text-xs rounded-2xl border border-zinc-800"
            >
              Lewati Langkah Ini
            </button>
            <button
              type="submit"
              disabled={loading}
              className="w-1/2 py-3.5 bg-rose-500 hover:bg-rose-400 text-white font-bold text-xs rounded-2xl shadow-xl flex items-center justify-center gap-1.5"
            >
              <span>Simpan & Lanjut</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </form>
      )}

      {/* STEP 3: Selesai / Siap Digunakan */}
      {step === 3 && (
        <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6 text-center space-y-4 shadow-xl">
          <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center justify-center mx-auto">
            <Sparkles className="w-7 h-7" />
          </div>

          <div>
            <h2 className="text-xl font-extrabold text-white tracking-tight">FinMan Siap Digunakan!</h2>
            <p className="text-xs text-zinc-400 mt-1">
              Pengaturan dasar telah selesai. Anda dapat langsung mencatat transaksi, menambah cicilan, atau memasang langganan kapan saja.
            </p>
          </div>

          <button
            type="button"
            onClick={handleFinish}
            className="w-full py-3.5 bg-emerald-500 hover:bg-emerald-400 text-black font-extrabold text-sm rounded-2xl shadow-xl flex items-center justify-center gap-2 transition-all"
          >
            <span>Masuk ke Dashboard</span>
            <Check className="w-4 h-4 stroke-[2.5]" />
          </button>
        </div>
      )}
    </div>
  );
}

