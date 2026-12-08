"use client";

import React, { useState, useEffect, useMemo } from "react";
import { X, Calendar, Check, AlertCircle, Clock, ShieldCheck, HelpCircle } from "lucide-react";
import { formatIDR, formatDateID } from "@/lib/utils";
import { calculateNextOccurrence, ScheduleType } from "@/lib/recurrence";
import CustomSelect from "@/components/ui/CustomSelect";

export interface AccountOption {
  id: string;
  name: string;
  type: string;
  accountClass: "ASSET" | "LIABILITY";
  currentBalance: number | string | bigint;
}

export interface CategoryOption {
  id: string;
  name: string;
  kind: "INCOME" | "EXPENSE";
}

export interface SubscriptionEditData {
  id: string;
  name: string;
  amount: number | string | bigint;
  accountId: string;
  categoryId: string;
  scheduleType: ScheduleType;
  interval: number;
  dayOfMonth?: number | null;
  weekOfMonth?: number | null;
  weekdays?: string | null;
  month?: number | null;
  mode: "AUTO" | "CONFIRM";
  status: string;
}

interface SubscriptionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  accounts: AccountOption[];
  categories: CategoryOption[];
  editData?: SubscriptionEditData | null;
}

export default function SubscriptionModal({
  isOpen,
  onClose,
  onSuccess,
  accounts,
  categories,
  editData,
}: SubscriptionModalProps) {
  const isEdit = !!editData;

  const [entryKind, setEntryKind] = useState<"EXPENSE" | "INCOME">("EXPENSE");
  const [name, setName] = useState("");
  const [amountInput, setAmountInput] = useState("");
  const [accountId, setAccountId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [scheduleType, setScheduleType] = useState<ScheduleType>("MONTHLY_DATE");
  const [dayOfMonth, setDayOfMonth] = useState<number>(1);
  const [weekOfMonth, setWeekOfMonth] = useState<number>(1);
  const [weekday, setWeekday] = useState<string>("1"); // 1 = Senin ... 7 = Minggu
  const [monthOfYear, setMonthOfYear] = useState<number>(1);
  const [mode, setMode] = useState<"AUTO" | "CONFIRM">("AUTO");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setError(null);
      if (editData) {
        const editCat = categories.find((c) => c.id === editData.categoryId);
        setEntryKind(editCat?.kind === "INCOME" ? "INCOME" : "EXPENSE");
        setName(editData.name);
        setAmountInput(Number(editData.amount).toLocaleString("id-ID"));
        setAccountId(editData.accountId);
        setCategoryId(editData.categoryId);
        setScheduleType(editData.scheduleType);
        setDayOfMonth(editData.dayOfMonth || 1);
        setWeekOfMonth(editData.weekOfMonth || 1);
        setWeekday(editData.weekdays ? editData.weekdays.split(",")[0] : "1");
        setMonthOfYear(editData.month || 1);
        setMode(editData.mode);
      } else {
        setEntryKind("EXPENSE");
        setName("");
        setAmountInput("");
        setScheduleType("MONTHLY_DATE");
        setDayOfMonth(new Date().getDate());
        setWeekOfMonth(1);
        setWeekday("1");
        setMonthOfYear(new Date().getMonth() + 1);
        setMode("AUTO");

        if (accounts.length > 0) setAccountId(accounts[0].id);

        const subCat = categories.find((c) => c.name.toLowerCase().includes("langganan") || c.kind === "EXPENSE");
        if (subCat) setCategoryId(subCat.id);
        else if (categories.length > 0) setCategoryId(categories[0].id);
      }
    }
  }, [isOpen, editData, accounts, categories]);

  // Live preview of next 3 occurrences
  const projectedOccurrences = useMemo(() => {
    try {
      const dates: Date[] = [];
      let cursor = new Date();

      const params = {
        scheduleType,
        interval: 1,
        dayOfMonth: scheduleType === "MONTHLY_DATE" || scheduleType === "YEARLY" ? dayOfMonth : null,
        weekOfMonth: scheduleType === "MONTHLY_WEEKDAY" ? weekOfMonth : null,
        weekdays: scheduleType === "MONTHLY_WEEKDAY" || scheduleType === "WEEKLY" ? weekday : null,
        month: scheduleType === "YEARLY" ? monthOfYear : null,
        startDate: new Date(),
      };

      for (let i = 0; i < 3; i++) {
        const next = calculateNextOccurrence(params, cursor);
        dates.push(next);
        // Advance cursor to next day
        cursor = new Date(next.getTime() + 86400000);
      }

      return dates;
    } catch (e) {
      return [];
    }
  }, [scheduleType, dayOfMonth, weekOfMonth, weekday, monthOfYear]);

  if (!isOpen) return null;

  const handleAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/\D/g, "");
    if (!raw) {
      setAmountInput("");
      return;
    }
    setAmountInput(parseInt(raw, 10).toLocaleString("id-ID"));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const rawAmount = parseInt(amountInput.replace(/\D/g, ""), 10);
    if (!name.trim()) {
      setError("Nama langganan wajib diisi");
      return;
    }
    if (!rawAmount || rawAmount <= 0) {
      setError("Nominal biaya langganan harus lebih dari 0");
      return;
    }
    if (!accountId) {
      setError("Pilih akun sumber pemotongan dana");
      return;
    }
    if (!categoryId) {
      setError("Pilih kategori pengeluaran");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const payload: any = {
        name: name.trim(),
        amount: rawAmount,
        accountId,
        categoryId,
        scheduleType,
        interval: 1,
        mode,
      };

      if (scheduleType === "MONTHLY_DATE") {
        payload.dayOfMonth = dayOfMonth;
      } else if (scheduleType === "MONTHLY_WEEKDAY") {
        payload.weekOfMonth = weekOfMonth;
        payload.weekdays = weekday;
      } else if (scheduleType === "WEEKLY") {
        payload.weekdays = weekday;
      } else if (scheduleType === "YEARLY") {
        payload.month = monthOfYear;
        payload.dayOfMonth = dayOfMonth;
      }

      const url = isEdit ? `/api/subscriptions/${editData.id}` : "/api/subscriptions";
      const method = isEdit ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Gagal menyimpan langganan");
      }

      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err?.message || "Terjadi kesalahan saat menyimpan");
    } finally {
      setLoading(false);
    }
  };

  const weekdaysList = [
    { val: "1", label: "Senin" },
    { val: "2", label: "Selasa" },
    { val: "3", label: "Rabu" },
    { val: "4", label: "Kamis" },
    { val: "5", label: "Jumat" },
    { val: "6", label: "Sabtu" },
    { val: "7", label: "Minggu" },
  ];

  const monthsList = [
    "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember"
  ];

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
          <div>
            <h2 className="text-base font-extrabold text-white">
              {isEdit ? "Edit Jadwal Rutin" : "Tambah Jadwal Rutin"}
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              {entryKind === "INCOME"
                ? "Atur jadwal pendapatan masuk otomatis (mis. Gaji)"
                : "Atur jadwal pemotongan saldo otomatis"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Toggle Jenis Jadwal: Pengeluaran vs Pemasukan */}
        <div className="grid grid-cols-2 gap-1.5 bg-zinc-950 p-1 rounded-2xl border border-zinc-800">
          <button
            type="button"
            onClick={() => {
              setEntryKind("EXPENSE");
              const expCat = categories.find((c) => c.kind === "EXPENSE");
              if (expCat) setCategoryId(expCat.id);
            }}
            className={`py-2 text-xs font-bold rounded-xl transition-all ${
              entryKind === "EXPENSE"
                ? "bg-purple-600 text-white shadow-md"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            Pengeluaran Rutin
          </button>
          <button
            type="button"
            onClick={() => {
              setEntryKind("INCOME");
              const incCat =
                categories.find((c) => c.kind === "INCOME" && c.name.toLowerCase().includes("gaji")) ||
                categories.find((c) => c.kind === "INCOME");
              if (incCat) setCategoryId(incCat.id);
            }}
            className={`py-2 text-xs font-bold rounded-xl transition-all ${
              entryKind === "INCOME"
                ? "bg-emerald-500 text-black shadow-md"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            Pemasukan Rutin
          </button>
        </div>

        {error && (
          <div className="flex items-center gap-2 p-3 bg-rose-500/10 border border-rose-500/20 text-rose-400 rounded-2xl text-xs">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {/* Nama & Nominal */}
          <div className="bg-zinc-950/80 border border-zinc-800/80 rounded-2xl p-3.5 space-y-3">
            <div>
              <label className="text-xs font-semibold text-zinc-300 block mb-1">
                {entryKind === "INCOME" ? "Nama Pendapatan Rutin" : "Nama Layanan / Langganan"}
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={
                  entryKind === "INCOME"
                    ? "Contoh: Gaji Bulanan, Tunjangan, Pendapatan Sewa"
                    : "Contoh: Netflix, Spotify, Internet Indihome, BPJS"
                }
                className="w-full bg-zinc-900 border border-zinc-700/80 rounded-xl px-3 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500"
                required
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-zinc-300 block mb-1">
                {entryKind === "INCOME" ? "Nominal Masuk / Periode" : "Nominal Biaya / Periode"}
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-zinc-400">Rp</span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={amountInput}
                  onChange={handleAmountChange}
                  placeholder="0"
                  className="w-full bg-zinc-900 border border-zinc-700/80 rounded-xl pl-9 pr-3 py-2 text-sm font-bold text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500"
                  required
                />
              </div>
            </div>
          </div>

          {/* Akun & Kategori */}
          <div className="bg-zinc-950/80 border border-zinc-800/80 rounded-2xl p-3.5 space-y-3">
            <div>
              <label className="text-xs font-semibold text-zinc-300 block mb-1">
                {entryKind === "INCOME" ? "Rekening / Wallet Tujuan" : "Sumber Rekening / Wallet"}
              </label>
              <CustomSelect
                accent="emerald"
                value={accountId}
                onChange={setAccountId}
                placeholder="Pilih Akun..."
                searchPlaceholder="Cari rekening / wallet..."
                options={accounts.map((a) => ({
                  value: a.id,
                  label: a.name,
                  subtitle: `Saldo: ${formatIDR(Number(a.currentBalance))}`,
                  badge: a.type,
                  dotColor:
                    a.accountClass === "LIABILITY"
                      ? "#f43f5e"
                      : a.type === "BANK"
                      ? "#3b82f6"
                      : a.type === "EWALLET"
                      ? "#06b6d4"
                      : "#10b981",
                }))}
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-zinc-300 block mb-1">
                {entryKind === "INCOME" ? "Kategori Pemasukan" : "Kategori Pengeluaran"}
              </label>
              <CustomSelect
                accent={entryKind === "INCOME" ? "emerald" : "purple"}
                value={categoryId}
                onChange={setCategoryId}
                placeholder="Pilih Kategori..."
                searchPlaceholder="Cari kategori..."
                options={categories
                  .filter((c) => c.kind === entryKind)
                  .map((c) => ({
                    value: c.id,
                    label: c.name,
                    dotColor: entryKind === "INCOME" ? "#10b981" : "#8b5cf6",
                  }))}
              />
            </div>
          </div>

          {/* Pola Jadwal (Schedule Type) */}
          <div className="bg-zinc-950/80 border border-zinc-800/80 rounded-2xl p-3.5 space-y-3">
            <label className="text-xs font-semibold text-zinc-300 block">Frekuensi Jadwal Pemotongan</label>
            <div className="grid grid-cols-2 gap-1.5">
              {[
                { val: "MONTHLY_DATE", label: "Tanggal Bulanan" },
                { val: "MONTHLY_WEEKDAY", label: "Hari di Minggu ke-X" },
                { val: "WEEKLY", label: "Mingguan" },
                { val: "YEARLY", label: "Tahunan" },
              ].map((opt) => (
                <button
                  key={opt.val}
                  type="button"
                  onClick={() => setScheduleType(opt.val as ScheduleType)}
                  className={`py-2 px-2.5 text-[11px] font-semibold rounded-xl border transition-all text-left ${
                    scheduleType === opt.val
                      ? "bg-purple-500/10 border-purple-500 text-purple-300"
                      : "bg-zinc-900 border-zinc-800 text-zinc-400 hover:border-zinc-700"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Parameter Spesifik Jadwal */}
            {scheduleType === "MONTHLY_DATE" && (
              <div>
                <label className="text-[11px] text-zinc-400 block mb-1">Setiap Tanggal:</label>
                <CustomSelect
                  size="sm"
                  accent="purple"
                  value={String(dayOfMonth)}
                  onChange={(val) => setDayOfMonth(parseInt(val, 10))}
                  searchPlaceholder="Cari tanggal (1-31)..."
                  options={Array.from({ length: 31 }, (_, i) => i + 1).map((d) => ({
                    value: String(d),
                    label: `Tanggal ${d} setiap bulan`,
                  }))}
                />
              </div>
            )}

            {scheduleType === "MONTHLY_WEEKDAY" && (
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] text-zinc-400 block mb-1">Minggu ke:</label>
                  <CustomSelect
                    size="sm"
                    accent="purple"
                    searchable={false}
                    value={String(weekOfMonth)}
                    onChange={(val) => setWeekOfMonth(parseInt(val, 10))}
                    options={[
                      { value: "1", label: "Minggu ke-1" },
                      { value: "2", label: "Minggu ke-2" },
                      { value: "3", label: "Minggu ke-3" },
                      { value: "4", label: "Minggu ke-4" },
                      { value: "-1", label: "Minggu Terakhir" },
                    ]}
                  />
                </div>
                <div>
                  <label className="text-[11px] text-zinc-400 block mb-1">Hari:</label>
                  <CustomSelect
                    size="sm"
                    accent="purple"
                    searchable={false}
                    value={weekday}
                    onChange={setWeekday}
                    options={weekdaysList.map((w) => ({
                      value: w.val,
                      label: `Hari ${w.label}`,
                    }))}
                  />
                </div>
              </div>
            )}

            {scheduleType === "WEEKLY" && (
              <div>
                <label className="text-[11px] text-zinc-400 block mb-1">Setiap Hari:</label>
                <CustomSelect
                  size="sm"
                  accent="purple"
                  searchable={false}
                  value={weekday}
                  onChange={setWeekday}
                  options={weekdaysList.map((w) => ({
                    value: w.val,
                    label: `Setiap ${w.label}`,
                  }))}
                />
              </div>
            )}

            {scheduleType === "YEARLY" && (
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] text-zinc-400 block mb-1">Bulan:</label>
                  <CustomSelect
                    size="sm"
                    accent="purple"
                    value={String(monthOfYear)}
                    onChange={(val) => setMonthOfYear(parseInt(val, 10))}
                    searchPlaceholder="Cari bulan..."
                    options={monthsList.map((m, idx) => ({
                      value: String(idx + 1),
                      label: m,
                    }))}
                  />
                </div>
                <div>
                  <label className="text-[11px] text-zinc-400 block mb-1">Tanggal:</label>
                  <CustomSelect
                    size="sm"
                    accent="purple"
                    value={String(dayOfMonth)}
                    onChange={(val) => setDayOfMonth(parseInt(val, 10))}
                    searchPlaceholder="Cari tgl..."
                    options={Array.from({ length: 31 }, (_, i) => i + 1).map((d) => ({
                      value: String(d),
                      label: `Tgl ${d}`,
                    }))}
                  />
                </div>
              </div>
            )}

            {/* LIVE 3 NEXT OCCURRENCES PREVIEW */}
            <div className="bg-zinc-900/90 border border-zinc-800 rounded-xl p-3 space-y-1.5">
              <span className="text-[10px] font-bold text-purple-400 uppercase tracking-wider flex items-center gap-1">
                <Clock className="w-3 h-3" />
                Live Preview 3 Pemotongan Berikutnya:
              </span>
              <div className="space-y-1">
                {projectedOccurrences.map((date, idx) => (
                  <div key={idx} className="flex justify-between items-center text-[11px] text-zinc-300">
                    <span className="text-zinc-500">#{idx + 1}</span>
                    <span className="font-semibold">{formatDateID(date)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Mode Eksekusi: AUTO vs CONFIRM */}
          <div className="bg-zinc-950/80 border border-zinc-800/80 rounded-2xl p-3.5 space-y-2">
            <label className="text-xs font-semibold text-zinc-300 block">Mode Pemotongan Saldo</label>
            <div className="grid grid-cols-2 gap-2">
              <label
                onClick={() => setMode("AUTO")}
                className={`p-2.5 rounded-xl border cursor-pointer text-xs transition-all ${
                  mode === "AUTO"
                    ? "bg-emerald-500/10 border-emerald-500 text-white"
                    : "bg-zinc-900 border-zinc-800 text-zinc-400"
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold text-emerald-400">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Otomatis (AUTO)</span>
                </div>
                <p className="text-[10px] text-zinc-400 mt-1 leading-tight">
                  Langsung dipotong otomatis oleh background scheduler.
                </p>
              </label>

              <label
                onClick={() => setMode("CONFIRM")}
                className={`p-2.5 rounded-xl border cursor-pointer text-xs transition-all ${
                  mode === "CONFIRM"
                    ? "bg-amber-500/10 border-amber-500 text-white"
                    : "bg-zinc-900 border-zinc-800 text-zinc-400"
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold text-amber-400">
                  <Clock className="w-3.5 h-3.5" />
                  <span>Konfirmasi (CONFIRM)</span>
                </div>
                <p className="text-[10px] text-zinc-400 mt-1 leading-tight">
                  Kirim notifikasi & tunggu persetujuan Anda terlebih dahulu.
                </p>
              </label>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="flex-1 py-3 bg-zinc-800 hover:bg-zinc-750 text-zinc-300 font-semibold text-xs rounded-xl transition-colors"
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
                  <span>{isEdit ? "Update Jadwal" : "Simpan Jadwal"}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

