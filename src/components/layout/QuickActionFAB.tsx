"use client";

import React, { useState } from "react";
import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import TransactionModal, { AccountOption, CategoryOption } from "@/components/transactions/TransactionModal";

export default function QuickActionFAB() {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [accounts, setAccounts] = useState<AccountOption[]>([]);
  const [categories, setCategories] = useState<CategoryOption[]>([]);

  const handleOpen = async () => {
    setIsOpen(true);
    try {
      const [accRes, catRes] = await Promise.all([
        fetch("/api/accounts", { cache: "no-store" }),
        fetch("/api/categories", { cache: "no-store" }),
      ]);
      const accJson = await accRes.json();
      const catJson = await catRes.json();

      if (accJson.success && Array.isArray(accJson.data)) {
        setAccounts(accJson.data);
      }
      if (catJson.success && Array.isArray(catJson.data)) {
        setCategories(catJson.data);
      }
    } catch (err) {
      console.error("Error loading accounts/categories for FAB:", err);
    }
  };

  const handleSuccess = () => {
    router.refresh();
  };

  return (
    <>
      <button
        type="button"
        onClick={handleOpen}
        aria-label="Catat Transaksi Cepat"
        className="fixed bottom-[4.25rem] right-4 sm:right-[calc(50%-220px)] z-40 w-12 h-12 rounded-full bg-emerald-500 hover:bg-emerald-400 text-black shadow-xl shadow-emerald-500/20 flex items-center justify-center transition-transform hover:scale-105 active:scale-95 group"
      >
        <Plus className="w-6 h-6 stroke-[2.5] transition-transform group-hover:rotate-90 duration-200" />
      </button>

      <TransactionModal
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        onSuccess={handleSuccess}
        accounts={accounts}
        categories={categories}
      />
    </>
  );
}

