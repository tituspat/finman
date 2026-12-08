"use client";

import React, { useState, useEffect } from "react";
import { X, Check, AlertCircle, Archive, ShieldAlert, Eye, EyeOff } from "lucide-react";
import { AccountData } from "./EditBalanceModal";
import CustomSelect from "@/components/ui/CustomSelect";

interface EditAccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  account: AccountData | null;
  onSuccess: () => void;
  onArchived?: () => void;
}

export default function EditAccountModal({
  isOpen,
  onClose,
  account,
  onSuccess,
  onArchived,
}: EditAccountModalProps) {
  const [name, setName] = useState("");
  const [institution, setInstitution] = useState("");
  const [includeInNetWorth, setIncludeInNetWorth] = useState(true);
  const [creditLimitInput, setCreditLimitInput] = useState("");
  const [statementDay, setStatementDay] = useState("");
  const [dueDay, setDueDay] = useState("");
  const [dueReminderDays, setDueReminderDays] = useState("3");

  const [loading, setLoading] = useState(false);
  const [archiving, setArchiving] = useState(false);
  const [confirmArchive, setConfirmArchive] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && account) {
      setName(account.name || "");
      setInstitution(account.institution || "");
      setIncludeInNetWorth(account.includeInNetWorth !== false);
      const limitVal = Number(account.creditLimit || 0);
      setCreditLimitInput(limitVal > 0 ? limitVal.toLocaleString("id-ID") : "");
      setStatementDay(account.statementDay ? String(account.statementDay) : "");
      setDueDay(account.dueDay ? String(account.dueDay) : "");
      setDueReminderDays(account.dueReminderDays ? String(account.dueReminderDays) : "3");
      setConfirmArchive(false);
      setError(null);
    }
  }, [isOpen, account]);

  if (!isOpen || !account) return null;

  const isLiability = account.accountClass === "LIABILITY";

  const formatNumberInput = (val: string) => {
    const raw = val.replace(/\D/g, "");
    if (!raw) return "";
    return parseInt(raw, 10).toLocaleString("id-ID");
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError("Nama akun wajib diisi");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const payload: Record<string, any> = {
        name: name.trim(),
        institution: institution.trim() || null,
      };

      if (!isLiability) {
        payload.includeInNetWorth = includeInNetWorth;
      } else {
        payload.creditLimit = creditLimitInput
          ? parseInt(creditLimitInput.replace(/\D/g, ""), 10)
          : 0;
        payload.statementDay = statementDay ? parseInt(statementDay, 10) : null;
        payload.dueDay = dueDay ? parseInt(dueDay, 10) : null;
        payload.dueReminderDays = dueReminderDays ? parseInt(dueReminderDays, 10) : 3;
      }

      const res = await fetch(`/api/accounts/${account.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Gagal menyimpan perubahan akun");
      }

      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err?.message || "Terjadi kesalahan");
    } finally {
      setLoading(false);
    }
  };

  const handleArchive = async () => {
    setArchiving(true);
    setError(null);

    try {
      const res = await fetch(`/api/accounts/${account.id}`, {
        method: "DELETE",
      });
      const json = await res.json();

      if (!res.ok || !json.success) {
        throw new Error(json.error || "Gagal mengarsipkan akun");
      }

      onClose();
      if (onArchived) {
        onArchived();
      } else {
        onSuccess();
      }
    } catch (err: any) {
      setError(err?.message || "Terjadi kesalahan saat mengarsipkan");
      setConfirmArchive(false);
    } finally {
      setArchiving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-account-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !loading && !archiving) onClose();
      }}
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4"
    >
      <div className="w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[88dvh] flex flex-col overflow-hidden">
        {/* Sticky Header */}
        <div className="px-5 pt-3 pb-3 border-b border-zinc-800/80 shrink-0">
          <div className="flex justify-center mb-2.5 sm:hidden">
            <span className="w-10 h-1 rounded-full bg-zinc-700" />
          </div>
          <div className="flex items-center justify-between">
            <div>
              <h2 id="edit-account-title" className="text-sm font-extrabold text-white">
                Edit Detail Akun
              </h2>
              <p className="text-[11px] text-zinc-400">
                Ubah nama, institusi, pengaturan tampilan, atau arsipkan
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup modal"
              className="p-1.5 rounded-xl bg-zinc-800 text-zinc-400 hover:text-white transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto no-scrollbar px-5 py-4 space-y-4">
          {error && (
            <div className="flex items-start gap-2 p-3 bg-rose-500/10 border border-rose-500/30 rounded-2xl text-xs text-rose-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form id="edit-account-form" onSubmit={handleSave} className="space-y-3.5">
          {/* Nama Akun */}
          <div>
            <label className="text-xs font-semibold text-zinc-300 block mb-1">
              Nama Akun
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={50}
              required
              className="w-full bg-zinc-950 border border-zinc-800 rounded-2xl px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500"
            />
          </div>

          {/* Institusi / Keterangan */}
          <div>
            <label className="text-xs font-semibold text-zinc-300 block mb-1">
              Institusi / Label
            </label>
            <input
              type="text"
              value={institution}
              onChange={(e) => setInstitution(e.target.value)}
              maxLength={50}
              placeholder="Contoh: BCA, Mandiri, GoTo, Investasi Saham"
              className="w-full bg-zinc-950 border border-zinc-800 rounded-2xl px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500"
            />
          </div>

          {/* Toggle Include in Net Worth (Khusus ASSET) */}
          {!isLiability && (
            <div className="bg-zinc-950/70 border border-zinc-800 rounded-2xl p-3 flex items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <div
                  className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                    includeInNetWorth
                      ? "bg-emerald-500/15 text-emerald-400"
                      : "bg-amber-500/15 text-amber-400"
                  }`}
                >
                  {includeInNetWorth ? (
                    <Eye className="w-4 h-4" />
                  ) : (
                    <EyeOff className="w-4 h-4" />
                  )}
                </div>
                <div>
                  <p className="text-xs font-bold text-white">
                    {includeInNetWorth ? "Uang Lancar (Dashboard)" : "Tabungan / Investasi Non-Likuid"}
                  </p>
                  <p className="text-[10px] text-zinc-400 leading-relaxed">
                    {includeInNetWorth
                      ? "Saldo dihitung di Kekayaan Bersih Uang Lancar & Wallet Slider."
                      : "Disembunyikan dari uang lancar Dashboard, tampil di seksi Tabungan & Investasi."}
                  </p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={includeInNetWorth}
                onClick={() => setIncludeInNetWorth(!includeInNetWorth)}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                  includeInNetWorth ? "bg-emerald-500" : "bg-zinc-700"
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
                    includeInNetWorth ? "translate-x-5" : "translate-x-0"
                  }`}
                />
              </button>
            </div>
          )}

          {/* Field Khusus Liability (Limit & Tanggal Tagihan) */}
          {isLiability && (
            <div className="space-y-3 pt-1">
              <div>
                <label className="text-xs font-semibold text-zinc-300 block mb-1">
                  Limit Kredit
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-zinc-400">
                    Rp
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={creditLimitInput}
                    onChange={(e) => setCreditLimitInput(formatNumberInput(e.target.value))}
                    placeholder="0"
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-2xl pl-10 pr-3.5 py-2.5 text-sm font-bold text-white focus:outline-none focus:border-rose-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="text-[10px] text-zinc-400 block mb-1">Tgl Cetak</label>
                  <CustomSelect
                    size="sm"
                    accent="rose"
                    value={statementDay}
                    onChange={setStatementDay}
                    placeholder="-"
                    searchPlaceholder="Cari tgl..."
                    options={[
                      { value: "", label: "Tidak ada" },
                      ...Array.from({ length: 31 }, (_, i) => i + 1).map((d) => ({
                        value: String(d),
                        label: `Tgl ${d}`,
                      })),
                    ]}
                  />
                </div>

                <div>
                  <label className="text-[10px] text-zinc-400 block mb-1">Jatuh Tempo</label>
                  <CustomSelect
                    size="sm"
                    accent="rose"
                    value={dueDay}
                    onChange={setDueDay}
                    placeholder="-"
                    searchPlaceholder="Cari tgl..."
                    options={[
                      { value: "", label: "Tidak ada" },
                      ...Array.from({ length: 31 }, (_, i) => i + 1).map((d) => ({
                        value: String(d),
                        label: `Tgl ${d}`,
                      })),
                    ]}
                  />
                </div>

                <div>
                  <label className="text-[10px] text-zinc-400 block mb-1">Pengingat (H-)</label>
                  <CustomSelect
                    size="sm"
                    accent="rose"
                    searchable={false}
                    value={dueReminderDays}
                    onChange={setDueReminderDays}
                    options={[1, 2, 3, 5, 7].map((d) => ({
                      value: String(d),
                      label: `H-${d} hari`,
                    }))}
                  />
                </div>
              </div>
            </div>
          )}

          </form>

          {/* Danger Zone: Soft-Archive Account */}
          <div className="pt-3 border-t border-zinc-800/80 space-y-2">
            {!confirmArchive ? (
              <button
                type="button"
                onClick={() => setConfirmArchive(true)}
                className="w-full py-2.5 px-3 rounded-2xl bg-rose-500/10 hover:bg-rose-500/15 border border-rose-500/20 text-rose-400 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
              >
                <Archive className="w-3.5 h-3.5" />
                <span>Arsipkan Akun Ini</span>
              </button>
            ) : (
              <div className="p-3 rounded-2xl bg-rose-950/40 border border-rose-500/30 space-y-2.5">
                <div className="flex items-start gap-2 text-xs text-rose-200">
                  <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold">Arsipkan akun &quot;{account.name}&quot;?</p>
                    <p className="text-[11px] text-rose-300/80 mt-0.5">
                      Akun akan disembunyikan dari daftar aktif & saldo, namun seluruh riwayat transaksi lama tetap tersimpan aman.
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmArchive(false)}
                    disabled={archiving}
                    className="py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    onClick={handleArchive}
                    disabled={archiving}
                    className="py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold disabled:opacity-50"
                  >
                    {archiving ? "Mengarsipkan..." : "Ya, Arsipkan"}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Sticky Bottom Action Bar */}
        <div className="shrink-0 bg-zinc-900/95 backdrop-blur-md border-t border-zinc-800/80 px-5 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))] flex items-center gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={loading || archiving}
            className="px-4 py-3 rounded-2xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-semibold transition-colors disabled:opacity-50"
          >
            Batal
          </button>
          <button
            type="submit"
            form="edit-account-form"
            disabled={loading || archiving}
            className="flex-1 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-xs shadow-lg flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
          >
            <Check className="w-4 h-4 stroke-[2.5]" />
            <span>{loading ? "Menyimpan..." : "Simpan Perubahan"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
