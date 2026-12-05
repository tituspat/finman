"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { CreditCard, Calendar, Layers, Plus, CheckCircle2, Trash2, ArrowRight } from "lucide-react";
import { formatIDR } from "@/lib/utils";
import AddInstallmentModal from "./AddInstallmentModal";
import TransactionModal, { AccountOption as TrxAccountOption, CategoryOption as TrxCategoryOption } from "@/components/transactions/TransactionModal";

interface CreditAccountItem {
  id: string;
  name: string;
  type: string;
  institution?: string | null;
  creditLimit: number | string | bigint;
  currentBalance: number | string | bigint;
  dueDay?: number | null;
  statementDay?: number | null;
}

interface InstallmentItem {
  id: string;
  name: string;
  totalPrincipal: number | string | bigint;
  tenorMonths: number;
  currentTenor: number;
  monthlyAmount: number | string | bigint;
  monthlyFee: number | string | bigint;
  status: string;
  accountId: string;
  categoryId: string;
  account?: any;
  category?: any;
}

interface DebtsViewProps {
  creditAccounts: CreditAccountItem[];
  allAccounts: TrxAccountOption[];
  categories: TrxCategoryOption[];
  installments: InstallmentItem[];
  totalLimit: string | number;
  totalOutstanding: string | number;
  totalMonthlyInstallments: string | number;
}

export default function DebtsView({
  creditAccounts,
  allAccounts,
  categories,
  installments,
  totalLimit,
  totalOutstanding,
  totalMonthlyInstallments,
}: DebtsViewProps) {
  const router = useRouter();

  const [isInstallmentModalOpen, setIsInstallmentModalOpen] = useState(false);
  const [isPayModalOpen, setIsPayModalOpen] = useState(false);
  const [selectedPayAccount, setSelectedPayAccount] = useState<string>("");
  const [loadingId, setLoadingId] = useState<string | null>(null);

  const limitNum = Number(totalLimit);
  const outNum = Number(totalOutstanding);
  const utilization = limitNum > 0 ? Math.min(100, Math.round((outNum / limitNum) * 100)) : 0;

  const handlePayBill = (accId: string) => {
    setSelectedPayAccount(accId);
    setIsPayModalOpen(true);
  };

  const handlePayoffInstallment = async (instId: string, name: string) => {
    if (!confirm(`Konfirmasi pelunasan lebih awal untuk "${name}"? Sisa limit kredit akan langsung dibuka kembali.`)) {
      return;
    }

    setLoadingId(instId);
    try {
      const res = await fetch(`/api/installments/${instId}/payoff`, { method: "POST" });
      if (res.ok) router.refresh();
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingId(null);
    }
  };

  const handleDeleteInstallment = async (instId: string, name: string) => {
    if (!confirm(`Hapus pencatatan cicilan "${name}"?`)) return;

    setLoadingId(instId);
    try {
      const res = await fetch(`/api/installments/${instId}`, { method: "DELETE" });
      if (res.ok) router.refresh();
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingId(null);
    }
  };

  return (
    <div className="space-y-4 pb-12">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-extrabold text-white tracking-tight">Hutang & Kredit</h1>
          <p className="text-xs text-zinc-400">Status limit kartu kredit, PayLater, dan cicilan</p>
        </div>
        <button
          type="button"
          onClick={() => setIsInstallmentModalOpen(true)}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-black font-semibold text-xs rounded-xl shadow-lg transition-colors"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span>Tambah Cicilan</span>
        </button>
      </div>

      {/* Overview Card */}
      <div className="bg-gradient-to-br from-zinc-900 to-zinc-950 border border-zinc-800 rounded-3xl p-4 shadow-xl">
        <div className="flex justify-between items-baseline mb-2">
          <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">Total Tagihan Berjalan</span>
          <span className="text-xl font-extrabold text-rose-400">{formatIDR(Number(totalOutstanding))}</span>
        </div>

        {/* Progress Bar Limit */}
        <div className="w-full h-2.5 bg-zinc-800 rounded-full overflow-hidden mb-2">
          <div
            className={`h-full ${
              utilization > 70 ? "bg-rose-500" : utilization >= 30 ? "bg-amber-500" : "bg-emerald-500"
            } transition-all duration-500`}
            style={{ width: `${utilization}%` }}
          />
        </div>
        <div className="flex justify-between items-center text-[11px] text-zinc-400">
          <span>Utilisasi: {utilization}%</span>
          <span>Sisa Limit: {formatIDR(Math.max(0, limitNum - outNum))}</span>
        </div>

        {/* Sub-stats */}
        <div className="grid grid-cols-2 gap-2 mt-3 pt-3 border-t border-zinc-800/80">
          <div className="bg-zinc-900/60 p-2.5 rounded-2xl border border-zinc-800/50">
            <p className="text-[10px] text-zinc-400">Total Limit Kredit</p>
            <p className="text-xs font-bold text-zinc-100">{formatIDR(Number(totalLimit))}</p>
          </div>
          <div className="bg-zinc-900/60 p-2.5 rounded-2xl border border-zinc-800/50">
            <p className="text-[10px] text-zinc-400">Beban Cicilan/Bulan</p>
            <p className="text-xs font-bold text-amber-400">{formatIDR(Number(totalMonthlyInstallments))}</p>
          </div>
        </div>
      </div>

      {/* Credit Accounts Section */}
      <div className="space-y-2">
        <h2 className="text-xs font-bold text-zinc-400 uppercase tracking-wider px-1">Akun Kredit & PayLater</h2>
        <div className="space-y-2.5">
          {creditAccounts.length === 0 ? (
            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 text-center text-xs text-zinc-500">
              Belum ada akun kredit terdaftar
            </div>
          ) : (
            creditAccounts.map((acc) => {
              const accBalance = Number(acc.currentBalance || 0);
              const accOut = accBalance < 0 ? -accBalance : 0;
              const accLimit = Number(acc.creditLimit || 0);

              return (
                <div key={acc.id} className="bg-zinc-900 border border-zinc-800 rounded-2xl p-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-xl bg-rose-500/10 text-rose-400 flex items-center justify-center">
                        <CreditCard className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-white">{acc.name}</p>
                        <p className="text-[10px] text-zinc-400">{acc.institution || acc.type}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-xs font-bold text-rose-400">{formatIDR(accOut)}</p>
                      <p className="text-[10px] text-zinc-400">Limit: {formatIDR(accLimit)}</p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-zinc-800/60 text-[11px] text-zinc-400">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-amber-400" />
                      Jatuh tempo tgl {acc.dueDay || "-"}
                    </span>
                    <button
                      type="button"
                      onClick={() => handlePayBill(acc.id)}
                      className="text-emerald-400 font-semibold hover:underline flex items-center gap-1"
                    >
                      <span>Bayar Tagihan</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Active Installments Section */}
      <div className="space-y-2">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-amber-400" />
            <h2 className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Cicilan Aktif</h2>
          </div>
          <span className="text-xs text-zinc-400">{installments.length} Cicilan</span>
        </div>

        <div className="space-y-2.5">
          {installments.length === 0 ? (
            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 text-center text-xs text-zinc-500">
              Belum ada cicilan aktif berjalan
            </div>
          ) : (
            installments.map((inst) => {
              const remainingMonths = Math.max(0, inst.tenorMonths - inst.currentTenor + 1);
              const remainingPrincipal = remainingMonths * Number(inst.monthlyAmount || 0);
              const progressPercent = Math.round((inst.currentTenor / inst.tenorMonths) * 100);

              return (
                <div key={inst.id} className="bg-zinc-900 border border-zinc-800 rounded-2xl p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-bold text-white">{inst.name}</p>
                      <p className="text-[10px] text-zinc-400">
                        {inst.account?.name} • {inst.category?.name}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs font-bold text-amber-400">{formatIDR(Number(inst.monthlyAmount))} / bln</p>
                      <p className="text-[10px] text-zinc-400">Sisa pokok: {formatIDR(remainingPrincipal)}</p>
                    </div>
                  </div>

                  {/* Tenor Progress Bar */}
                  <div>
                    <div className="flex justify-between items-center text-[10px] text-zinc-400 mb-1">
                      <span>
                        Bulan ke-{inst.currentTenor} dari {inst.tenorMonths}
                      </span>
                      <span>{remainingMonths} bulan lagi</span>
                    </div>
                    <div className="w-full h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                      <div className="h-full bg-amber-400 rounded-full" style={{ width: `${progressPercent}%` }} />
                    </div>
                  </div>

                  {/* Action buttons */}
                  <div className="flex items-center justify-end gap-2 pt-1 border-t border-zinc-800/60">
                    <button
                      type="button"
                      onClick={() => handlePayoffInstallment(inst.id, inst.name)}
                      disabled={loadingId === inst.id}
                      className="text-[10px] font-semibold text-emerald-400 hover:text-emerald-300 bg-emerald-500/10 px-2 py-1 rounded-lg transition-colors flex items-center gap-1"
                    >
                      <CheckCircle2 className="w-3 h-3" />
                      <span>Pelunasan Cepat</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDeleteInstallment(inst.id, inst.name)}
                      disabled={loadingId === inst.id}
                      className="text-[10px] text-zinc-500 hover:text-rose-400 p-1 rounded-lg transition-colors"
                      title="Hapus cicilan"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Add Installment Modal */}
      <AddInstallmentModal
        isOpen={isInstallmentModalOpen}
        onClose={() => setIsInstallmentModalOpen(false)}
        onSuccess={() => router.refresh()}
        creditAccounts={creditAccounts as any}
        categories={categories}
      />

      {/* Pay Credit Bill Modal (Transfer) */}
      <TransactionModal
        isOpen={isPayModalOpen}
        onClose={() => setIsPayModalOpen(false)}
        onSuccess={() => router.refresh()}
        accounts={allAccounts}
        categories={categories}
        initialType="TRANSFER"
      />
    </div>
  );
}

