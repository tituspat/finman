"use client";

import React, { useState } from "react";
import { X, Bell, CheckCheck, Clock, CheckCircle2, AlertTriangle, ArrowRight } from "lucide-react";
import { formatDateID } from "@/lib/utils";

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  body: string;
  refType?: string | null;
  refId?: string | null;
  readAt?: string | Date | null;
  createdAt: string | Date;
}

interface NotificationDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  notifications: NotificationItem[];
  onRefresh: () => void;
}

export default function NotificationDrawer({
  isOpen,
  onClose,
  notifications,
  onRefresh,
}: NotificationDrawerProps) {
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleMarkAllRead = async () => {
    try {
      await fetch("/api/notifications/read", { method: "POST" });
      onRefresh();
    } catch (err) {
      console.error("Error marking all read:", err);
    }
  };

  const handleConfirmSubscription = async (notifId: string, subscriptionId: string) => {
    setActionLoadingId(notifId);
    try {
      const res = await fetch(`/api/subscriptions/${subscriptionId}/confirm`, {
        method: "POST",
      });
      if (res.ok) {
        // Mark notif as read
        await fetch("/api/notifications/read", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ notificationId: notifId }),
        });
        onRefresh();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleSkipSubscription = async (notifId: string, subscriptionId: string) => {
    setActionLoadingId(notifId);
    try {
      const res = await fetch(`/api/subscriptions/${subscriptionId}/skip`, {
        method: "POST",
      });
      if (res.ok) {
        await fetch("/api/notifications/read", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ notificationId: notifId }),
        });
        onRefresh();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setActionLoadingId(null);
    }
  };

  const unreadCount = notifications.filter((n) => !n.readAt).length;

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[70] flex items-start sm:items-center justify-center p-0 sm:p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200"
    >
      <div className="w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-b-3xl sm:rounded-3xl p-5 space-y-4 max-h-[85dvh] overflow-y-auto no-scrollbar shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-800/80 pb-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center">
              <Bell className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-white">Pusat Notifikasi</h2>
              <span className="text-[10px] text-zinc-400 font-medium">
                {unreadCount > 0 ? `${unreadCount} pesan belum dibaca` : "Semua pesan sudah dibaca"}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                title="Tandai semua dibaca"
                className="text-[11px] text-emerald-400 hover:text-emerald-300 font-semibold flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-500/10"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>Baca Semua</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Notifications List */}
        <div className="space-y-2.5">
          {notifications.length === 0 ? (
            <div className="text-center py-8 space-y-1.5">
              <div className="w-10 h-10 rounded-full bg-zinc-800/60 text-zinc-500 flex items-center justify-center mx-auto">
                <Bell className="w-5 h-5" />
              </div>
              <p className="text-xs text-zinc-400 font-medium">Belum ada notifikasi</p>
              <p className="text-[10px] text-zinc-500">
                Pemberitahuan pemotongan langganan & pengingat hutang akan muncul di sini.
              </p>
            </div>
          ) : (
            notifications.map((n) => {
              const isUnread = !n.readAt;
              const isConfirmRequired = n.type === "SUBSCRIPTION_CONFIRMATION_REQUIRED";

              return (
                <div
                  key={n.id}
                  className={`p-3.5 rounded-2xl border transition-all space-y-2 ${
                    isUnread
                      ? "bg-zinc-950 border-emerald-500/30 shadow-md"
                      : "bg-zinc-950/60 border-zinc-800/60 text-zinc-400"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5">
                      <div className="mt-0.5">
                        {isConfirmRequired ? (
                          <Clock className="w-4 h-4 text-amber-400" />
                        ) : n.type === "SUBSCRIPTION_POSTED" ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                        ) : (
                          <AlertTriangle className="w-4 h-4 text-purple-400" />
                        )}
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5">
                          <p className={`text-xs font-bold ${isUnread ? "text-white" : "text-zinc-300"}`}>
                            {n.title}
                          </p>
                          {isUnread && (
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 flex-shrink-0" />
                          )}
                        </div>
                        <p className="text-[11px] text-zinc-400 mt-0.5 leading-relaxed">{n.body}</p>
                      </div>
                    </div>
                    <span className="text-[9px] text-zinc-500 flex-shrink-0">
                      {formatDateID(n.createdAt)}
                    </span>
                  </div>

                  {/* Interactive Quick Actions for Confirm Required Notifications */}
                  {isConfirmRequired && n.refId && (
                    <div className="flex items-center gap-2 pt-1 border-t border-zinc-800/60">
                      <button
                        type="button"
                        onClick={() => handleSkipSubscription(n.id, n.refId!)}
                        disabled={actionLoadingId === n.id}
                        className="flex-1 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-xl text-[11px] font-medium"
                      >
                        Lewati
                      </button>
                      <button
                        type="button"
                        onClick={() => handleConfirmSubscription(n.id, n.refId!)}
                        disabled={actionLoadingId === n.id}
                        className="flex-1 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-black font-bold rounded-xl text-[11px] shadow-sm flex items-center justify-center gap-1"
                      >
                        <span>Konfirmasi & Potong</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

