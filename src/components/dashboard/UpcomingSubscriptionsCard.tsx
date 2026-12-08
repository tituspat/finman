"use client";

import React from "react";
import Link from "next/link";
import { Repeat, ChevronRight, Calendar } from "lucide-react";
import { formatIDR, formatDateID } from "@/lib/utils";

interface SubscriptionItem {
  id: string;
  name: string;
  amount: bigint | number;
  nextRunDate: Date | string;
  accountName: string;
  kind?: "INCOME" | "EXPENSE";
}

interface UpcomingSubsProps {
  subscriptions: SubscriptionItem[];
}

export default function UpcomingSubscriptionsCard({ subscriptions }: UpcomingSubsProps) {
  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-4 my-4">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center">
            <Repeat className="w-4 h-4" />
          </div>
          <h3 className="text-sm font-bold text-white tracking-tight">Jadwal Rutin Mendatang</h3>
        </div>
        <Link
          href="/subscriptions"
          className="text-xs text-emerald-400 hover:text-emerald-300 font-medium flex items-center gap-0.5"
        >
          Semua <ChevronRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {subscriptions.length === 0 ? (
        <p className="text-xs text-zinc-500 py-3 text-center">Belum ada jadwal rutin aktif</p>
      ) : (
        <div className="space-y-2">
          {subscriptions.map((sub) => {
            const isIncome = sub.kind === "INCOME";
            return (
              <div
                key={sub.id}
                className="flex items-center justify-between p-2.5 bg-zinc-950/60 rounded-2xl border border-zinc-800/50"
              >
                <div>
                  <p className="text-xs font-semibold text-zinc-200">{sub.name}</p>
                  <div className="flex items-center gap-2 text-[10px] text-zinc-400 mt-0.5">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3 h-3 text-emerald-400" />
                      {formatDateID(sub.nextRunDate)}
                    </span>
                    <span>•</span>
                    <span>{sub.accountName}</span>
                  </div>
                </div>
                <p className={`text-xs font-bold ${isIncome ? "text-emerald-400" : "text-rose-400"}`}>
                  {isIncome ? "+" : "-"}
                  {formatIDR(sub.amount)}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

