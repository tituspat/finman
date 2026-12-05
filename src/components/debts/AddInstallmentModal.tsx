"use client";

import React, { useState } from "react";
import { X, Check, Layers, AlertCircle } from "lucide-react";
import { formatIDR } from "@/lib/utils";

interface AccountOption {
  id: string;
  name: string;
  type: string;
  accountClass: "ASSET" | "LIABILITY";
}

interface CategoryOption {
  id: string;
  name: string;
  kind: "INCOME" | "EXPENSE";
}

interface AddInstallmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  creditAccounts: AccountOption[];
  categories: CategoryOption[];
}

export default function AddInstallmentModal({
  isOpen,
  onClose,
  onSuccess,
  creditAccounts,
  categories,
}: AddInstallmentModalProps) {
  const [name, setName] = useState("");
  const [accountId, setAccountId] = useState(creditAccounts[0]?.id || "");
  const [categoryId, setCategoryId] = useState("");
  const [principalInput, setPrincipalInput] = useState("");
  const [tenorMonths, setTenorMonths] = useState(12);
  const [monthlyFeeInput, setMonthlyFeeInput] = useState("");
  const [currentTenor, setCurrentTenor] = useState(1);
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const rawPrincipal = parseInt(principalInput.replace(/\D/g, ""), 10) || 0;
  const rawFee = parseInt(monthlyFeeInput.replace(/\D/g, ""), 10) || 0;
  const calculatedMonthly = tenorMonths > 0 ? Math.round(rawPrincipal / tenorMonths) + rawFee : 0;

  const handlePrincipalChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/\D/g, "");
    setPrincipalInput(raw ? parseInt(raw, 10).toLocaleString("id-ID") : "");
  };

  const handleFeeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/\D/g, "");
    setMonthlyFeeInput(raw ? parseInt(raw, 10).toLocaleString("id-ID") : "");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError("Nama barang / cicilan wajib diisi");
      return;
    }
    if (rawPrincipal <= 0) {
      setError("Total pokok cicilan harus lebih dari 0");
      return;
    }
    if (!accountId) {
      setError("Pilih akun kartu kredit / PayLater");
      return;
    }
    if (!categoryId) {
      setError("Pilih kategori pengeluaran");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/installments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          accountId,
          categoryId,
          totalPrincipal: rawPrincipal,
          tenorMonths,
          monthlyFee: rawFee,
          currentTenor,
          note: note.trim() || undefined,
        }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Gagal membuat cicilan");
      }

      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err?.message || "Terjadi kesalahan");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-t-3xl sm:rounded-3xl p-5 space-y-4 max-h-[92vh] overflow-y-auto no-scrollbar shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-800/80 pb-3">
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-xl bg-amber-500/10 text-amber-400">
              <Layers className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-base font-extrabold text-white">Tambah Cicilan Baru</h2>
              <p className="text-xs text-zinc-400">Kunci limit kredit & pantau tenor angsuran</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="flex items-center gap-2 p-3 bg-rose-500/10 border border-rose-500/20 text-rose-400 rounded-2xl text-xs">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="bg-zinc-950/80 border border-zinc-800/80 rounded-2xl p-3.5 space-y-3">
            <div>
              <label className="text-xs font-semibold text-zinc-300 block mb-1">Nama Pembelian / Barang</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Contoh: iPhone 15, Laptop ASUS, Kulkas 2 Pintu"
                className="w-full bg-zinc-900 border border-zinc-700/80 rounded-xl px-3 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-amber-500"
                required
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-zinc-300 block mb-1">Akun Kredit / PayLater</label>
              <select
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                className="w-full bg-zinc-900 border border-zinc-700/80 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
                required
              >
                <option value="">-- Pilih Akun Kredit --</option>
                {creditAccounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({a.type})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-zinc-300 block mb-1">Kategori</label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full bg-zinc-900 border border-zinc-700/80 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
                required
              >
                <option value="">-- Pilih Kategori --</option>
                {categories
                  .filter((c) => c.kind === "EXPENSE")
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </select>
            </div>
          </div>

          {/* Nominal Pokok & Tenor */}
          <div className="bg-zinc-950/80 border border-zinc-800/80 rounded-2xl p-3.5 space-y-3">
            <div>
              <label className="text-xs font-semibold text-zinc-300 block mb-1">Total Pokok Cicilan</label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-zinc-400">Rp</span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={principalInput}
                  onChange={handlePrincipalChange}
                  placeholder="0"
                  className="w-full bg-zinc-900 border border-zinc-700/80 rounded-xl pl-9 pr-3 py-2 text-sm font-bold text-white placeholder-zinc-500 focus:outline-none focus:border-amber-500"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-xs font-semibold text-zinc-300 block mb-1">Tenor (Bulan)</label>
                <select
                  value={tenorMonths}
                  onChange={(e) => setTenorMonths(parseInt(e.target.value, 10))}
                  className="w-full bg-zinc-900 border border-zinc-700/80 rounded-xl px-2.5 py-2 text-xs text-white focus:outline-none"
                >
                  {[3, 6, 9, 12, 18, 24, 36].map((m) => (
                    <option key={m} value={m}>
                      {m} Bulan
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-zinc-300 block mb-1">Sudah Berjalan (Bulan Ke)</label>
                <input
                  type="number"
                  min={1}
                  max={tenorMonths}
                  value={currentTenor}
                  onChange={(e) => setCurrentTenor(parseInt(e.target.value, 10) || 1)}
                  className="w-full bg-zinc-900 border border-zinc-700/80 rounded-xl px-2.5 py-2 text-xs text-white focus:outline-none"
                />
              </div>
            </div>

            {/* Calculated Monthly Amount Badge */}
            <div className="p-3 bg-zinc-900 rounded-xl border border-zinc-800 flex justify-between items-center text-xs">
              <span className="text-zinc-400">Estimasi Angsuran / Bulan:</span>
              <span className="font-bold text-amber-400">{formatIDR(calculatedMonthly)}</span>
            </div>
          </div>

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="flex-1 py-3 bg-zinc-800 hover:bg-zinc-750 text-zinc-300 font-semibold text-xs rounded-xl"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 py-3 bg-amber-500 hover:bg-amber-400 text-black font-bold text-xs rounded-xl shadow-lg transition-all flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              {loading ? (
                <span>Menyimpan...</span>
              ) : (
                <>
                  <Check className="w-4 h-4 stroke-[2.5]" />
                  <span>Simpan Cicilan</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

