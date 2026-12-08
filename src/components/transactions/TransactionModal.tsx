"use client";

import React, { useState, useEffect, useMemo } from "react";
import { X, ArrowDownLeft, ArrowUpRight, ArrowLeftRight, Check, AlertCircle, Calendar, CreditCard, Tag } from "lucide-react";
import { formatIDR } from "@/lib/utils";
import CustomSelect from "@/components/ui/CustomSelect";
import CategoryManageModal from "@/components/categories/CategoryManageModal";
import { buildCategorySelectOptions } from "@/lib/categories";

export interface AccountOption {
  id: string;
  name: string;
  type: string;
  accountClass: "ASSET" | "LIABILITY";
  currentBalance: number | string | bigint;
  institution?: string | null;
}

export interface CategoryOption {
  id: string;
  name: string;
  kind: "INCOME" | "EXPENSE";
  parentId?: string | null;
  icon?: string | null;
  color?: string | null;
}

export interface TransactionEditData {
  id: string;
  type: "EXPENSE" | "INCOME" | "TRANSFER" | "ADJUSTMENT";
  amount: number | string | bigint;
  accountId: string;
  toAccountId?: string | null;
  categoryId?: string | null;
  occurredAt?: string | Date;
  note?: string | null;
}

interface TransactionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  accounts: AccountOption[];
  categories: CategoryOption[];
  editData?: TransactionEditData | null;
  initialType?: "EXPENSE" | "INCOME" | "TRANSFER";
  initialAccountId?: string;
  initialToAccountId?: string;
}

export default function TransactionModal({
  isOpen,
  onClose,
  onSuccess,
  accounts,
  categories,
  editData,
  initialType = "EXPENSE",
  initialAccountId,
  initialToAccountId,
}: TransactionModalProps) {
  const [type, setType] = useState<"EXPENSE" | "INCOME" | "TRANSFER">(initialType);
  const [amountInput, setAmountInput] = useState<string>("");
  const [accountId, setAccountId] = useState<string>("");
  const [toAccountId, setToAccountId] = useState<string>("");
  const [categoryId, setCategoryId] = useState<string>("");
  const [occurredAt, setOccurredAt] = useState<string>(
    new Date().toISOString().substring(0, 10)
  );
  const [note, setNote] = useState<string>("");
  const [adminFeeInput, setAdminFeeInput] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [localCategories, setLocalCategories] = useState<CategoryOption[]>(categories);
  const [isCategoryManageOpen, setIsCategoryManageOpen] = useState<boolean>(false);

  useEffect(() => {
    setLocalCategories(categories);
  }, [categories]);

  const categorySelectOptions = useMemo(() => {
    if (type === "TRANSFER") return [];
    return buildCategorySelectOptions(localCategories, type);
  }, [localCategories, type]);

  const refreshLocalCategories = async () => {
    try {
      const res = await fetch("/api/categories", { cache: "no-store" });
      const json = await res.json();
      if (json?.success && Array.isArray(json.data)) {
        setLocalCategories(json.data);
      }
    } catch {
      // ignore
    }
  };

  const isEdit = !!editData;

  useEffect(() => {
    if (isOpen) {
      setError(null);
      if (editData) {
        setType(editData.type === "TRANSFER" ? "TRANSFER" : editData.type === "INCOME" ? "INCOME" : "EXPENSE");
        setAmountInput(Number(editData.amount).toLocaleString("id-ID"));
        setAccountId(editData.accountId || "");
        setToAccountId(editData.toAccountId || "");
        setCategoryId(editData.categoryId || "");
        setOccurredAt(
          editData.occurredAt
            ? new Date(editData.occurredAt).toISOString().substring(0, 10)
            : new Date().toISOString().substring(0, 10)
        );
        setNote(editData.note || "");
        setAdminFeeInput("");
      } else {
        setType(initialType);
        setAmountInput("");
        setNote("");
        setAdminFeeInput("");
        setOccurredAt(new Date().toISOString().substring(0, 10));

        // Default account
        const firstAsset = accounts.find((a) => a.accountClass === "ASSET");
        const resolvedAccountId = initialAccountId || firstAsset?.id || accounts[0]?.id || "";
        setAccountId(resolvedAccountId);

        // Default toAccount for transfer
        const fallbackSecond = accounts.find((a) => a.id !== resolvedAccountId);
        setToAccountId(initialToAccountId || fallbackSecond?.id || "");

        setCategoryId("");
      }
    }
  }, [isOpen, editData, initialType, initialAccountId, initialToAccountId, accounts]);

  if (!isOpen) return null;

  const handleAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/\D/g, "");
    if (!raw) {
      setAmountInput("");
      return;
    }
    setAmountInput(parseInt(raw, 10).toLocaleString("id-ID"));
  };

  const handleAdminFeeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/\D/g, "");
    if (!raw) {
      setAdminFeeInput("");
      return;
    }
    setAdminFeeInput(parseInt(raw, 10).toLocaleString("id-ID"));
  };

  const filteredCategories = categories.filter((c) =>
    type === "EXPENSE" ? c.kind === "EXPENSE" : c.kind === "INCOME"
  );

  const selectedSourceAcc = accounts.find((a) => a.id === accountId);
  const selectedTargetAcc = accounts.find((a) => a.id === toAccountId);
  const isTargetLiability = selectedTargetAcc?.accountClass === "LIABILITY";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const rawAmount = parseInt(amountInput.replace(/\D/g, ""), 10);
    if (!rawAmount || rawAmount <= 0) {
      setError("Nominal transaksi harus lebih dari 0");
      return;
    }

    if (!accountId) {
      setError("Silakan pilih akun sumber");
      return;
    }

    if (type === "TRANSFER") {
      if (!toAccountId) {
        setError("Silakan pilih akun tujuan transfer");
        return;
      }
      if (toAccountId === accountId) {
        setError("Akun sumber dan akun tujuan tidak boleh sama");
        return;
      }
    }

    setLoading(true);
    setError(null);

    try {
      const payload: any = {
        type,
        amount: rawAmount,
        accountId,
        occurredAt: new Date(occurredAt).toISOString(),
        note: note.trim() || undefined,
      };

      if (type === "TRANSFER") {
        payload.toAccountId = toAccountId;
        if (adminFeeInput) {
          payload.adminFee = parseInt(adminFeeInput.replace(/\D/g, ""), 10);
        }
      } else {
        payload.categoryId = categoryId || null;
      }

      const url = isEdit ? `/api/transactions/${editData.id}` : "/api/transactions";
      const method = isEdit ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Gagal menyimpan transaksi");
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
            <h2 className="text-base font-extrabold text-white tracking-tight">
              {isEdit ? "Edit Transaksi" : "Catat Transaksi Baru"}
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              {type === "EXPENSE"
                ? "Pengeluaran dana atau belanja"
                : type === "INCOME"
                ? "Pemasukan dana atau gaji"
                : isTargetLiability
                ? "Pembayaran tagihan kartu kredit / paylater"
                : "Transfer antar rekening atau e-wallet"}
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

        {/* Scrollable Content + Sticky Action Footer */}
        <div className="flex-1 overflow-y-auto no-scrollbar px-5 pt-4 space-y-4">

        {/* 3 Tabs: Pengeluaran, Pemasukan, Transfer */}
        {!isEdit && (
          <div className="grid grid-cols-3 gap-1.5 bg-zinc-950 p-1 rounded-2xl border border-zinc-800">
            <button
              type="button"
              onClick={() => setType("EXPENSE")}
              className={`py-2 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 ${
                type === "EXPENSE"
                  ? "bg-rose-500 text-white shadow-lg"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              <ArrowUpRight className="w-3.5 h-3.5" />
              <span>Pengeluaran</span>
            </button>

            <button
              type="button"
              onClick={() => setType("INCOME")}
              className={`py-2 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 ${
                type === "INCOME"
                  ? "bg-emerald-500 text-black shadow-lg"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              <ArrowDownLeft className="w-3.5 h-3.5" />
              <span>Pemasukan</span>
            </button>

            <button
              type="button"
              onClick={() => setType("TRANSFER")}
              className={`py-2 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 ${
                type === "TRANSFER"
                  ? "bg-blue-500 text-white shadow-lg"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              <span>Transfer</span>
            </button>
          </div>
        )}

        {error && (
          <div className="flex items-center gap-2 p-3 bg-rose-500/10 border border-rose-500/20 text-rose-400 rounded-2xl text-xs">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {/* Nominal Input Card */}
          <div className="bg-zinc-950/80 border border-zinc-800/80 rounded-2xl p-4 space-y-1">
            <label className="text-[11px] font-semibold text-zinc-400 block">Nominal Transaksi</label>
            <div className="relative">
              <span className="absolute left-0 top-1/2 -translate-y-1/2 text-lg font-bold text-zinc-400">Rp</span>
              <input
                type="text"
                inputMode="numeric"
                value={amountInput}
                onChange={handleAmountChange}
                placeholder="0"
                className={`w-full bg-transparent pl-8 pr-2 py-1 text-2xl font-black focus:outline-none transition-colors ${
                  type === "EXPENSE"
                    ? "text-rose-400 placeholder-zinc-700"
                    : type === "INCOME"
                    ? "text-emerald-400 placeholder-zinc-700"
                    : "text-blue-400 placeholder-zinc-700"
                }`}
                autoFocus
              />
            </div>
          </div>

          {/* Account Selectors */}
          <div className="bg-zinc-950/80 border border-zinc-800/80 rounded-2xl p-3.5 space-y-3">
            {/* Akun Sumber */}
            <div>
              <label className="text-xs font-semibold text-zinc-300 block mb-1.5">
                {type === "INCOME" ? "Masuk ke Rekening / Wallet" : "Sumber Dana (Akun Asal)"}
              </label>
              <CustomSelect
                value={accountId}
                onChange={setAccountId}
                placeholder="Pilih Akun..."
                accent={type === "INCOME" ? "emerald" : type === "TRANSFER" ? "blue" : "rose"}
                searchPlaceholder="Cari nama bank / e-wallet..."
                options={accounts.map((acc) => ({
                  value: acc.id,
                  label: acc.name,
                  subtitle: `${acc.accountClass === "LIABILITY" ? "Tagihan" : "Saldo"}: ${formatIDR(
                    acc.accountClass === "LIABILITY"
                      ? Math.abs(Number(acc.currentBalance))
                      : Number(acc.currentBalance)
                  )}`,
                  badge: acc.type,
                  dotColor:
                    acc.accountClass === "LIABILITY"
                      ? "#f43f5e"
                      : acc.type === "BANK"
                      ? "#3b82f6"
                      : acc.type === "EWALLET"
                      ? "#06b6d4"
                      : "#10b981",
                }))}
              />
            </div>

            {/* Akun Tujuan (Khusus TRANSFER) */}
            {type === "TRANSFER" && (
              <div className="pt-2 border-t border-zinc-800/60">
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-zinc-300">
                    Akun Tujuan
                  </label>
                  {isTargetLiability && (
                    <span className="text-[10px] text-rose-400 bg-rose-500/10 px-2 py-0.5 rounded-md font-semibold flex items-center gap-1">
                      <CreditCard className="w-3 h-3" />
                      Bayar Tagihan
                    </span>
                  )}
                </div>
                <CustomSelect
                  value={toAccountId}
                  onChange={setToAccountId}
                  placeholder="Pilih Akun Tujuan..."
                  accent="blue"
                  searchPlaceholder="Cari akun tujuan..."
                  options={accounts
                    .filter((a) => a.id !== accountId)
                    .map((acc) => ({
                      value: acc.id,
                      label: acc.name,
                      subtitle:
                        acc.accountClass === "LIABILITY"
                          ? `Tagihan: ${formatIDR(Math.abs(Number(acc.currentBalance)))}`
                          : `Saldo: ${formatIDR(Number(acc.currentBalance))}`,
                      badge: acc.type,
                      dotColor:
                        acc.accountClass === "LIABILITY"
                          ? "#f43f5e"
                          : acc.type === "BANK"
                          ? "#3b82f6"
                          : acc.type === "EWALLET"
                          ? "#06b6d4"
                          : "#10b981",
                    }))}
                />

                {/* Biaya Admin Opsional */}
                <div className="mt-3">
                  <label className="text-[11px] text-zinc-400 block mb-1">Biaya Admin Transfer (Opsional)</label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-zinc-400">Rp</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={adminFeeInput}
                      onChange={handleAdminFeeChange}
                      placeholder="0 (misal: 2.500)"
                      className="w-full bg-zinc-900 border border-zinc-700/80 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Kategori Select (Khusus EXPENSE & INCOME) */}
          {type !== "TRANSFER" && (
            <div className="bg-zinc-950/80 border border-zinc-800/80 rounded-2xl p-3.5 space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-zinc-300">
                  Kategori {type === "EXPENSE" ? "Pengeluaran" : "Pemasukan"}
                </label>
                <button
                  type="button"
                  onClick={() => setIsCategoryManageOpen(true)}
                  className="flex items-center gap-1 text-[11px] font-semibold text-emerald-400 hover:text-emerald-300 transition-colors"
                >
                  <Tag className="w-3 h-3" />
                  <span>Kelola</span>
                </button>
              </div>
              <CustomSelect
                value={categoryId}
                onChange={setCategoryId}
                placeholder="Pilih Kategori / Sub-Kategori..."
                accent={type === "INCOME" ? "emerald" : "rose"}
                searchPlaceholder="Cari kategori atau sub-kategori..."
                options={categorySelectOptions}
              />
            </div>
          )}

          {/* Tanggal & Catatan */}
          <div className="bg-zinc-950/80 border border-zinc-800/80 rounded-2xl p-3.5 space-y-3">
            <div>
              <label className="text-xs font-semibold text-zinc-300 block mb-1">Tanggal Transaksi</label>
              <div className="relative">
                <input
                  type="date"
                  value={occurredAt}
                  onChange={(e) => setOccurredAt(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-700/80 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-zinc-300 block mb-1">Catatan / Keterangan</label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Contoh: Makan siang bareng tim, Beli bensin, dll."
                className="w-full bg-zinc-900 border border-zinc-700/80 rounded-xl px-3 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none"
              />
            </div>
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
              className={`flex-[1.5] py-3 font-bold text-xs rounded-2xl shadow-lg transition-all flex items-center justify-center gap-1.5 disabled:opacity-50 ${
                type === "EXPENSE"
                  ? "bg-rose-500 hover:bg-rose-400 text-white"
                  : type === "INCOME"
                  ? "bg-emerald-500 hover:bg-emerald-400 text-black"
                  : "bg-blue-500 hover:bg-blue-400 text-white"
              }`}
            >
              {loading ? (
                <span>Menyimpan...</span>
              ) : (
                <>
                  <Check className="w-4 h-4 stroke-[2.5]" />
                  <span>{isEdit ? "Update Transaksi" : "Simpan Transaksi"}</span>
                </>
              )}
            </button>
          </div>
        </form>
        </div>
      </div>

      {/* Inline Category & Sub-category Manager */}
      <CategoryManageModal
        isOpen={isCategoryManageOpen}
        onClose={() => setIsCategoryManageOpen(false)}
        categories={localCategories}
        defaultKind={type === "INCOME" ? "INCOME" : "EXPENSE"}
        onSuccess={() => {
          refreshLocalCategories();
          onSuccess();
        }}
      />
    </div>
  );
}

