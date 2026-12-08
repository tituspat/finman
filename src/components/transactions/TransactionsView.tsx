"use client";

import React, { useState, useMemo, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDownLeft,
  ArrowUpRight,
  ArrowLeftRight,
  SlidersHorizontal,
  Search,
  Plus,
  UploadCloud,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Tag,
} from "lucide-react";
import { formatIDR, formatDateID } from "@/lib/utils";
import TransactionModal, {
  AccountOption,
  CategoryOption,
  TransactionEditData,
} from "./TransactionModal";
import TransactionDetailModal from "./TransactionDetailModal";
import MoneyManagerImportModal from "./MoneyManagerImportModal";
import CategoryManageModal from "@/components/categories/CategoryManageModal";
import CustomSelect from "@/components/ui/CustomSelect";
import { buildCategorySelectOptions } from "@/lib/categories";

interface TransactionItem {
  id: string;
  type: "EXPENSE" | "INCOME" | "TRANSFER" | "ADJUSTMENT";
  direction?: "IN" | "OUT" | null;
  amount: number | string | bigint;
  accountId: string;
  toAccountId?: string | null;
  categoryId?: string | null;
  occurredAt: string | Date;
  note?: string | null;
  source?: string;
  account?: any;
  toAccount?: any;
  category?: any;
}

interface TransactionsViewProps {
  initialTransactions: TransactionItem[];
  accounts: AccountOption[];
  categories: CategoryOption[];
  totalIncome: string | number;
  totalExpense: string | number;
  activeMonth: string; // YYYY-MM or "ALL"
  currentMonth: string; // YYYY-MM
  activeType: string;
  activeAccountId: string;
  activeCategoryId: string;
  activeQuery: string;
  pagination: {
    page: number;
    pageSize: number;
    totalCount: number;
    totalPages: number;
  };
}

const MONTH_NAMES_ID = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

function formatMonthLabel(ym: string) {
  if (ym === "ALL") return "Semua Periode";
  const [y, m] = ym.split("-").map(Number);
  if (!y || !m) return ym;
  return `${MONTH_NAMES_ID[m - 1]} ${y}`;
}

function shiftMonth(ym: string, delta: number, fallback: string) {
  const base = ym === "ALL" ? fallback : ym;
  const [y, m] = base.split("-").map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export default function TransactionsView({
  initialTransactions,
  accounts,
  categories,
  totalIncome,
  totalExpense,
  activeMonth,
  currentMonth,
  activeType,
  activeAccountId,
  activeCategoryId,
  activeQuery,
  pagination,
}: TransactionsViewProps) {
  const router = useRouter();

  const [searchInput, setSearchInput] = useState<string>(activeQuery);
  const isFirstRender = useRef(true);

  // Modals state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [selectedTrx, setSelectedTrx] = useState<TransactionItem | null>(null);
  const [editTrx, setEditTrx] = useState<TransactionEditData | null>(null);

  useEffect(() => {
    setSearchInput(activeQuery);
  }, [activeQuery]);

  const navigateWithParams = (overrides: {
    month?: string;
    page?: number;
    type?: string;
    accountId?: string;
    categoryId?: string;
    q?: string;
  }) => {
    const nextMonth = overrides.month !== undefined ? overrides.month : activeMonth;
    const nextType = overrides.type !== undefined ? overrides.type : activeType;
    const nextAccount =
      overrides.accountId !== undefined ? overrides.accountId : activeAccountId;
    const nextCategory =
      overrides.categoryId !== undefined ? overrides.categoryId : activeCategoryId;
    const nextQuery = overrides.q !== undefined ? overrides.q : searchInput;
    const nextPage = overrides.page !== undefined ? overrides.page : 1;

    const params = new URLSearchParams();
    if (nextMonth) params.set("month", nextMonth);
    if (nextType && nextType !== "ALL") params.set("type", nextType);
    if (nextAccount) params.set("accountId", nextAccount);
    if (nextCategory) params.set("categoryId", nextCategory);
    if (nextQuery.trim()) params.set("q", nextQuery.trim());
    if (nextPage > 1) params.set("page", String(nextPage));

    const qs = params.toString();
    router.push(qs ? `/transactions?${qs}` : "/transactions");
  };

  // Debounced server-side search
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    if (searchInput.trim() === activeQuery.trim()) return;
    const timer = setTimeout(() => {
      navigateWithParams({ q: searchInput, page: 1 });
    }, 380);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput]);

  // Group current page's transactions by Date Header (YYYY-MM-DD)
  const groupedByDate = useMemo(() => {
    const groups: { [dateKey: string]: { date: Date; items: TransactionItem[] } } = {};

    initialTransactions.forEach((trx) => {
      const d = new Date(trx.occurredAt);
      const dateKey = d.toISOString().substring(0, 10);
      if (!groups[dateKey]) {
        groups[dateKey] = { date: d, items: [] };
      }
      groups[dateKey].items.push(trx);
    });

    return Object.entries(groups).map(([dateKey, group]) => ({
      dateKey,
      date: group.date,
      items: group.items,
    }));
  }, [initialTransactions]);

  const handleCardClick = (trx: TransactionItem) => {
    setSelectedTrx(trx);
    setIsDetailModalOpen(true);
  };

  const handleEditClick = (trx: TransactionItem) => {
    setEditTrx({
      id: trx.id,
      type: trx.type,
      amount: trx.amount,
      accountId: trx.accountId,
      toAccountId: trx.toAccountId,
      categoryId: trx.categoryId,
      occurredAt: trx.occurredAt,
      note: trx.note,
    });
    setIsAddModalOpen(true);
  };

  const handleModalSuccess = () => {
    router.refresh();
  };

  const formatHeaderDate = (date: Date) => {
    const today = new Date().toISOString().substring(0, 10);
    const yesterday = new Date(Date.now() - 86400000).toISOString().substring(0, 10);
    const target = date.toISOString().substring(0, 10);

    if (target === today) return "Hari Ini";
    if (target === yesterday) return "Kemarin";
    return formatDateID(date);
  };

  const hasActiveFilters =
    activeType !== "ALL" ||
    Boolean(activeAccountId) ||
    Boolean(activeCategoryId) ||
    Boolean(activeQuery);

  const startItem =
    pagination.totalCount === 0 ? 0 : (pagination.page - 1) * pagination.pageSize + 1;
  const endItem = Math.min(pagination.totalCount, pagination.page * pagination.pageSize);

  // Page numbers window
  const pageNumbers = useMemo(() => {
    const pages: number[] = [];
    const maxButtons = 5;
    let start = Math.max(1, pagination.page - 2);
    let end = Math.min(pagination.totalPages, start + maxButtons - 1);
    if (end - start < maxButtons - 1) {
      start = Math.max(1, end - maxButtons + 1);
    }
    for (let i = start; i <= end; i++) pages.push(i);
    return pages;
  }, [pagination.page, pagination.totalPages]);

  const netPeriod = Number(totalIncome) - Number(totalExpense);

  return (
    <div className="space-y-4 pb-12">
      {/* Top Header & Action Buttons */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-extrabold text-white tracking-tight">Riwayat Transaksi</h1>
          <p className="text-xs text-zinc-400">Filter periode bulanan & pencatatan arus kas</p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsCategoryModalOpen(true)}
            title="Kelola Kategori & Sub-Kategori"
            className="flex items-center gap-1.5 px-2.5 py-1.5 bg-zinc-800 hover:bg-zinc-750 text-zinc-200 font-semibold text-xs rounded-xl border border-zinc-700 transition-colors"
          >
            <Tag className="w-3.5 h-3.5 text-emerald-400" />
            <span>Kategori</span>
          </button>

          <button
            type="button"
            onClick={() => setIsImportModalOpen(true)}
            title="Impor dari Money Manager"
            className="flex items-center gap-1.5 px-2.5 py-1.5 bg-zinc-800 hover:bg-zinc-750 text-purple-400 font-semibold text-xs rounded-xl border border-zinc-700 transition-colors"
          >
            <UploadCloud className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Impor</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setEditTrx(null);
              setIsAddModalOpen(true);
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-black font-semibold text-xs rounded-xl shadow-lg transition-colors"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>Catat</span>
          </button>
        </div>
      </div>

      {/* Period / Month Selector Bar */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() =>
              navigateWithParams({ month: shiftMonth(activeMonth, -1, currentMonth), page: 1 })
            }
            aria-label="Bulan sebelumnya"
            className="p-1.5 rounded-xl bg-zinc-950 border border-zinc-800 text-zinc-300 hover:text-white hover:border-zinc-700 transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div className="relative">
            <label className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-bold text-white cursor-pointer hover:border-zinc-700 transition-colors">
              <Calendar className="w-3.5 h-3.5 text-emerald-400" />
              <span>{formatMonthLabel(activeMonth)}</span>
              <input
                type="month"
                aria-label="Pilih bulan"
                value={activeMonth === "ALL" ? currentMonth : activeMonth}
                onChange={(e) => {
                  if (e.target.value) {
                    navigateWithParams({ month: e.target.value, page: 1 });
                  }
                }}
                className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
              />
            </label>
          </div>

          <button
            type="button"
            onClick={() =>
              navigateWithParams({ month: shiftMonth(activeMonth, 1, currentMonth), page: 1 })
            }
            aria-label="Bulan berikutnya"
            className="p-1.5 rounded-xl bg-zinc-950 border border-zinc-800 text-zinc-300 hover:text-white hover:border-zinc-700 transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-1">
          {activeMonth !== currentMonth && (
            <button
              type="button"
              onClick={() => navigateWithParams({ month: currentMonth, page: 1 })}
              className="px-2.5 py-1.5 rounded-xl bg-zinc-950 border border-zinc-800 text-[11px] font-semibold text-zinc-300 hover:text-white transition-colors"
            >
              Bulan Ini
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              navigateWithParams({
                month: activeMonth === "ALL" ? currentMonth : "ALL",
                page: 1,
              })
            }
            className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition-colors ${
              activeMonth === "ALL"
                ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-400"
                : "bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200"
            }`}
          >
            Semua
          </button>
        </div>
      </div>

      {/* Period Summary Cards */}
      <div className="grid grid-cols-3 gap-2">
        <div className="bg-zinc-900 border border-zinc-800/80 rounded-2xl p-2.5">
          <div className="flex items-center gap-1 text-zinc-400 text-[10px] mb-0.5">
            <ArrowDownLeft className="w-3 h-3 text-emerald-400" />
            <span>Pemasukan</span>
          </div>
          <p className="text-xs font-bold text-emerald-400 truncate">
            {formatIDR(Number(totalIncome))}
          </p>
        </div>

        <div className="bg-zinc-900 border border-zinc-800/80 rounded-2xl p-2.5">
          <div className="flex items-center gap-1 text-zinc-400 text-[10px] mb-0.5">
            <ArrowUpRight className="w-3 h-3 text-rose-400" />
            <span>Pengeluaran</span>
          </div>
          <p className="text-xs font-bold text-rose-400 truncate">
            {formatIDR(Number(totalExpense))}
          </p>
        </div>

        <div className="bg-zinc-900 border border-zinc-800/80 rounded-2xl p-2.5">
          <div className="text-zinc-400 text-[10px] mb-0.5">Selisih Kas</div>
          <p
            className={`text-xs font-bold truncate ${
              netPeriod >= 0 ? "text-cyan-400" : "text-amber-400"
            }`}
          >
            {netPeriod >= 0 ? "+" : ""}
            {formatIDR(netPeriod)}
          </p>
        </div>
      </div>

      {/* Search Input */}
      <div className="relative">
        <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500" />
        <input
          type="text"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder="Cari catatan, kategori, atau nama akun..."
          className="w-full bg-zinc-900 border border-zinc-800 rounded-2xl pl-10 pr-12 py-2.5 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500 transition-colors"
        />
        {searchInput && (
          <button
            type="button"
            onClick={() => {
              setSearchInput("");
              navigateWithParams({ q: "", page: 1 });
            }}
            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[10px] text-zinc-400 hover:text-white"
          >
            Clear
          </button>
        )}
      </div>

      {/* Type Filter Tabs */}
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar py-0.5">
        {[
          { key: "ALL", label: "Semua" },
          { key: "EXPENSE", label: "Pengeluaran" },
          { key: "INCOME", label: "Pemasukan" },
          { key: "TRANSFER", label: "Transfer" },
          { key: "ADJUSTMENT", label: "Penyesuaian" },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => navigateWithParams({ type: tab.key, page: 1 })}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
              activeType === tab.key
                ? "bg-emerald-500 text-black shadow-md"
                : "bg-zinc-900 text-zinc-400 hover:text-zinc-200 border border-zinc-800"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Dropdown Filters: Akun & Kategori */}
      <div className="grid grid-cols-2 gap-2">
        <CustomSelect
          size="sm"
          value={activeAccountId}
          onChange={(val) => navigateWithParams({ accountId: val, page: 1 })}
          placeholder="Semua Akun"
          searchPlaceholder="Cari akun..."
          ariaLabel="Filter akun"
          options={[
            { value: "", label: "Semua Akun" },
            ...accounts.map((a) => ({
              value: a.id,
              label: a.name,
              subtitle: formatIDR(Number(a.currentBalance)),
              dotColor:
                a.accountClass === "LIABILITY"
                  ? "#f43f5e"
                  : a.type === "BANK"
                  ? "#3b82f6"
                  : a.type === "EWALLET"
                  ? "#06b6d4"
                  : "#10b981",
            })),
          ]}
        />

        <CustomSelect
          size="sm"
          value={activeCategoryId}
          onChange={(val) => navigateWithParams({ categoryId: val, page: 1 })}
          placeholder="Semua Kategori"
          searchPlaceholder="Cari kategori / sub-kategori..."
          ariaLabel="Filter kategori"
          options={[
            { value: "", label: "Semua Kategori" },
            ...buildCategorySelectOptions(categories),
          ]}
        />
      </div>

      {/* Result Count Bar */}
      <div className="flex items-center justify-between px-1 text-[11px] text-zinc-400">
        <span>
          Menampilkan <strong className="text-zinc-200">{startItem}–{endItem}</strong> dari{" "}
          <strong className="text-zinc-200">{pagination.totalCount}</strong> transaksi
        </span>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={() => {
              setSearchInput("");
              navigateWithParams({
                type: "ALL",
                accountId: "",
                categoryId: "",
                q: "",
                page: 1,
              });
            }}
            className="text-emerald-400 hover:underline font-semibold"
          >
            Reset Filter
          </button>
        )}
      </div>

      {/* Grouped Transactions List */}
      <div className="space-y-4">
        {groupedByDate.length === 0 ? (
          <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-8 text-center space-y-2.5">
            <p className="text-xs text-zinc-400">
              Tidak ada transaksi pada periode <strong>{formatMonthLabel(activeMonth)}</strong>
              {hasActiveFilters ? " dengan filter yang dipilih." : "."}
            </p>
            <div className="flex items-center justify-center gap-3">
              {activeMonth !== "ALL" && (
                <button
                  type="button"
                  onClick={() => navigateWithParams({ month: "ALL", page: 1 })}
                  className="text-xs text-emerald-400 hover:underline font-semibold"
                >
                  Lihat Semua Periode
                </button>
              )}
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput("");
                    navigateWithParams({
                      type: "ALL",
                      accountId: "",
                      categoryId: "",
                      q: "",
                      page: 1,
                    });
                  }}
                  className="text-xs text-zinc-300 hover:underline font-semibold"
                >
                  Reset Filter
                </button>
              )}
            </div>
          </div>
        ) : (
          groupedByDate.map((group) => (
            <div key={group.dateKey} className="space-y-2">
              {/* Date Group Header */}
              <div className="flex items-center justify-between px-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-zinc-400">
                  <Calendar className="w-3.5 h-3.5 text-zinc-500" />
                  <span>{formatHeaderDate(group.date)}</span>
                </div>
                <span className="text-[10px] text-zinc-500 font-medium">
                  {group.items.length} transaksi
                </span>
              </div>

              {/* Items in this Date */}
              <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-2.5 space-y-1.5">
                {group.items.map((t) => {
                  const isIncome = t.type === "INCOME";
                  const isTransfer = t.type === "TRANSFER";
                  const isAdjustment = t.type === "ADJUSTMENT";
                  const isAdjIn = isAdjustment && t.direction === "IN";

                  return (
                    <div
                      key={t.id}
                      onClick={() => handleCardClick(t)}
                      className="flex items-center justify-between p-3 bg-zinc-950/60 rounded-2xl border border-zinc-800/50 hover:border-zinc-700 transition-all cursor-pointer group"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 transition-transform group-hover:scale-105 ${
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
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <p className="text-xs font-semibold text-zinc-200 group-hover:text-white transition-colors truncate">
                              {t.note ||
                                t.category?.name ||
                                (isAdjustment ? "Penyesuaian Saldo" : "Transfer")}
                            </p>
                            {t.source === "SUBSCRIPTION" && (
                              <span className="text-[9px] bg-purple-500/10 text-purple-400 border border-purple-500/20 px-1 py-0.2 rounded font-medium">
                                Langganan
                              </span>
                            )}
                            {isAdjustment && (
                              <span className="text-[9px] bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 px-1 py-0.2 rounded font-medium">
                                Penyesuaian
                              </span>
                            )}
                          </div>
                          <p className="text-[10px] text-zinc-400 mt-0.5 truncate">
                            {t.account?.name}
                            {t.toAccount ? ` ➔ ${t.toAccount.name}` : ""}
                          </p>
                        </div>
                      </div>

                      <div className="text-right flex-shrink-0 ml-2">
                        <p
                          className={`text-xs font-bold ${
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
                            ? `+${formatIDR(Number(t.amount))}`
                            : isTransfer
                            ? formatIDR(Number(t.amount))
                            : isAdjustment
                            ? isAdjIn
                              ? `+${formatIDR(Number(t.amount))}`
                              : `-${formatIDR(Number(t.amount))}`
                            : `-${formatIDR(Number(t.amount))}`}
                        </p>
                        <p className="text-[10px] text-zinc-400">
                          {t.category?.name || (isAdjustment ? "Mutasi Saldo" : "Mutasi")}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Pagination Controls */}
      {pagination.totalPages > 1 && (
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-2.5 flex items-center justify-between gap-2">
          <button
            type="button"
            disabled={pagination.page <= 1}
            onClick={() => navigateWithParams({ page: pagination.page - 1 })}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-semibold text-zinc-300 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>Prev</span>
          </button>

          <div className="flex items-center gap-1">
            {pageNumbers.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => navigateWithParams({ page: p })}
                className={`min-w-[30px] h-7 rounded-lg text-xs font-bold transition-colors ${
                  p === pagination.page
                    ? "bg-emerald-500 text-black"
                    : "bg-zinc-950 text-zinc-400 hover:text-white border border-zinc-800"
                }`}
              >
                {p}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={pagination.page >= pagination.totalPages}
            onClick={() => navigateWithParams({ page: pagination.page + 1 })}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-semibold text-zinc-300 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            <span>Next</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Add / Edit Transaction Modal */}
      <TransactionModal
        isOpen={isAddModalOpen}
        onClose={() => {
          setIsAddModalOpen(false);
          setEditTrx(null);
        }}
        onSuccess={handleModalSuccess}
        accounts={accounts}
        categories={categories}
        editData={editTrx}
      />

      {/* Transaction Detail & Delete Modal */}
      <TransactionDetailModal
        isOpen={isDetailModalOpen}
        onClose={() => {
          setIsDetailModalOpen(false);
          setSelectedTrx(null);
        }}
        transaction={selectedTrx}
        onEdit={handleEditClick}
        onDeleteSuccess={handleModalSuccess}
      />

      {/* Money Manager Import Modal */}
      <MoneyManagerImportModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        onSuccess={handleModalSuccess}
      />

      {/* Category & Sub-Category Manager Modal */}
      <CategoryManageModal
        isOpen={isCategoryModalOpen}
        onClose={() => setIsCategoryModalOpen(false)}
        categories={categories}
        onSuccess={handleModalSuccess}
      />
    </div>
  );
}
