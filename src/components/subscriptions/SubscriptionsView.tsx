"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Repeat,
  Calendar,
  Clock,
  Plus,
  Play,
  Pause,
  SkipForward,
  Edit2,
  Trash2,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";
import { formatIDR, formatDateID } from "@/lib/utils";
import SubscriptionModal, { AccountOption, CategoryOption, SubscriptionEditData } from "./SubscriptionModal";

interface SubscriptionItem {
  id: string;
  name: string;
  amount: number | string | bigint;
  accountId: string;
  categoryId: string;
  scheduleType: string;
  interval: number;
  dayOfMonth?: number | null;
  weekOfMonth?: number | null;
  weekdays?: string | null;
  month?: number | null;
  nextRunDate: string | Date;
  status: "ACTIVE" | "PAUSED" | "ENDED";
  mode: "AUTO" | "CONFIRM";
  account?: any;
  category?: any;
  runs?: any[];
}

interface SubscriptionsViewProps {
  initialSubscriptions: SubscriptionItem[];
  accounts: AccountOption[];
  categories: CategoryOption[];
  totalMonthlyCost: string | number;
}

export default function SubscriptionsView({
  initialSubscriptions,
  accounts,
  categories,
  totalMonthlyCost,
}: SubscriptionsViewProps) {
  const router = useRouter();

  const [filterTab, setFilterTab] = useState<"ALL" | "ACTIVE" | "PAUSED">("ALL");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editData, setEditData] = useState<SubscriptionEditData | null>(null);
  const [loadingId, setLoadingId] = useState<string | null>(null);

  const filteredSubscriptions = initialSubscriptions.filter((s) => {
    if (filterTab === "ALL") return true;
    return s.status === filterTab;
  });

  const getScheduleLabel = (sub: SubscriptionItem) => {
    if (sub.scheduleType === "MONTHLY_DATE") {
      return `Setiap tanggal ${sub.dayOfMonth || 1}`;
    }
    if (sub.scheduleType === "MONTHLY_WEEKDAY") {
      const weekdaysName = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];
      const dayNum = parseInt(sub.weekdays || "1", 10);
      const dayName = weekdaysName[dayNum - 1] || "Hari";
      const weekName = sub.weekOfMonth === -1 ? "terakhir" : `ke-${sub.weekOfMonth}`;
      return `Setiap ${dayName} minggu ${weekName}`;
    }
    if (sub.scheduleType === "WEEKLY") {
      const weekdaysName = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];
      const dayNum = parseInt(sub.weekdays || "1", 10);
      return `Setiap hari ${weekdaysName[dayNum - 1] || "Senin"}`;
    }
    if (sub.scheduleType === "YEARLY") {
      const months = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
      const mName = months[(sub.month || 1) - 1];
      return `Setiap ${sub.dayOfMonth || 1} ${mName}`;
    }
    return "Berulang";
  };

  const getDaysCountdown = (targetDate: string | Date) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const target = new Date(targetDate);
    target.setHours(0, 0, 0, 0);

    const diffDays = Math.round((target.getTime() - today.getTime()) / (1000 * 3600 * 24));
    if (diffDays === 0) return "Hari ini";
    if (diffDays === 1) return "Besok";
    if (diffDays < 0) return `Lewat ${Math.abs(diffDays)} hari`;
    return `${diffDays} hari lagi`;
  };

  // Actions
  const handleTogglePause = async (id: string) => {
    setLoadingId(id);
    try {
      const res = await fetch(`/api/subscriptions/${id}/toggle-pause`, { method: "POST" });
      if (res.ok) router.refresh();
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingId(null);
    }
  };

  const handleSkip = async (id: string) => {
    if (!confirm("Lewati jadwal pemotongan untuk periode ini?")) return;
    setLoadingId(id);
    try {
      const res = await fetch(`/api/subscriptions/${id}/skip`, { method: "POST" });
      if (res.ok) router.refresh();
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingId(null);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Yakin ingin menghapus langganan "${name}"?`)) return;
    setLoadingId(id);
    try {
      const res = await fetch(`/api/subscriptions/${id}`, { method: "DELETE" });
      if (res.ok) router.refresh();
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingId(null);
    }
  };

  const handleEdit = (sub: SubscriptionItem) => {
    setEditData({
      id: sub.id,
      name: sub.name,
      amount: sub.amount,
      accountId: sub.accountId,
      categoryId: sub.categoryId,
      scheduleType: sub.scheduleType as any,
      interval: sub.interval,
      dayOfMonth: sub.dayOfMonth,
      weekOfMonth: sub.weekOfMonth,
      weekdays: sub.weekdays,
      month: sub.month,
      mode: sub.mode,
      status: sub.status,
    });
    setIsModalOpen(true);
  };

  const activeCount = initialSubscriptions.filter((s) => s.status === "ACTIVE").length;
  const pausedCount = initialSubscriptions.filter((s) => s.status === "PAUSED").length;

  return (
    <div className="space-y-4 pb-12">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-extrabold text-white tracking-tight">Langganan Rutin</h1>
          <p className="text-xs text-zinc-400">Pemotongan otomatis & terjadwal</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditData(null);
            setIsModalOpen(true);
          }}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-black font-semibold text-xs rounded-xl shadow-lg transition-colors"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span>Tambah</span>
        </button>
      </div>

      {/* Monthly Overview Card */}
      <div className="bg-gradient-to-br from-zinc-900 to-zinc-950 border border-zinc-800 rounded-3xl p-4 shadow-xl">
        <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">
          Total Biaya Langganan / Bulan
        </span>
        <div className="flex items-baseline justify-between mt-1">
          <h2 className="text-2xl font-extrabold text-white tracking-tight">
            {formatIDR(Number(totalMonthlyCost))}
          </h2>
          <div className="flex items-center gap-1.5">
            <span className="text-xs bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-2 py-0.5 rounded-full font-semibold">
              {activeCount} Aktif
            </span>
            {pausedCount > 0 && (
              <span className="text-xs bg-zinc-800 text-zinc-400 px-2 py-0.5 rounded-full font-medium">
                {pausedCount} Dijeda
              </span>
            )}
          </div>
        </div>
        <p className="text-[11px] text-zinc-400 mt-2">
          Otomatis memotong saldo wallet tanpa perlu input manual.
        </p>
      </div>

      {/* Filter Tabs */}
      <div className="flex gap-2 py-0.5">
        {[
          { key: "ALL", label: `Semua (${initialSubscriptions.length})` },
          { key: "ACTIVE", label: `Aktif (${activeCount})` },
          { key: "PAUSED", label: `Dijeda (${pausedCount})` },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setFilterTab(tab.key as any)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
              filterTab === tab.key
                ? "bg-purple-600 text-white shadow-md"
                : "bg-zinc-900 text-zinc-400 hover:text-zinc-200 border border-zinc-800"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Subscriptions List */}
      <div className="space-y-3">
        {filteredSubscriptions.length === 0 ? (
          <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-8 text-center space-y-2">
            <p className="text-xs text-zinc-400">Tidak ada langganan pada filter ini</p>
          </div>
        ) : (
          filteredSubscriptions.map((sub) => {
            const isActive = sub.status === "ACTIVE";
            const isPaused = sub.status === "PAUSED";
            const countdown = getDaysCountdown(sub.nextRunDate);

            return (
              <div
                key={sub.id}
                className={`bg-zinc-900 border rounded-3xl p-4 space-y-3 transition-colors ${
                  isActive ? "border-zinc-800" : "border-zinc-800/60 opacity-75"
                }`}
              >
                {/* Top Info */}
                <div className="flex items-start justify-between">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-purple-500/10 text-purple-400 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <Repeat className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-sm font-bold text-white">{sub.name}</h3>
                        <span
                          className={`text-[9px] px-1.5 py-0.5 rounded font-semibold ${
                            isActive
                              ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                              : "bg-amber-500/10 text-amber-400 border border-amber-500/20"
                          }`}
                        >
                          {isActive ? "Aktif" : "Dijeda"}
                        </span>
                        <span className="text-[9px] bg-zinc-800 text-zinc-300 px-1.5 py-0.5 rounded font-medium">
                          {sub.mode || "AUTO"}
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-400 mt-0.5">
                        {sub.account?.name} • {getScheduleLabel(sub)}
                      </p>
                    </div>
                  </div>

                  <div className="text-right">
                    <p className="text-sm font-black text-white">{formatIDR(Number(sub.amount))}</p>
                    <p className="text-[10px] text-zinc-500">per periode</p>
                  </div>
                </div>

                {/* Footer Info & Actions */}
                <div className="flex items-center justify-between pt-2.5 border-t border-zinc-800/70 text-xs">
                  <div className="flex items-center gap-1.5 text-zinc-400 text-[11px]">
                    <Clock className="w-3.5 h-3.5 text-purple-400" />
                    <span>
                      Jadwal: <strong className="text-zinc-200">{formatDateID(sub.nextRunDate)}</strong>{" "}
                      <span className="text-purple-400 font-semibold">({countdown})</span>
                    </span>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex items-center gap-1.5">
                    {/* Skip Current Run Button */}
                    {isActive && (
                      <button
                        type="button"
                        onClick={() => handleSkip(sub.id)}
                        disabled={loadingId === sub.id}
                        title="Lewati siklus pemotongan ini"
                        className="p-1.5 bg-zinc-800 hover:bg-zinc-750 text-zinc-400 hover:text-white rounded-xl transition-colors"
                      >
                        <SkipForward className="w-3.5 h-3.5" />
                      </button>
                    )}

                    {/* Pause / Resume Button */}
                    <button
                      type="button"
                      onClick={() => handleTogglePause(sub.id)}
                      disabled={loadingId === sub.id}
                      title={isActive ? "Jeda langganan" : "Lanjutkan langganan"}
                      className={`p-1.5 rounded-xl transition-colors ${
                        isActive
                          ? "bg-zinc-800 hover:bg-zinc-750 text-zinc-400 hover:text-amber-400"
                          : "bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400"
                      }`}
                    >
                      {isActive ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    </button>

                    {/* Edit Button */}
                    <button
                      type="button"
                      onClick={() => handleEdit(sub)}
                      title="Edit langganan"
                      className="p-1.5 bg-zinc-800 hover:bg-zinc-750 text-zinc-400 hover:text-white rounded-xl transition-colors"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>

                    {/* Delete Button */}
                    <button
                      type="button"
                      onClick={() => handleDelete(sub.id, sub.name)}
                      disabled={loadingId === sub.id}
                      title="Hapus langganan"
                      className="p-1.5 bg-zinc-800 hover:bg-zinc-750 text-zinc-400 hover:text-rose-400 rounded-xl transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Subscription Modal */}
      <SubscriptionModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditData(null);
        }}
        onSuccess={() => router.refresh()}
        accounts={accounts}
        categories={categories}
        editData={editData}
      />
    </div>
  );
}

