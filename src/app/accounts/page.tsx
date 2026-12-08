import React from "react";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import AccountsList from "@/components/accounts/AccountsList";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function AccountsPage() {
  let accounts: any[] = [];
  let categories: any[] = [];
  let totalAsset = BigInt(0);
  let totalInvestment = BigInt(0);
  let totalDebt = BigInt(0);
  let dbError: string | null = null;

  try {
    const user = await getCurrentUser();
    if (user) {
      const [items, catList] = await Promise.all([
        db.account.findMany({
          where: { userId: user.id, archivedAt: null },
          orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        }),
        db.category.findMany({
          where: { userId: user.id, archivedAt: null },
          orderBy: { name: "asc" },
        }),
      ]);

      accounts = items.map((a) => ({
        id: a.id,
        name: a.name,
        type: a.type,
        accountClass: a.accountClass,
        currentBalance: a.currentBalance.toString(),
        institution: a.institution,
        includeInNetWorth: a.includeInNetWorth,
        creditLimit: a.creditLimit ? a.creditLimit.toString() : null,
        statementDay: a.statementDay,
        dueDay: a.dueDay,
        dueReminderDays: a.dueReminderDays,
        icon: a.icon,
        color: a.color,
      }));

      categories = catList.map((c) => ({
        id: c.id,
        name: c.name,
        kind: c.kind,
        parentId: c.parentId,
        icon: c.icon,
        color: c.color,
      }));

      for (const a of items) {
        if (a.accountClass === "ASSET") {
          if (a.includeInNetWorth === false) {
            totalInvestment += a.currentBalance;
          } else {
            totalAsset += a.currentBalance;
          }
        } else if (a.accountClass === "LIABILITY") {
          const out = a.currentBalance < BigInt(0) ? -a.currentBalance : BigInt(0);
          totalDebt += out;
        }
      }
    }
  } catch (err: any) {
    console.error("AccountsPage load error:", err);
    dbError = err?.message || "Gagal memuat data akun dari database.";
  }

  return (
    <div className="space-y-4">
      {dbError && (
        <div className="p-3.5 rounded-2xl bg-rose-950/60 border border-rose-500/40 space-y-1.5">
          <p className="text-xs font-bold text-rose-300">Koneksi Database Gagal</p>
          <p className="text-[11px] text-rose-200/90 break-words font-mono">{dbError.slice(0, 260)}</p>
          <a
            href="/api/health"
            target="_blank"
            rel="noreferrer"
            className="inline-block text-[11px] font-bold text-amber-300 hover:underline"
          >
            Cek Detail di /api/health →
          </a>
        </div>
      )}
      <AccountsList
        accounts={accounts}
        categories={categories}
        totalAsset={totalAsset.toString()}
        totalInvestment={totalInvestment.toString()}
        totalDebt={totalDebt.toString()}
      />
    </div>
  );
}
