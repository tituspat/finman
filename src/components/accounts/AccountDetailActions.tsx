"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Settings2 } from "lucide-react";
import TransactionModal, { AccountOption, CategoryOption } from "@/components/transactions/TransactionModal";
import EditAccountModal from "./EditAccountModal";
import { AccountData } from "./EditBalanceModal";

interface AccountDetailActionsProps {
  account: AccountData;
  allAccounts: AccountOption[];
  categories: CategoryOption[];
}

export default function AccountDetailActions({
  account,
  allAccounts,
  categories,
}: AccountDetailActionsProps) {
  const router = useRouter();
  const [isTrxOpen, setIsTrxOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);

  const isNonLiquid = account.accountClass === "ASSET" && account.includeInNetWorth === false;
  const isLiability = account.accountClass === "LIABILITY";

  // Untuk akun Non-Likuid (Tabungan Rencana, Crypto, Saham) atau Liability, default ke tab TRANSFER (setor / bayar tagihan)
  const defaultType = isNonLiquid || isLiability ? "TRANSFER" : "EXPENSE";
  const firstLiquidAsset = allAccounts.find(
    (a) => a.accountClass === "ASSET" && a.id !== account.id
  );

  const initialAccountId =
    isNonLiquid || isLiability ? firstLiquidAsset?.id || allAccounts[0]?.id : account.id;
  const initialToAccountId = isNonLiquid || isLiability ? account.id : undefined;

  return (
    <>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setIsEditOpen(true)}
          title="Edit Detail / Arsipkan Akun"
          className="p-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white rounded-xl border border-zinc-800 transition-colors"
        >
          <Settings2 className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => setIsTrxOpen(true)}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-black font-semibold text-xs rounded-xl shadow-lg transition-colors"
        >
          <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
          <span>{isNonLiquid ? "Setor / Tarik" : isLiability ? "Bayar / Catat" : "Catat / Transfer"}</span>
        </button>
      </div>

      <TransactionModal
        isOpen={isTrxOpen}
        onClose={() => setIsTrxOpen(false)}
        onSuccess={() => router.refresh()}
        accounts={allAccounts}
        categories={categories}
        initialType={defaultType}
        initialAccountId={initialAccountId}
        initialToAccountId={initialToAccountId}
      />

      <EditAccountModal
        isOpen={isEditOpen}
        onClose={() => setIsEditOpen(false)}
        account={account}
        onSuccess={() => router.refresh()}
        onArchived={() => {
          router.push("/accounts");
          router.refresh();
        }}
      />
    </>
  );
}
