"use client";

import React, { useState } from "react";
import { X, Check, Copy, AlertCircle, PieChart } from "lucide-react";
import { formatIDR } from "@/lib/utils";
import CustomSelect from "@/components/ui/CustomSelect";
import { buildCategoryTree } from "@/lib/categories";

interface CategoryOption {
  id: string;
  name: string;
  kind: "INCOME" | "EXPENSE";
  parentId?: string | null;
  color?: string | null;
}

interface AllocationSettingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  categories: CategoryOption[];
  currentAllocations: {
    categoryId: string;
    allocatedAmount: number | string | bigint;
    budgetGroup?: "NEEDS" | "WANTS" | "SAVINGS_DEBT" | null;
  }[];
  targetMonth: string;
}

export default function AllocationSettingModal({
  isOpen,
  onClose,
  onSuccess,
  categories,
  currentAllocations,
  targetMonth,
}: AllocationSettingModalProps) {
  const expenseTree = buildCategoryTree(categories, "EXPENSE");
  const expenseCategories = expenseTree.flatMap((parent) => [
    { ...parent, displayName: parent.name, isSub: false },
    ...parent.children.map((child) => ({
      ...child,
      displayName: `${parent.name} › ${child.name}`,
      isSub: true,
    })),
  ]);

  // State mapping categoryId -> { amount: string, budgetGroup: "NEEDS" | "WANTS" | "SAVINGS_DEBT" }
  const [allocationInputs, setAllocationInputs] = useState<Record<string, { amount: string; group: string }>>(() => {
    const initial: Record<string, { amount: string; group: string }> = {};
    expenseCategories.forEach((c) => {
      const existing = currentAllocations.find((a) => a.categoryId === c.id);
      const amt = existing ? Number(existing.allocatedAmount) : 0;
      initial[c.id] = {
        amount: amt > 0 ? amt.toLocaleString("id-ID") : "",
        group: existing?.budgetGroup || "NEEDS",
      };
    });
    return initial;
  });

  const [loading, setLoading] = useState(false);
  const [copyLoading, setCopyLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleAmountChange = (catId: string, val: string) => {
    const raw = val.replace(/\D/g, "");
    setAllocationInputs((prev) => ({
      ...prev,
      [catId]: {
        ...prev[catId],
        amount: raw ? parseInt(raw, 10).toLocaleString("id-ID") : "",
      },
    }));
  };

  const handleGroupChange = (catId: string, group: string) => {
    setAllocationInputs((prev) => ({
      ...prev,
      [catId]: {
        ...prev[catId],
        group,
      },
    }));
  };

  const totalAllocatedSum = Object.values(allocationInputs).reduce((sum, item) => {
    const num = parseInt(item.amount.replace(/\D/g, ""), 10) || 0;
    return sum + num;
  }, 0);

  const handleCopyPrevious = async () => {
    setCopyLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/allocations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "COPY_PREVIOUS", targetMonth }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Gagal menyalin alokasi bulan lalu");
      }

      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err?.message || "Terjadi kesalahan");
    } finally {
      setCopyLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const items = Object.entries(allocationInputs).map(([categoryId, data]) => ({
        categoryId,
        amount: parseInt(data.amount.replace(/\D/g, ""), 10) || 0,
        budgetGroup: data.group,
      }));

      const res = await fetch("/api/allocations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetMonth, items }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Gagal menyimpan alokasi anggaran");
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
      <div className="w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-t-3xl sm:rounded-3xl p-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] space-y-4 max-h-[88dvh] overflow-y-auto no-scrollbar shadow-2xl">
        <div className="flex justify-center -mt-2 mb-1 sm:hidden">
          <span className="w-10 h-1 rounded-full bg-zinc-700" />
        </div>
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-800/80 pb-3">
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-xl bg-purple-500/10 text-purple-400">
              <PieChart className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-base font-extrabold text-white">Atur Alokasi Anggaran</h2>
              <p className="text-xs text-zinc-400">Target budget per pos & kategori ({targetMonth})</p>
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

        {/* Copy Previous Month Shortcut */}
        <div className="flex items-center justify-between p-3 bg-zinc-950/80 rounded-2xl border border-zinc-800/80">
          <div>
            <p className="text-xs font-semibold text-white">Salin dari Bulan Lalu</p>
            <p className="text-[10px] text-zinc-400">Gunakan target budget bulan sebelumnya</p>
          </div>
          <button
            type="button"
            onClick={handleCopyPrevious}
            disabled={copyLoading}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-zinc-800 hover:bg-zinc-750 text-zinc-200 text-xs font-semibold rounded-xl transition-colors disabled:opacity-50"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>{copyLoading ? "Menyalin..." : "Salin"}</span>
          </button>
        </div>

        {/* Total Allocated Banner */}
        <div className="p-3 bg-purple-500/10 border border-purple-500/20 rounded-2xl flex justify-between items-center text-xs">
          <span className="text-purple-300 font-medium">Total Anggaran Dialokasikan:</span>
          <span className="font-extrabold text-white text-sm">{formatIDR(totalAllocatedSum)}</span>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="space-y-2 max-h-64 overflow-y-auto no-scrollbar pr-1">
            {expenseCategories.map((cat) => {
              const currentItem = allocationInputs[cat.id] || { amount: "", group: "NEEDS" };

              return (
                <div
                  key={cat.id}
                  className="p-3 bg-zinc-950/60 border border-zinc-800/60 rounded-2xl space-y-2 text-xs"
                >
                  <div className="flex justify-between items-center gap-2">
                    <span className={`truncate ${cat.isSub ? "font-medium text-zinc-300 pl-2" : "font-bold text-white"}`}>
                      {cat.displayName}
                    </span>
                    <div className="w-40 shrink-0">
                      <CustomSelect
                        size="sm"
                        accent="purple"
                        searchable={false}
                        value={currentItem.group}
                        onChange={(val) => handleGroupChange(cat.id, val)}
                        options={[
                          { value: "NEEDS", label: "Needs", badge: "50%", dotColor: "#3b82f6" },
                          { value: "WANTS", label: "Wants", badge: "30%", dotColor: "#a855f7" },
                          { value: "SAVINGS_DEBT", label: "Savings/Debt", badge: "20%", dotColor: "#10b981" },
                        ]}
                      />
                    </div>
                  </div>

                  <div className="relative">
                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-zinc-500">Rp</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={currentItem.amount}
                      onChange={(e) => handleAmountChange(cat.id, e.target.value)}
                      placeholder="0"
                      className="w-full bg-zinc-900 border border-zinc-700/80 rounded-xl pl-8 pr-3 py-1.5 text-xs font-semibold text-white placeholder-zinc-600 focus:outline-none focus:border-purple-500"
                    />
                  </div>
                </div>
              );
            })}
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
              className="flex-1 py-3 bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs rounded-xl shadow-lg transition-all flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              {loading ? (
                <span>Menyimpan...</span>
              ) : (
                <>
                  <Check className="w-4 h-4 stroke-[2.5]" />
                  <span>Simpan Alokasi</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

