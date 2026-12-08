"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  X,
  Plus,
  Trash2,
  Tag,
  Check,
  Edit2,
  CornerDownRight,
  Sparkles,
  FolderPlus,
} from "lucide-react";
import CustomSelect from "@/components/ui/CustomSelect";
import {
  CategoryNode,
  CATEGORY_COLOR_PALETTE,
  buildCategoryTree,
} from "@/lib/categories";

interface CategoryManageModalProps {
  isOpen: boolean;
  onClose: () => void;
  categories: CategoryNode[];
  onSuccess: () => void;
  defaultKind?: "EXPENSE" | "INCOME";
}

export default function CategoryManageModal({
  isOpen,
  onClose,
  categories,
  onSuccess,
  defaultKind = "EXPENSE",
}: CategoryManageModalProps) {
  const [localCategories, setLocalCategories] = useState<CategoryNode[]>(categories);
  const [activeKind, setActiveKind] = useState<"EXPENSE" | "INCOME">(defaultKind);
  const [newName, setNewName] = useState("");
  const [selectedParentId, setSelectedParentId] = useState<string>("");
  const [selectedColor, setSelectedColor] = useState<string>(CATEGORY_COLOR_PALETTE[0]);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const [editingColor, setEditingColor] = useState<string>(CATEGORY_COLOR_PALETTE[0]);

  const [loading, setLoading] = useState(false);
  const [presetLoading, setPresetLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    setLocalCategories(categories);
  }, [categories]);

  useEffect(() => {
    if (isOpen) {
      setActiveKind(defaultKind);
      setError(null);
      setNotice(null);
      setEditingId(null);
      // Refresh latest categories directly from DB when modal opens
      fetch("/api/categories", { cache: "no-store" })
        .then((r) => r.json())
        .then((json) => {
          if (json?.success && Array.isArray(json.data)) {
            setLocalCategories(json.data);
          }
        })
        .catch(() => {});
    }
  }, [isOpen, defaultKind]);

  const tree = useMemo(
    () => buildCategoryTree(localCategories, activeKind),
    [localCategories, activeKind]
  );

  const parentOptions = useMemo(
    () => [
      { value: "", label: "Kategori Utama (Tanpa Induk)", dotColor: "#71717a" },
      ...tree.map((p) => ({
        value: p.id,
        label: `Sub-kategori dari: ${p.name}`,
        dotColor: p.color || (activeKind === "INCOME" ? "#10b981" : "#f43f5e"),
      })),
    ],
    [tree, activeKind]
  );

  if (!isOpen) return null;

  const refreshFromServer = async () => {
    const res = await fetch("/api/categories", { cache: "no-store" });
    const json = await res.json();
    if (json?.success && Array.isArray(json.data)) {
      setLocalCategories(json.data);
    }
    onSuccess();
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;

    setLoading(true);
    setError(null);
    setNotice(null);

    try {
      const parentObj = tree.find((p) => p.id === selectedParentId);
      const res = await fetch("/api/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName.trim(),
          kind: activeKind,
          parentId: selectedParentId || null,
          color: parentObj?.color || selectedColor,
        }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Gagal membuat kategori baru");
      }

      setNewName("");
      setNotice(
        selectedParentId
          ? `Sub-kategori "${json.data.name}" ditambahkan.`
          : `Kategori utama "${json.data.name}" ditambahkan.`
      );
      await refreshFromServer();
    } catch (err: any) {
      setError(err?.message || "Terjadi kesalahan");
    } finally {
      setLoading(false);
    }
  };

  const handleApplyRecommended = async () => {
    setPresetLoading(true);
    setError(null);
    setNotice(null);

    try {
      const res = await fetch("/api/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "APPLY_RECOMMENDED_TREE" }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Gagal menerapkan paket kategori");
      }
      setNotice(json.message || "Paket kategori & sub-kategori berhasil diterapkan!");
      await refreshFromServer();
    } catch (err: any) {
      setError(err?.message || "Gagal menerapkan paket kategori");
    } finally {
      setPresetLoading(false);
    }
  };

  const startEdit = (cat: CategoryNode) => {
    setEditingId(cat.id);
    setEditingName(cat.name);
    setEditingColor(cat.color || CATEGORY_COLOR_PALETTE[0]);
    setError(null);
  };

  const handleSaveEdit = async (id: string) => {
    if (!editingName.trim()) return;
    setLoading(true);
    setError(null);

    try {
      const res = await fetch(`/api/categories/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editingName.trim(),
          color: editingColor,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Gagal memperbarui kategori");
      }
      setEditingId(null);
      await refreshFromServer();
    } catch (err: any) {
      setError(err?.message || "Terjadi kesalahan");
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteCategory = async (cat: CategoryNode, childCount = 0) => {
    const confirmMsg =
      childCount > 0
        ? `Arsipkan kategori "${cat.name}" beserta ${childCount} sub-kategorinya? (Transaksi lama tetap aman)`
        : `Arsipkan kategori "${cat.name}"? (Transaksi lama tetap aman)`;
    if (!confirm(confirmMsg)) return;

    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/categories/${cat.id}`, { method: "DELETE" });
      if (res.ok) {
        if (selectedParentId === cat.id) setSelectedParentId("");
        await refreshFromServer();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const totalSubCount = tree.reduce((acc, p) => acc + p.children.length, 0);

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget && !loading && !presetLoading) onClose();
      }}
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200"
    >
      <div className="w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[88dvh] flex flex-col overflow-hidden">
        {/* Sticky Header */}
        <div className="px-5 pt-3 pb-3 border-b border-zinc-800/80 shrink-0">
          <div className="flex justify-center mb-2.5 sm:hidden">
            <span className="w-10 h-1 rounded-full bg-zinc-700" />
          </div>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="p-2 rounded-xl bg-emerald-500/10 text-emerald-400">
                <Tag className="w-4 h-4" />
              </span>
              <div>
                <h2 className="text-sm font-extrabold text-white">Kategori & Sub-Kategori</h2>
                <p className="text-[11px] text-zinc-400">
                  {tree.length} kategori utama • {totalSubCount} sub-kategori
                </p>
              </div>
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
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto no-scrollbar px-5 py-4 space-y-4">
          {error && (
            <div className="p-2.5 bg-rose-500/10 border border-rose-500/25 text-rose-300 rounded-xl text-xs">
              {error}
            </div>
          )}

          {notice && (
            <div className="p-2.5 bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 rounded-xl text-xs">
              {notice}
            </div>
          )}

          {/* Tab Toggle: Pengeluaran vs Pemasukan */}
          <div className="grid grid-cols-2 gap-1.5 bg-zinc-950 p-1 rounded-2xl border border-zinc-800">
            <button
              type="button"
              onClick={() => {
                setActiveKind("EXPENSE");
                setSelectedParentId("");
                setEditingId(null);
              }}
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
              onClick={() => {
                setActiveKind("INCOME");
                setSelectedParentId("");
                setEditingId(null);
              }}
              className={`py-2 text-xs font-bold rounded-xl transition-all ${
                activeKind === "INCOME"
                  ? "bg-emerald-500 text-black shadow-md"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              Pemasukan
            </button>
          </div>

          {/* 1-Click Recommended Category Tree Preset */}
          <div className="p-3 rounded-2xl bg-indigo-500/10 border border-indigo-500/25 flex items-center justify-between gap-2.5">
            <div className="min-w-0">
              <p className="text-xs font-bold text-indigo-200 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                <span>Paket Kategori & Sub-Kategori</span>
              </p>
              <p className="text-[10px] text-indigo-300/80 mt-0.5 leading-snug">
                Tambahkan struktur lengkap (Makan, Pacar, Kost, Langganan, dll.) ke database tanpa duplikat.
              </p>
            </div>
            <button
              type="button"
              onClick={handleApplyRecommended}
              disabled={presetLoading || loading}
              className="shrink-0 px-3 py-1.5 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white text-[11px] font-bold transition-colors disabled:opacity-50"
            >
              {presetLoading ? "Proses..." : "Terapkan"}
            </button>
          </div>

          {/* Form Tambah Kategori / Sub-Kategori Baru */}
          <form
            onSubmit={handleAddCategory}
            className="bg-zinc-950/80 border border-zinc-800 rounded-2xl p-3 space-y-2.5"
          >
            <p className="text-[11px] font-bold text-zinc-300 flex items-center gap-1.5">
              <FolderPlus className="w-3.5 h-3.5 text-emerald-400" />
              <span>{selectedParentId ? "Tambah Sub-Kategori Baru" : "Tambah Kategori Utama Baru"}</span>
            </p>

            <CustomSelect
              size="sm"
              accent="emerald"
              value={selectedParentId}
              onChange={(val) => {
                setSelectedParentId(val);
                const p = tree.find((x) => x.id === val);
                if (p?.color) setSelectedColor(p.color);
              }}
              placeholder="Kategori Utama (Tanpa Induk)"
              searchPlaceholder="Cari kategori induk..."
              options={parentOptions}
            />

            <div className="flex gap-2">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                maxLength={50}
                placeholder={
                  selectedParentId
                    ? "Nama sub-kategori (mis. Kencan & Makan)..."
                    : `Nama kategori ${activeKind === "EXPENSE" ? "pengeluaran" : "pemasukan"}...`
                }
                className="flex-1 bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500"
              />
              <button
                type="submit"
                disabled={loading || !newName.trim()}
                className="px-3.5 py-2 bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-xs rounded-xl transition-colors disabled:opacity-50 flex items-center gap-1 shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tambah</span>
              </button>
            </div>

            {/* Color Swatches (only when creating top-level parent) */}
            {!selectedParentId && (
              <div className="flex items-center gap-1.5 pt-0.5 flex-wrap">
                <span className="text-[10px] text-zinc-500 mr-1">Warna:</span>
                {CATEGORY_COLOR_PALETTE.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setSelectedColor(hex)}
                    aria-label={`Pilih warna ${hex}`}
                    className={`w-5 h-5 rounded-full transition-transform ${
                      selectedColor === hex ? "ring-2 ring-white scale-110" : "opacity-70 hover:opacity-100"
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            )}
          </form>

          {/* Hierarchical Tree List */}
          <div className="space-y-2">
            {tree.length === 0 ? (
              <p className="text-xs text-zinc-500 text-center py-4">
                Belum ada kategori pada tab ini.
              </p>
            ) : (
              tree.map((parent) => {
                const parentColor =
                  parent.color || (activeKind === "INCOME" ? "#10b981" : "#f43f5e");
                const isEditingParent = editingId === parent.id;

                return (
                  <div
                    key={parent.id}
                    className="bg-zinc-950/70 rounded-2xl border border-zinc-800/80 overflow-hidden"
                  >
                    {/* Parent Row */}
                    <div className="flex items-center justify-between gap-2 px-3 py-2.5">
                      {isEditingParent ? (
                        <div className="flex-1 flex items-center gap-1.5">
                          <input
                            type="text"
                            value={editingName}
                            onChange={(e) => setEditingName(e.target.value)}
                            maxLength={50}
                            className="flex-1 bg-zinc-900 border border-emerald-500 rounded-lg px-2.5 py-1 text-xs text-white focus:outline-none"
                            autoFocus
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveEdit(parent.id)}
                            disabled={loading}
                            className="p-1.5 rounded-lg bg-emerald-500 text-black"
                            title="Simpan"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="p-1.5 rounded-lg bg-zinc-800 text-zinc-400"
                            title="Batal"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <>
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: parentColor }}
                            />
                            <span className="text-xs font-bold text-white truncate">
                              {parent.name}
                            </span>
                            {parent.children.length > 0 && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-zinc-800 text-zinc-400 font-semibold shrink-0">
                                {parent.children.length} sub
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedParentId(parent.id);
                                if (parent.color) setSelectedColor(parent.color);
                              }}
                              className="px-2 py-1 rounded-lg bg-zinc-800 hover:bg-emerald-500/20 text-zinc-300 hover:text-emerald-300 text-[10px] font-semibold transition-colors"
                              title={`Tambah sub-kategori di bawah ${parent.name}`}
                            >
                              + Sub
                            </button>
                            <button
                              type="button"
                              onClick={() => startEdit(parent)}
                              className="p-1 rounded-lg text-zinc-500 hover:text-white transition-colors"
                              title="Edit nama"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteCategory(parent, parent.children.length)}
                              className="p-1 rounded-lg text-zinc-500 hover:text-rose-400 transition-colors"
                              title="Arsipkan kategori"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </>
                      )}
                    </div>

                    {/* Sub-Categories List */}
                    {parent.children.length > 0 && (
                      <div className="border-t border-zinc-800/60 bg-zinc-900/40 px-3 py-1.5 space-y-1">
                        {parent.children.map((child) => {
                          const isEditingChild = editingId === child.id;
                          return (
                            <div
                              key={child.id}
                              className="flex items-center justify-between gap-2 py-1 pl-2 border-l-2 border-zinc-800"
                            >
                              {isEditingChild ? (
                                <div className="flex-1 flex items-center gap-1.5">
                                  <input
                                    type="text"
                                    value={editingName}
                                    onChange={(e) => setEditingName(e.target.value)}
                                    maxLength={50}
                                    className="flex-1 bg-zinc-900 border border-emerald-500 rounded-lg px-2 py-1 text-xs text-white focus:outline-none"
                                    autoFocus
                                  />
                                  <button
                                    type="button"
                                    onClick={() => handleSaveEdit(child.id)}
                                    disabled={loading}
                                    className="p-1 rounded-lg bg-emerald-500 text-black"
                                  >
                                    <Check className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingId(null)}
                                    className="p-1 rounded-lg bg-zinc-800 text-zinc-400"
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                </div>
                              ) : (
                                <>
                                  <div className="flex items-center gap-1.5 min-w-0">
                                    <CornerDownRight className="w-3 h-3 text-zinc-600 shrink-0" />
                                    <span className="text-[11px] font-medium text-zinc-300 truncate">
                                      {child.name}
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-1 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => startEdit(child)}
                                      className="p-1 rounded-lg text-zinc-500 hover:text-white transition-colors"
                                      title="Edit sub-kategori"
                                    >
                                      <Edit2 className="w-3 h-3" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteCategory(child)}
                                      className="p-1 rounded-lg text-zinc-500 hover:text-rose-400 transition-colors"
                                      title="Arsipkan sub-kategori"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                    </button>
                                  </div>
                                </>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Sticky Footer */}
        <div className="shrink-0 bg-zinc-900/95 backdrop-blur-md border-t border-zinc-800/80 px-5 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 rounded-2xl bg-zinc-800 hover:bg-zinc-700 text-white font-bold text-xs transition-colors"
          >
            Selesai
          </button>
        </div>
      </div>
    </div>
  );
}
