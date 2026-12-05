"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Landmark, Smartphone, Banknote, CreditCard, SlidersHorizontal, Plus, Mail, Sparkles, PiggyBank, TrendingUp, Coins, EyeOff, ChevronRight, Settings2 } from "lucide-react";
import Link from "next/link";
import { formatIDR } from "@/lib/utils";
import EditBalanceModal, { AccountData, CategoryData } from "./EditBalanceModal";
import EditAccountModal from "./EditAccountModal";

interface AccountsListProps {
  accounts: AccountData[];
  categories: CategoryData[];
  totalAsset: string | number;
  totalInvestment?: string | number;
  totalDebt: string | number;
}

export default function AccountsList({
  accounts,
  categories,
  totalAsset,
  totalInvestment = 0,
  totalDebt,
}: AccountsListProps) {
  const router = useRouter();
  const [selectedAccount, setSelectedAccount] = useState<AccountData | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editDetailAccount, setEditDetailAccount] = useState<AccountData | null>(null);
  const [isEditDetailOpen, setIsEditDetailOpen] = useState(false);

  const handleOpenEdit = (acc: AccountData) => {
    setSelectedAccount(acc);
    setIsModalOpen(true);
  };

  const handleOpenDetailEdit = (acc: AccountData) => {
    setEditDetailAccount(acc);
    setIsEditDetailOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setSelectedAccount(null);
  };

  const handleCloseDetailEdit = () => {
    setIsEditDetailOpen(false);
    setEditDetailAccount(null);
  };

  const handleSuccess = () => {
    router.refresh();
  };

  const getIcon = (acc: AccountData) => {
    if (acc.icon === "PiggyBank" || acc.name.toUpperCase().includes("TABUNGAN RENCANA")) {
      return <PiggyBank className="w-4 h-4 text-amber-400" />;
    }
    if (acc.icon === "Bitcoin" || acc.icon === "Coins" || acc.name.toUpperCase().includes("CRYPTO")) {
      return <Coins className="w-4 h-4 text-amber-400" />;
    }
    if (acc.icon === "TrendingUp" || acc.name.toUpperCase().includes("SAHAM")) {
      return <TrendingUp className="w-4 h-4 text-purple-400" />;
    }

    switch (acc.type) {
      case "BANK":
        return <Landmark className="w-4 h-4 text-blue-400" />;
      case "EWALLET":
        return <Smartphone className="w-4 h-4 text-cyan-400" />;
      case "CREDIT_CARD":
      case "PAYLATER":
      case "LOAN":
        return <CreditCard className="w-4 h-4 text-rose-400" />;
      case "CASH":
      default:
        return <Banknote className="w-4 h-4 text-emerald-400" />;
    }
  };

  const isCryptoOrStock = (acc: AccountData) => {
    const n = acc.name.toUpperCase();
    const inst = (acc.institution || "").toUpperCase();
    return (
      n.includes("CRYPTO") ||
      n.includes("SAHAM") ||
      inst.includes("CRYPTO") ||
      inst.includes("SAHAM") ||
      acc.icon === "Bitcoin" ||
      acc.icon === "Coins" ||
      acc.icon === "TrendingUp"
    );
  };

  const assetAccounts = accounts.filter(
    (a) => a.accountClass === "ASSET" && a.includeInNetWorth !== false
  );
  const investmentAccounts = accounts.filter(
    (a) => a.accountClass === "ASSET" && a.includeInNetWorth === false
  );
  const creditAccounts = accounts.filter((a) => a.accountClass === "LIABILITY");

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-extrabold text-white tracking-tight">Wallet & Rekening</h1>
          <p className="text-xs text-zinc-400">Semua sumber dana dan akun kredit Anda</p>
        </div>
        <Link
          href="/accounts/new"
          className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-black font-semibold text-xs rounded-xl shadow-lg transition-colors"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span>Tambah</span>
        </Link>
      </div>

      {/* Auto-Sync Email Bank Banner */}
      <Link
        href="/automation/email"
        className="flex items-center justify-between p-3.5 rounded-2xl bg-gradient-to-r from-emerald-500/15 via-teal-500/10 to-zinc-900 border border-emerald-500/30 hover:border-emerald-500/50 transition-all"
      >
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
            <Mail className="w-4 h-4" />
          </div>
          <div>
            <p className="text-xs font-bold text-white flex items-center gap-1">
              Auto-Sync Email Bank (Opsi 2)
              <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
            </p>
            <p className="text-[11px] text-zinc-400">
              Catat otomatis transaksi BCA, Mandiri, BRI, BNI, Jago dari notifikasi email
            </p>
          </div>
        </div>
        <span className="text-[11px] font-bold text-emerald-400 shrink-0 ml-2">
          Atur →
        </span>
      </Link>

      {/* Liquid Asset Accounts Section */}
      <div className="space-y-2">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Aset Lancar (Kas, Bank & E-Wallet)</h2>
          <span className="text-xs font-bold text-emerald-400">{formatIDR(Number(totalAsset))}</span>
        </div>

        <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-3 space-y-2">
          {assetAccounts.length === 0 ? (
            <p className="text-xs text-zinc-500 py-4 text-center">Belum ada akun aset lancar</p>
          ) : (
            assetAccounts.map((acc) => (
              <div
                key={acc.id}
                className="flex items-center justify-between p-3 bg-zinc-950/60 rounded-2xl border border-zinc-800/50 hover:border-zinc-700/80 transition-colors"
              >
                <Link href={`/accounts/${acc.id}`} className="flex items-center gap-3 flex-1 min-w-0 group">
                  <div className="w-8 h-8 rounded-xl bg-zinc-800 flex items-center justify-center flex-shrink-0">
                    {getIcon(acc)}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white group-hover:text-emerald-400 transition-colors flex items-center gap-1">
                      <span className="truncate">{acc.name}</span>
                      <ChevronRight className="w-3 h-3 text-zinc-500 shrink-0" />
                    </p>
                    <p className="text-[10px] text-zinc-400 truncate">{acc.institution || acc.type}</p>
                  </div>
                </Link>

                <div className="flex items-center gap-2 shrink-0">
                  <Link href={`/accounts/${acc.id}`} className="text-right mr-1">
                    <p className="text-xs font-bold text-white">{formatIDR(Number(acc.currentBalance))}</p>
                    <p className="text-[10px] text-zinc-500">Saldo lancar</p>
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleOpenEdit(acc)}
                    title="Sesuaikan Saldo"
                    className="p-2 bg-zinc-800/80 hover:bg-zinc-750 text-zinc-300 hover:text-emerald-400 rounded-xl border border-zinc-700/60 transition-all"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenDetailEdit(acc)}
                    title="Edit Detail & Arsipkan Akun"
                    className="p-2 bg-zinc-800/80 hover:bg-zinc-750 text-zinc-400 hover:text-white rounded-xl border border-zinc-700/60 transition-all"
                  >
                    <Settings2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Savings & Investment Accounts Section (Excluded from Dashboard Liquid Net Worth) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-1.5">
            <h2 className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Tabungan Berjangka & Investasi</h2>
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-amber-500/10 border border-amber-500/20 text-[9px] text-amber-400 font-medium">
              <EyeOff className="w-2.5 h-2.5" /> Non-Likuid
            </span>
          </div>
          <span className="text-xs font-bold text-amber-400">{formatIDR(Number(totalInvestment))}</span>
        </div>

        <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-3 space-y-2">
          {investmentAccounts.length === 0 ? (
            <p className="text-xs text-zinc-500 py-4 text-center">Belum ada akun tabungan berjangka / investasi</p>
          ) : (
            investmentAccounts.map((acc) => {
              const hideAdjust = isCryptoOrStock(acc);
              return (
                <div
                  key={acc.id}
                  className="flex items-center justify-between p-3 bg-zinc-950/60 rounded-2xl border border-zinc-800/50 hover:border-zinc-700/80 transition-colors"
                >
                  <Link href={`/accounts/${acc.id}`} className="flex items-center gap-3 flex-1 min-w-0 group">
                    <div className="w-8 h-8 rounded-xl bg-amber-500/10 flex items-center justify-center flex-shrink-0">
                      {getIcon(acc)}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-white group-hover:text-amber-400 transition-colors flex items-center gap-1">
                        <span className="truncate">{acc.name}</span>
                        <ChevronRight className="w-3 h-3 text-zinc-500 shrink-0" />
                      </p>
                      <p className="text-[10px] text-zinc-400 truncate">{acc.institution || "Investasi / Tabungan"}</p>
                    </div>
                  </Link>

                  <div className="flex items-center gap-2 shrink-0">
                    <Link href={`/accounts/${acc.id}`} className="text-right mr-1">
                      <p className="text-xs font-bold text-amber-400">{formatIDR(Number(acc.currentBalance))}</p>
                      <p className="text-[10px] text-zinc-500">Lihat mutasi →</p>
                    </Link>
                    {!hideAdjust && (
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(acc)}
                        title="Sesuaikan Saldo"
                        className="p-2 bg-zinc-800/80 hover:bg-zinc-750 text-zinc-300 hover:text-amber-400 rounded-xl border border-zinc-700/60 transition-all"
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleOpenDetailEdit(acc)}
                      title="Edit Detail & Arsipkan Akun"
                      className="p-2 bg-zinc-800/80 hover:bg-zinc-750 text-zinc-400 hover:text-white rounded-xl border border-zinc-700/60 transition-all"
                    >
                      <Settings2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Credit Accounts Section */}
      <div className="space-y-2">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Kredit & Hutang</h2>
          <span className="text-xs font-bold text-rose-400">{formatIDR(Number(totalDebt))}</span>
        </div>

        <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-3 space-y-2">
          {creditAccounts.length === 0 ? (
            <p className="text-xs text-zinc-500 py-4 text-center">Belum ada akun kredit</p>
          ) : (
            creditAccounts.map((acc) => {
              const bal = Number(acc.currentBalance || 0);
              const out = bal < 0 ? -bal : 0;

              return (
                <div
                  key={acc.id}
                  className="flex items-center justify-between p-3 bg-zinc-950/60 rounded-2xl border border-zinc-800/50 hover:border-zinc-700/80 transition-colors"
                >
                  <Link href={`/accounts/${acc.id}`} className="flex items-center gap-3 flex-1 min-w-0 group">
                    <div className="w-8 h-8 rounded-xl bg-rose-500/10 flex items-center justify-center flex-shrink-0">
                      {getIcon(acc)}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-white group-hover:text-rose-400 transition-colors flex items-center gap-1">
                        <span className="truncate">{acc.name}</span>
                        <ChevronRight className="w-3 h-3 text-zinc-500 shrink-0" />
                      </p>
                      <p className="text-[10px] text-zinc-400 truncate">{acc.institution || acc.type}</p>
                    </div>
                  </Link>

                  <div className="flex items-center gap-2 shrink-0">
                    <Link href={`/accounts/${acc.id}`} className="text-right mr-1">
                      <p className="text-xs font-bold text-rose-400">{formatIDR(out)}</p>
                      <p className="text-[10px] text-zinc-400">Tagihan</p>
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleOpenEdit(acc)}
                      title="Sesuaikan Tagihan"
                      className="p-2 bg-zinc-800/80 hover:bg-zinc-750 text-zinc-300 hover:text-rose-400 rounded-xl border border-zinc-700/60 transition-all"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenDetailEdit(acc)}
                      title="Edit Detail & Arsipkan Akun"
                      className="p-2 bg-zinc-800/80 hover:bg-zinc-750 text-zinc-400 hover:text-white rounded-xl border border-zinc-700/60 transition-all"
                    >
                      <Settings2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Edit Balance Modal */}
      <EditBalanceModal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        account={selectedAccount}
        categories={categories}
        onSuccess={handleSuccess}
      />

      {/* Edit Account Metadata & Archive Modal */}
      <EditAccountModal
        isOpen={isEditDetailOpen}
        onClose={handleCloseDetailEdit}
        account={editDetailAccount}
        onSuccess={handleSuccess}
      />
    </div>
  );
}

