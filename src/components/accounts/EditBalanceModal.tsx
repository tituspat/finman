"use client";

import React, { useState, useEffect } from "react";
import { X, ArrowDownRight, ArrowUpRight, SlidersHorizontal, Check, AlertCircle } from "lucide-react";
import { formatIDR } from "@/lib/utils";
import CustomSelect from "@/components/ui/CustomSelect";

export interface AccountData {
  id: string;
  name: string;
  type: string;
  accountClass: "ASSET" | "LIABILITY";
  currentBalance: number | string | bigint;
  institution?: string | null;
  includeInNetWorth?: boolean;
  creditLimit?: number | string | bigint | null;
  statementDay?: number | null;
  dueDay?: number | null;
  dueReminderDays?: number | null;
  icon?: string | null;
  color?: string | null;
}

export interface CategoryData {
  id: string;
  name: string;
  kind: "INCOME" | "EXPENSE";
  icon?: string | null;
  color?: string | null;
}

interface EditBalanceModalProps {
  isOpen: boolean;
  onClose: () => void;
  account: AccountData | null;
  categories?: CategoryData[];
  onSuccess: () => void;
}

export default function EditBalanceModal({
  isOpen,
  onClose,
  account,
  categories: initialCategories = [],
  onSuccess,
}: EditBalanceModalProps) {
  const [categories, setCategories] = useState<CategoryData[]>(initialCategories);
  const [newBalanceInput, setNewBalanceInput] = useState<string>("");
  const [recordAs, setRecordAs] = useState<"EXPENSE" | "INCOME" | "ADJUSTMENT">("ADJUSTMENT");
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>("");
  const [note, setNote] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const isLiability = account?.accountClass === "LIABILITY";

  // Current balance value (number)
  const currentVal = account
    ? isLiability
      ? Math.abs(Number(account.currentBalance))
      : Number(account.currentBalance)
    : 0;

  // New balance value parsed from user input
  const newVal = newBalanceInput ? parseInt(newBalanceInput.replace(/\D/g, ""), 10) || 0 : 0;

  // Calculate difference
  // For ASSET: positive diff means balance increased, negative means decreased.
  // For LIABILITY: if new tagihan > old tagihan, debt increased (diff is negative in net worth/cash terms).
  const diff = isLiability ? currentVal - newVal : newVal - currentVal;
  const absDiff = Math.abs(diff);
  const isIncrease = diff > 0;
  const isDecrease = diff < 0;

  // Initialize input when modal opens or account changes
  useEffect(() => {
    if (account && isOpen) {
      setNewBalanceInput(currentVal > 0 ? currentVal.toLocaleString("id-ID") : "0");
      setRecordAs("ADJUSTMENT");
      setSelectedCategoryId("");
      setNote("");
      setError(null);

      // Load categories if not provided
      if (initialCategories.length === 0) {
        fetch("/api/categories")
          .then((res) => res.json())
          .then((json) => {
            if (json.success && Array.isArray(json.data)) {
              setCategories(json.data);
            }
          })
          .catch((err) => console.error("Error loading categories:", err));
      }
    }
  }, [account, isOpen]);

  // Adjust default recordAs option when diff direction changes
  useEffect(() => {
    if (isDecrease) {
      if (recordAs !== "EXPENSE" && recordAs !== "ADJUSTMENT") {
        setRecordAs("EXPENSE");
      }
    } else if (isIncrease) {
      if (recordAs !== "INCOME" && recordAs !== "ADJUSTMENT") {
        setRecordAs("INCOME");
      }
    } else {
      setRecordAs("ADJUSTMENT");
    }
  }, [diff, isDecrease, isIncrease]);

  if (!isOpen || !account) return null;

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/\D/g, "");
    if (!raw) {
      setNewBalanceInput("");
      return;
    }
    const val = parseInt(raw, 10);
    setNewBalanceInput(val.toLocaleString("id-ID"));
  };

  const filteredCategories = categories.filter((c) =>
    isDecrease ? c.kind === "EXPENSE" : isIncrease ? c.kind === "INCOME" : false
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newBalanceInput === "") {
      setError("Nominal saldo baru wajib diisi");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      // If liability: user enters tagihan (positive), so DB balance is -newVal
      const payloadBalance = isLiability ? -newVal : newVal;

      const payload = {
        newBalance: payloadBalance,
        recordAs,
        categoryId: (recordAs === "EXPENSE" || recordAs === "INCOME") ? selectedCategoryId || null : null,
        note: note.trim() || undefined,
      };

      const res = await fetch(`/api/accounts/${account.id}/adjust`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Gagal memperbarui saldo akun");
      }

      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err?.message || "Terjadi kesalahan saat menyimpan perubahan saldo");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget && !loading) onClose();
      }}
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200"
    >
      <div className="w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-t-3xl sm:rounded-3xl flex flex-col max-h-[88dvh] shadow-2xl overflow-hidden">
        {/* Mobile drag handle */}
        <div className="flex justify-center pt-2.5 pb-1 sm:hidden shrink-0">
          <span className="w-10 h-1 rounded-full bg-zinc-700" />
        </div>

        {/* Sticky Header */}
        <div className="flex items-center justify-between border-b border-zinc-800/80 px-5 pt-2 sm:pt-5 pb-3 shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-xl bg-zinc-800 text-emerald-400">
                <SlidersHorizontal className="w-4 h-4" />
              </span>
              <h2 className="text-base font-extrabold text-white tracking-tight">Sesuaikan Saldo</h2>
            </div>
            <p className="text-xs text-zinc-400 mt-0.5">
              {account.name} {account.institution ? `(${account.institution})` : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal"
            className="p-1.5 rounded-xl text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto no-scrollbar px-5 pt-4 space-y-4">

        {error && (
          <div className="flex items-center gap-2 p-3 bg-rose-500/10 border border-rose-500/20 text-rose-400 rounded-2xl text-xs">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Current Balance & New Balance Inputs */}
          <div className="bg-zinc-950/80 border border-zinc-800/80 rounded-2xl p-3.5 space-y-3">
            <div className="flex justify-between items-center text-xs">
              <span className="text-zinc-400 font-medium">
                {isLiability ? "Tagihan Saat Ini:" : "Saldo Saat Ini:"}
              </span>
              <span className="font-bold text-zinc-200">{formatIDR(currentVal)}</span>
            </div>

            <div>
              <label className="text-xs font-semibold text-zinc-300 block mb-1">
                {isLiability ? "Tagihan Baru (Outstanding)" : "Saldo Baru Akun"}
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-zinc-400">Rp</span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={newBalanceInput}
                  onChange={handleInputChange}
                  placeholder="0"
                  className="w-full bg-zinc-900 border border-zinc-700/80 rounded-xl pl-10 pr-3.5 py-2.5 text-base font-bold text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500 transition-colors"
                  autoFocus
                />
              </div>
            </div>

            {/* Difference Indicator */}
            <div className="pt-2 border-t border-zinc-800/60 flex items-center justify-between text-xs">
              <span className="text-zinc-400">Selisih Perubahan:</span>
              {diff === 0 ? (
                <span className="text-zinc-400 font-semibold">Tidak ada perubahan (Rp 0)</span>
              ) : isIncrease ? (
                <span className="flex items-center gap-1 font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-0.5 rounded-lg">
                  <ArrowUpRight className="w-3.5 h-3.5" />
                  +{formatIDR(absDiff)} ({isLiability ? "Tagihan Berkurang" : "Saldo Bertambah"})
                </span>
              ) : (
                <span className="flex items-center gap-1 font-bold text-rose-400 bg-rose-500/10 border border-rose-500/20 px-2.5 py-0.5 rounded-lg">
                  <ArrowDownRight className="w-3.5 h-3.5" />
                  -{formatIDR(absDiff)} ({isLiability ? "Tagihan Bertambah" : "Saldo Berkurang"})
                </span>
              )}
            </div>
          </div>

          {/* Action Choice: How to treat the difference */}
          {diff !== 0 && (
            <div className="space-y-2">
              <label className="text-xs font-semibold text-zinc-300 block">
                Pilih Cara Pencatatan Selisih:
              </label>

              {isDecrease ? (
                /* Saldo Berkurang (Pengeluaran vs Penyesuaian) */
                <div className="space-y-2">
                  <label
                    onClick={() => setRecordAs("EXPENSE")}
                    className={`flex items-start gap-3 p-3 rounded-2xl border cursor-pointer transition-all ${
                      recordAs === "EXPENSE"
                        ? "bg-rose-500/10 border-rose-500/60 text-white"
                        : "bg-zinc-950/60 border-zinc-800/80 text-zinc-400 hover:border-zinc-700"
                    }`}
                  >
                    <input
                      type="radio"
                      name="recordAs"
                      checked={recordAs === "EXPENSE"}
                      onChange={() => setRecordAs("EXPENSE")}
                      className="mt-1 accent-rose-500"
                    />
                    <div className="text-xs flex-1">
                      <p className="font-bold text-rose-400">Catat sebagai Pengeluaran</p>
                      <p className="text-[11px] text-zinc-400 mt-0.5 leading-relaxed">
                        Masuk ke riwayat & laporan belanja/biaya bulanan (misal: jajan atau belanja yang lupa dicatat).
                      </p>
                    </div>
                  </label>

                  <label
                    onClick={() => setRecordAs("ADJUSTMENT")}
                    className={`flex items-start gap-3 p-3 rounded-2xl border cursor-pointer transition-all ${
                      recordAs === "ADJUSTMENT"
                        ? "bg-blue-500/10 border-blue-500/60 text-white"
                        : "bg-zinc-950/60 border-zinc-800/80 text-zinc-400 hover:border-zinc-700"
                    }`}
                  >
                    <input
                      type="radio"
                      name="recordAs"
                      checked={recordAs === "ADJUSTMENT"}
                      onChange={() => setRecordAs("ADJUSTMENT")}
                      className="mt-1 accent-blue-500"
                    />
                    <div className="text-xs flex-1">
                      <p className="font-bold text-blue-400">Penyesuaian Saldo / Mutasi Murni</p>
                      <p className="text-[11px] text-zinc-400 mt-0.5 leading-relaxed">
                        Hanya rekonsiliasi nilai saldo. Tidak dimasukkan ke pos pengeluaran bulanan.
                      </p>
                    </div>
                  </label>
                </div>
              ) : (
                /* Saldo Bertambah (Pemasukan vs Penyesuaian) */
                <div className="space-y-2">
                  <label
                    onClick={() => setRecordAs("INCOME")}
                    className={`flex items-start gap-3 p-3 rounded-2xl border cursor-pointer transition-all ${
                      recordAs === "INCOME"
                        ? "bg-emerald-500/10 border-emerald-500/60 text-white"
                        : "bg-zinc-950/60 border-zinc-800/80 text-zinc-400 hover:border-zinc-700"
                    }`}
                  >
                    <input
                      type="radio"
                      name="recordAs"
                      checked={recordAs === "INCOME"}
                      onChange={() => setRecordAs("INCOME")}
                      className="mt-1 accent-emerald-500"
                    />
                    <div className="text-xs flex-1">
                      <p className="font-bold text-emerald-400">Catat sebagai Pemasukan</p>
                      <p className="text-[11px] text-zinc-400 mt-0.5 leading-relaxed">
                        Masuk ke riwayat & laporan pendapatan bulanan (misal: dapat cashback, bunga, atau transfer masuk).
                      </p>
                    </div>
                  </label>

                  <label
                    onClick={() => setRecordAs("ADJUSTMENT")}
                    className={`flex items-start gap-3 p-3 rounded-2xl border cursor-pointer transition-all ${
                      recordAs === "ADJUSTMENT"
                        ? "bg-blue-500/10 border-blue-500/60 text-white"
                        : "bg-zinc-950/60 border-zinc-800/80 text-zinc-400 hover:border-zinc-700"
                    }`}
                  >
                    <input
                      type="radio"
                      name="recordAs"
                      checked={recordAs === "ADJUSTMENT"}
                      onChange={() => setRecordAs("ADJUSTMENT")}
                      className="mt-1 accent-blue-500"
                    />
                    <div className="text-xs flex-1">
                      <p className="font-bold text-blue-400">Penyesuaian Saldo / Mutasi Murni</p>
                      <p className="text-[11px] text-zinc-400 mt-0.5 leading-relaxed">
                        Hanya rekonsiliasi nilai saldo. Tidak dimasukkan ke pos pendapatan bulanan.
                      </p>
                    </div>
                  </label>
                </div>
              )}
            </div>
          )}

          {/* Category Selector (If recorded as EXPENSE or INCOME) */}
          {diff !== 0 && (recordAs === "EXPENSE" || recordAs === "INCOME") && (
            <div className="bg-zinc-950/80 border border-zinc-800/80 rounded-2xl p-3.5 space-y-2">
              <label className="text-xs font-semibold text-zinc-300 block">
                Kategori {recordAs === "EXPENSE" ? "Pengeluaran" : "Pemasukan"}
              </label>
              <CustomSelect
                value={selectedCategoryId}
                onChange={setSelectedCategoryId}
                placeholder="Pilih Kategori (Opsional)"
                accent={recordAs === "INCOME" ? "emerald" : "rose"}
                searchPlaceholder="Cari kategori..."
                options={[
                  { value: "", label: "Tanpa Kategori (Opsional)" },
                  ...filteredCategories.map((c) => ({
                    value: c.id,
                    label: c.name,
                    dotColor: c.color || (recordAs === "INCOME" ? "#10b981" : "#f97316"),
                  })),
                ]}
              />
            </div>
          )}

          {/* Note Input */}
          <div className="bg-zinc-950/80 border border-zinc-800/80 rounded-2xl p-3.5 space-y-1">
            <label className="text-xs font-semibold text-zinc-300 block">Catatan Tambahan (Opsional)</label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={
                recordAs === "EXPENSE"
                  ? "Contoh: Koreksi jajan / makan siang terlewat"
                  : recordAs === "INCOME"
                  ? "Contoh: Koreksi transfer masuk"
                  : "Contoh: Rekonsiliasi fisik dompet"
              }
              className="w-full bg-zinc-900 border border-zinc-700/80 rounded-xl px-3 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500"
            />
          </div>

          {/* Sticky Action Buttons */}
          <div className="sticky bottom-0 -mx-5 px-5 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))] bg-zinc-900/95 backdrop-blur-md border-t border-zinc-800/80 flex gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="flex-1 py-3 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-semibold text-xs rounded-2xl transition-colors"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-[1.5] py-3 bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-xs rounded-2xl shadow-lg transition-all flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              {loading ? (
                <span>Menyimpan...</span>
              ) : (
                <>
                  <Check className="w-4 h-4 stroke-[2.5]" />
                  <span>Simpan Perubahan</span>
                </>
              )}
            </button>
          </div>
        </form>
        </div>
      </div>
    </div>
  );
}

