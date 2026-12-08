import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { formatIDR, formatDateID } from "@/lib/utils";
import AccountDetailActions from "@/components/accounts/AccountDetailActions";
import {
  ArrowLeft,
  ArrowDownLeft,
  ArrowUpRight,
  ArrowRightLeft,
  PiggyBank,
  Coins,
  TrendingUp,
  Landmark,
  Smartphone,
  Banknote,
  CreditCard,
  EyeOff,
} from "lucide-react";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function AccountDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const user = await getCurrentUser();
  if (!user) return notFound();

  const account = await db.account.findFirst({
    where: { id: params.id, userId: user.id, archivedAt: null },
  });

  if (!account) return notFound();

  // Ambil semua mutasi terkait akun ini, daftar semua akun, dan kategori secara paralel
  const [transactions, allAccounts, categories] = await Promise.all([
    db.transaction.findMany({
      where: {
        userId: user.id,
        deletedAt: null,
        OR: [{ accountId: account.id }, { toAccountId: account.id }],
      },
      include: {
        account: true,
        toAccount: true,
        category: true,
      },
      orderBy: { occurredAt: "desc" },
      take: 50,
    }),
    db.account.findMany({
      where: { userId: user.id, archivedAt: null },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    }),
    db.category.findMany({
      where: { userId: user.id, archivedAt: null },
      orderBy: { name: "asc" },
    }),
  ]);

  const serializedAccount = {
    id: account.id,
    name: account.name,
    type: account.type,
    accountClass: account.accountClass,
    currentBalance: account.currentBalance.toString(),
    institution: account.institution,
    includeInNetWorth: account.includeInNetWorth,
    creditLimit: account.creditLimit ? account.creditLimit.toString() : null,
    statementDay: account.statementDay,
    dueDay: account.dueDay,
    dueReminderDays: account.dueReminderDays,
    icon: account.icon,
    color: account.color,
  };

  const serializedAllAccounts = allAccounts.map((a) => ({
    id: a.id,
    name: a.name,
    type: a.type,
    accountClass: a.accountClass,
    currentBalance: a.currentBalance.toString(),
    institution: a.institution,
  }));

  const serializedCategories = categories.map((c) => ({
    id: c.id,
    name: c.name,
    kind: c.kind,
    parentId: c.parentId,
    icon: c.icon,
    color: c.color,
  }));

  // Hitung total masuk & keluar pada akun ini
  let totalIn = BigInt(0);
  let totalOut = BigInt(0);

  for (const trx of transactions) {
    if (trx.type === "TRANSFER") {
      if (trx.toAccountId === account.id) {
        totalIn += trx.amount;
      } else if (trx.accountId === account.id) {
        totalOut += trx.amount;
      }
    } else if (trx.type === "INCOME" || (trx.type === "ADJUSTMENT" && trx.direction === "IN")) {
      totalIn += trx.amount;
    } else if (trx.type === "EXPENSE" || (trx.type === "ADJUSTMENT" && trx.direction === "OUT")) {
      totalOut += trx.amount;
    }
  }

  const isNonLiquid = account.accountClass === "ASSET" && account.includeInNetWorth === false;
  const isLiability = account.accountClass === "LIABILITY";

  const renderIcon = () => {
    const n = account.name.toUpperCase();
    if (account.icon === "PiggyBank" || n.includes("TABUNGAN RENCANA")) {
      return <PiggyBank className="w-6 h-6 text-amber-400" />;
    }
    if (account.icon === "Coins" || account.icon === "Bitcoin" || n.includes("CRYPTO")) {
      return <Coins className="w-6 h-6 text-amber-400" />;
    }
    if (account.icon === "TrendingUp" || n.includes("SAHAM")) {
      return <TrendingUp className="w-6 h-6 text-purple-400" />;
    }
    switch (account.type) {
      case "BANK":
        return <Landmark className="w-6 h-6 text-blue-400" />;
      case "EWALLET":
        return <Smartphone className="w-6 h-6 text-cyan-400" />;
      case "CREDIT_CARD":
      case "PAYLATER":
      case "LOAN":
        return <CreditCard className="w-6 h-6 text-rose-400" />;
      default:
        return <Banknote className="w-6 h-6 text-emerald-400" />;
    }
  };

  return (
    <div className="space-y-4 pb-10">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link
            href="/accounts"
            className="p-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <h1 className="text-lg font-extrabold text-white tracking-tight">{account.name}</h1>
            <p className="text-xs text-zinc-400">{account.institution || account.type}</p>
          </div>
        </div>

        <AccountDetailActions
          account={serializedAccount}
          allAccounts={serializedAllAccounts}
          categories={serializedCategories}
        />
      </div>

      {/* Main Balance Card */}
      <div className="bg-gradient-to-br from-zinc-900 to-zinc-950 border border-zinc-800 rounded-3xl p-5 shadow-xl space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-zinc-800/80 border border-zinc-700/50 flex items-center justify-center">
              {renderIcon()}
            </div>
            <div>
              <span className="text-[11px] font-medium text-zinc-400 uppercase tracking-wider block">
                {isNonLiquid
                  ? "Saldo Tabungan / Investasi"
                  : isLiability
                  ? "Tagihan Berjalan"
                  : "Saldo Tersedia"}
              </span>
              <h2
                className={`text-2xl font-extrabold tracking-tight ${
                  isNonLiquid
                    ? "text-amber-400"
                    : isLiability
                    ? "text-rose-400"
                    : "text-white"
                }`}
              >
                {formatIDR(
                  isLiability && account.currentBalance < BigInt(0)
                    ? -account.currentBalance
                    : account.currentBalance
                )}
              </h2>
            </div>
          </div>

          {isNonLiquid && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-500/10 border border-amber-500/20 text-[10px] text-amber-400 font-semibold">
              <EyeOff className="w-3 h-3" /> Non-Likuid
            </span>
          )}
        </div>

        {/* Summary In / Out */}
        <div className="grid grid-cols-2 gap-3 pt-3 border-t border-zinc-800/80">
          <div className="bg-zinc-900/60 rounded-2xl p-3 border border-zinc-800/50">
            <div className="flex items-center gap-1.5 text-zinc-400 text-[11px] mb-1">
              <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-400" />
              <span>Total Setoran / Masuk</span>
            </div>
            <p className="font-bold text-sm text-emerald-400">{formatIDR(totalIn)}</p>
          </div>

          <div className="bg-zinc-900/60 rounded-2xl p-3 border border-zinc-800/50">
            <div className="flex items-center gap-1.5 text-zinc-400 text-[11px] mb-1">
              <ArrowUpRight className="w-3.5 h-3.5 text-rose-400" />
              <span>Total Penarikan / Keluar</span>
            </div>
            <p className="font-bold text-sm text-rose-400">{formatIDR(totalOut)}</p>
          </div>
        </div>
      </div>

      {/* Mutation History */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-xs font-bold text-zinc-400 uppercase tracking-wider">
            Riwayat Mutasi & Setoran ({transactions.length})
          </h3>
        </div>

        {transactions.length === 0 ? (
          <div className="bg-zinc-900/60 border border-zinc-800/80 rounded-3xl p-8 text-center space-y-2">
            <p className="text-xs text-zinc-400 font-medium">
              Belum ada riwayat setoran atau transaksi di akun {account.name}.
            </p>
            <p className="text-[11px] text-zinc-500">
              Gunakan menu <strong>Transaksi Baru → Transfer</strong> untuk mencatat setoran dari rekening bank ke akun ini.
            </p>
          </div>
        ) : (
          <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-2 space-y-1">
            {transactions.map((trx) => {
              const isIncomingTransfer = trx.type === "TRANSFER" && trx.toAccountId === account.id;
              const isOutgoingTransfer = trx.type === "TRANSFER" && trx.accountId === account.id;
              const isPositive =
                isIncomingTransfer ||
                trx.type === "INCOME" ||
                (trx.type === "ADJUSTMENT" && trx.direction === "IN");

              let title = trx.note || trx.category?.name || "Transaksi";
              let subtitle = formatDateID(trx.occurredAt);

              if (isIncomingTransfer) {
                title = trx.note || `Setoran dari ${trx.account.name}`;
                subtitle = `Transfer Masuk • ${formatDateID(trx.occurredAt)}`;
              } else if (isOutgoingTransfer) {
                title = trx.note || `Transfer ke ${trx.toAccount?.name || "Akun Lain"}`;
                subtitle = `Transfer Keluar • ${formatDateID(trx.occurredAt)}`;
              }

              return (
                <div
                  key={trx.id}
                  className="flex items-center justify-between p-3 rounded-2xl hover:bg-zinc-800/40 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        trx.type === "TRANSFER"
                          ? "bg-blue-500/10 text-blue-400"
                          : isPositive
                          ? "bg-emerald-500/10 text-emerald-400"
                          : "bg-rose-500/10 text-rose-400"
                      }`}
                    >
                      {trx.type === "TRANSFER" ? (
                        <ArrowRightLeft className="w-4 h-4" />
                      ) : isPositive ? (
                        <ArrowDownLeft className="w-4 h-4" />
                      ) : (
                        <ArrowUpRight className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-zinc-100 truncate">{title}</p>
                      <p className="text-[10px] text-zinc-400 truncate">{subtitle}</p>
                    </div>
                  </div>

                  <span
                    className={`text-xs font-bold shrink-0 ml-2 ${
                      isPositive ? "text-emerald-400" : "text-rose-400"
                    }`}
                  >
                    {isPositive ? "+" : "-"}
                    {formatIDR(trx.amount)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

