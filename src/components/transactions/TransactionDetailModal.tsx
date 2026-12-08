"use client";

import React, { useState } from "react";
import { X, Edit3, Trash2, ArrowDownLeft, ArrowUpRight, ArrowLeftRight, SlidersHorizontal, AlertTriangle } from "lucide-react";
import { formatIDR, formatDateID } from "@/lib/utils";

interface TransactionDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  transaction: any | null;
  onEdit: (trx: any) => void;
  onDeleteSuccess: () => void;
}

export default function TransactionDetailModal({
  isOpen,
  onClose,
  transaction,
  onEdit,
  onDeleteSuccess,
}: TransactionDetailModalProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen || !transaction) return null;

  const isIncome = transaction.type === "INCOME";
  const isTransfer = transaction.type === "TRANSFER";
  const isAdjustment = transaction.type === "ADJUSTMENT";
  const isAdjIn = isAdjustment && transaction.direction === "IN";

  const handleDelete = async () => {
    setLoading(true);
    setError(null);

    try {
      const res = await fetch(`/api/transactions/${transaction.id}`, {
        method: "DELETE",
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Gagal menghapus transaksi");
      }

      onDeleteSuccess();
      onClose();
    } catch (err: any) {
      setError(err?.message || "Terjadi kesalahan saat menghapus");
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
            <div
              className={`w-8 h-8 rounded-xl flex items-center justify-center ${
                isIncome
                  ? "bg-emerald-500/10 text-emerald-400"
                  : isTransfer
                  ? "bg-blue-500/10 text-blue-400"
                  : isAdjustment
                  ? "bg-cyan-500/10 text-cyan-400"
                  : "bg-rose-500/10 text-rose-400"
              }`}
            >
              {isIncome ? (
                <ArrowDownLeft className="w-4 h-4" />
              ) : isTransfer ? (
                <ArrowLeftRight className="w-4 h-4" />
              ) : isAdjustment ? (
                <SlidersHorizontal className="w-4 h-4" />
              ) : (
                <ArrowUpRight className="w-4 h-4" />
              )}
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-white">Detail Transaksi</h2>
              <span className="text-[10px] text-zinc-400 font-medium">
                {isIncome
                  ? "Pemasukan"
                  : isTransfer
                  ? "Transfer Dana"
                  : isAdjustment
                  ? "Penyesuaian Saldo"
                  : "Pengeluaran"}
              </span>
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
          <div className="p-3 bg-rose-500/10 border border-rose-500/20 text-rose-400 rounded-2xl text-xs">
            {error}
          </div>
        )}

        {/* Amount Big Display */}
        <div className="bg-zinc-950/80 border border-zinc-800/80 rounded-2xl p-4 text-center">
          <span className="text-xs text-zinc-400 font-medium">Total Nominal</span>
          <p
            className={`text-2xl font-black mt-1 ${
              isIncome
                ? "text-emerald-400"
                : isTransfer
                ? "text-blue-400"
                : isAdjustment
                ? isAdjIn
                  ? "text-cyan-400"
                  : "text-zinc-400"
                : "text-rose-400"
            }`}
          >
            {isIncome
              ? `+${formatIDR(Number(transaction.amount))}`
              : isTransfer
              ? formatIDR(Number(transaction.amount))
              : isAdjustment
              ? isAdjIn
                ? `+${formatIDR(Number(transaction.amount))}`
                : `-${formatIDR(Number(transaction.amount))}`
              : `-${formatIDR(Number(transaction.amount))}`}
          </p>
          {transaction.note && (
            <p className="text-xs text-zinc-300 mt-1 italic">&ldquo;{transaction.note}&rdquo;</p>
          )}
        </div>

        {/* Metadata Details */}
        <div className="bg-zinc-950/80 border border-zinc-800/80 rounded-2xl p-4 space-y-2.5 text-xs">
          <div className="flex justify-between items-center py-1 border-b border-zinc-800/60">
            <span className="text-zinc-400">Akun Sumber</span>
            <span className="font-semibold text-white">{transaction.account?.name || "Akun"}</span>
          </div>

          {transaction.toAccount && (
            <div className="flex justify-between items-center py-1 border-b border-zinc-800/60">
              <span className="text-zinc-400">Akun Tujuan</span>
              <span className="font-semibold text-white">{transaction.toAccount.name}</span>
            </div>
          )}

          {transaction.category && (
            <div className="flex justify-between items-center py-1 border-b border-zinc-800/60">
              <span className="text-zinc-400">Kategori</span>
              <span className="font-semibold text-white">{transaction.category.name}</span>
            </div>
          )}

          <div className="flex justify-between items-center py-1 border-b border-zinc-800/60">
            <span className="text-zinc-400">Waktu Transaksi</span>
            <span className="font-semibold text-zinc-200">{formatDateID(transaction.occurredAt)}</span>
          </div>

          <div className="flex justify-between items-center py-1">
            <span className="text-zinc-400">Sumber Pencatatan</span>
            <span className="font-semibold text-zinc-300 uppercase text-[10px] bg-zinc-800 px-2 py-0.5 rounded-md">
              {transaction.source || "MANUAL"}
            </span>
          </div>
        </div>

        {/* Delete Warning Box if confirmDelete is active */}
        {confirmDelete && (
          <div className="bg-rose-500/10 border border-rose-500/30 rounded-2xl p-3.5 space-y-2 text-xs">
            <div className="flex items-center gap-2 text-rose-400 font-bold">
              <AlertTriangle className="w-4 h-4 flex-shrink-0" />
              <span>Yakin ingin menghapus transaksi ini?</span>
            </div>
            <p className="text-[11px] text-zinc-300 leading-relaxed">
              Saldo rekening yang terpengaruh akan otomatis dikembalikan (*rollback*) secara atomik.
            </p>
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="flex-1 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-xl font-medium"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={loading}
                className="flex-1 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl font-bold disabled:opacity-50"
              >
                {loading ? "Menghapus..." : "Ya, Hapus Transaksi"}
              </button>
            </div>
          </div>
        )}

        {/* Action Buttons */}
        {!confirmDelete && (
          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="flex-1 py-2.5 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 text-rose-400 font-semibold text-xs rounded-xl transition-all flex items-center justify-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Hapus Transaksi</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onEdit(transaction);
              }}
              className="flex-1 py-2.5 bg-zinc-800 hover:bg-zinc-750 border border-zinc-700 text-white font-semibold text-xs rounded-xl transition-all flex items-center justify-center gap-1.5"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Edit Transaksi</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

