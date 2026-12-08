"use client";

import React, { useState } from "react";
import { X, Plus, Trash2, Tag, Check, AlertCircle } from "lucide-react";

interface CategoryItem {
  id: string;
  name: string;
  kind: "INCOME" | "EXPENSE";
  icon?: string | null;
  color?: string | null;
}

interface CategoryManageModalProps {
  isOpen: boolean;
  onClose: () => void;
  categories: CategoryItem[];
  onSuccess: () => void;
}

export default function CategoryManageModal({
  isOpen,
  onClose,
  categories,
  onSuccess,
}: CategoryManageModalProps) {
  const [activeKind, setActiveKind] = useState<"EXPENSE" | "INCOME">("EXPENSE");
  const [newName, setNewName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const filtered = categories.filter((c) => c.kind === activeKind);

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;

    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName.trim(),
          kind: activeKind,
        }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Gagal membuat kategori baru");
      }

      setNewName("");
      onSuccess();
    } catch (err: any) {
      setError(err?.message || "Terjadi kesalahan");
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteCategory = async (id: string, name: string) => {
    if (!confirm(`Arsipkan kategori "${name}"?`)) return;

    try {
      const res = await fetch(`/api/categories/${id}`, { method: "DELETE" });
      if (res.ok) onSuccess();
    } catch (err) {
      console.error(err);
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
            <span className="p-1.5 rounded-xl bg-emerald-500/10 text-emerald-400">
              <Tag className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-base font-extrabold text-white">Kelola Kategori</h2>
              <p className="text-xs text-zinc-400">Atur kategori pengeluaran & pemasukan</p>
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
          <div className="p-2.5 bg-rose-500/10 border border-rose-500/20 text-rose-400 rounded-xl text-xs">
            {error}
          </div>
        )}

        {/* Tab Toggle: Pengeluaran vs Pemasukan */}
        <div className="grid grid-cols-2 gap-2 bg-zinc-950 p-1 rounded-2xl border border-zinc-800">
          <button
            type="button"
            onClick={() => setActiveKind("EXPENSE")}
            className={`py-2 text-xs font-bold rounded-xl transition-all ${
              activeKind === "EXPENSE"
                ? "bg-rose-500 text-white shadow-md"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            Pengeluaran
          </button>
          <button
            type="button"
            onClick={() => setActiveKind("INCOME")}
            className={`py-2 text-xs font-bold rounded-xl transition-all ${
              activeKind === "INCOME"
                ? "bg-emerald-500 text-black shadow-md"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            Pemasukan
          </button>
        </div>

        {/* Form Tambah Kategori Baru */}
        <form onSubmit={handleAddCategory} className="flex gap-2">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder={`Nama kategori ${activeKind === "EXPENSE" ? "pengeluaran" : "pemasukan"} baru...`}
            className="flex-1 bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500"
          />
          <button
            type="submit"
            disabled={loading || !newName.trim()}
            className="px-3.5 py-2 bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-xs rounded-xl transition-colors disabled:opacity-50 flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tambah</span>
          </button>
        </form>

        {/* List of categories */}
        <div className="space-y-1.5 max-h-56 overflow-y-auto no-scrollbar">
          {filtered.map((cat) => (
            <div
              key={cat.id}
              className="flex items-center justify-between p-2.5 bg-zinc-950/60 rounded-xl border border-zinc-800/60 text-xs"
            >
              <span className="font-semibold text-zinc-200">{cat.name}</span>
              <button
                type="button"
                onClick={() => handleDeleteCategory(cat.id, cat.name)}
                className="text-zinc-500 hover:text-rose-400 p-1 rounded-lg transition-colors"
                title="Arsipkan kategori"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

