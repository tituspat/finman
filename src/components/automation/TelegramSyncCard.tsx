"use client";

import React, { useEffect, useState } from "react";
import {
  Send,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Eye,
  EyeOff,
  Search,
  Unlink,
  Bell,
  ShieldCheck,
} from "lucide-react";

interface TelegramStatusData {
  configured: boolean;
  enabled: boolean;
  source: "database" | "env" | "none";
  chatId: string;
  botTokenPreview: string | null;
  hasStoredToken: boolean;
}

export default function TelegramSyncCard() {
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<TelegramStatusData | null>(null);

  const [botToken, setBotToken] = useState("");
  const [showToken, setShowToken] = useState(false);
  const [chatId, setChatId] = useState("");
  const [enabled, setEnabled] = useState(true);

  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [detecting, setDetecting] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadStatus = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/integrations/telegram", { cache: "no-store" });
      const json = await res.json();
      if (json?.success && json.data) {
        setStatus(json.data);
        setChatId(json.data.chatId || "");
        setEnabled(json.data.configured ? json.data.enabled : true);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStatus();
  }, []);

  const handleDetectChatId = async () => {
    setDetecting(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/integrations/telegram", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "DETECT_CHAT_ID",
          botToken: botToken.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Gagal mendeteksi Chat ID");
      }
      setChatId(json.data.chatId);
      setNotice(json.message);
    } catch (err: any) {
      setError(err?.message || "Gagal mendeteksi Chat ID");
    } finally {
      setDetecting(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/integrations/telegram", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "SAVE",
          botToken: botToken.trim() || undefined,
          chatId: chatId.trim(),
          enabled,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Gagal menyimpan konfigurasi Telegram");
      }
      setBotToken("");
      setStatus(json.data);
      setNotice(json.message);
    } catch (err: any) {
      setError(err?.message || "Gagal menyimpan konfigurasi");
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    setTesting(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/integrations/telegram", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "TEST",
          botToken: botToken.trim() || undefined,
          chatId: chatId.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Gagal mengirim pesan tes");
      }
      setNotice(json.message);
    } catch (err: any) {
      setError(err?.message || "Gagal mengirim pesan tes");
    } finally {
      setTesting(false);
    }
  };

  const handleDisconnect = async () => {
    if (!confirm("Putuskan notifikasi Telegram dari akun ini?")) return;
    setDisconnecting(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/integrations/telegram", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "DISCONNECT" }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Gagal memutuskan integrasi");
      }
      setBotToken("");
      setChatId("");
      setEnabled(true);
      setNotice(json.message);
      await loadStatus();
    } catch (err: any) {
      setError(err?.message || "Terjadi kesalahan");
    } finally {
      setDisconnecting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-zinc-900/90 border border-zinc-800 rounded-3xl p-4 space-y-4 shadow-xl">
        {/* Header & Live Status Badge */}
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Send className="w-4 h-4 text-sky-400" />
              Notifikasi Real-Time ke Telegram
            </h2>
            <p className="text-[11px] text-zinc-400 mt-0.5 leading-relaxed">
              Setiap transaksi dari Gmail Auto-Sync, input manual, gaji rutin, atau langganan otomatis dikirim ke chat Telegram Anda.
            </p>
          </div>
          {!loading && (
            <span
              className={`shrink-0 text-[10px] font-bold px-2.5 py-1 rounded-full border ${
                status?.configured && status?.enabled
                  ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                  : "bg-zinc-800 text-zinc-400 border-zinc-700"
              }`}
            >
              {status?.configured && status?.enabled ? "Aktif" : "Belum Aktif"}
            </span>
          )}
        </div>

        {/* Step-by-Step Mini Guide */}
        <div className="bg-sky-500/5 border border-sky-500/20 rounded-2xl p-3 space-y-1.5 text-[11px] text-sky-100/90">
          <p className="font-bold text-sky-300 flex items-center gap-1.5">
            <Bell className="w-3.5 h-3.5" />
            Cara Cepat Buat Bot Telegram (Gratis, 1 Menit):
          </p>
          <ol className="list-decimal list-inside space-y-1 text-zinc-300 leading-relaxed">
            <li>
              Buka Telegram → cari <strong className="text-white">@BotFather</strong> → kirim{" "}
              <code className="px-1 py-0.5 bg-zinc-950 rounded text-sky-300">/newbot</code> dan ikuti instruksi.
            </li>
            <li>
              Salin <strong className="text-white">HTTP API Token</strong> yang diberikan BotFather, lalu tempel di kolom <em>Bot Token</em> di bawah.
            </li>
            <li>
              Klik link bot baru Anda di Telegram lalu tekan <strong className="text-white">START</strong> (atau kirim pesan &quot;halo&quot;).
            </li>
            <li>
              Kembali ke sini → klik <strong className="text-sky-300">Deteksi Chat ID</strong> → klik <strong className="text-emerald-400">Simpan</strong> → uji dengan <strong className="text-white">Kirim Pesan Tes</strong>!
            </li>
          </ol>
        </div>

        {error && (
          <div className="flex items-start gap-2 p-3 bg-rose-500/10 border border-rose-500/30 rounded-2xl text-xs text-rose-300">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {notice && (
          <div className="flex items-start gap-2 p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl text-xs text-emerald-300">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{notice}</span>
          </div>
        )}

        {/* Form Konfigurasi (100% tersimpan di Database) */}
        <form onSubmit={handleSave} className="space-y-3">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold text-zinc-300">Telegram Bot Token</label>
              {status?.botTokenPreview && (
                <span className="text-[10px] text-emerald-400 font-mono">
                  Tersimpan: {status.botTokenPreview}
                </span>
              )}
            </div>
            <div className="relative">
              <input
                type={showToken ? "text" : "password"}
                value={botToken}
                onChange={(e) => setBotToken(e.target.value)}
                placeholder={
                  status?.hasStoredToken
                    ? "Biarkan kosong untuk tetap memakai token tersimpan"
                    : "Contoh: 7421098765:AAHxxxxxxxxxxxxxxxxxxxxxxxx"
                }
                className="w-full bg-zinc-950 border border-zinc-800 rounded-2xl pl-3.5 pr-10 py-2.5 text-xs text-white placeholder-zinc-500 font-mono focus:outline-none focus:border-sky-500"
              />
              <button
                type="button"
                onClick={() => setShowToken(!showToken)}
                aria-label="Tampilkan token"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300"
              >
                {showToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold text-zinc-300">Telegram Chat ID</label>
              <button
                type="button"
                onClick={handleDetectChatId}
                disabled={detecting}
                className="flex items-center gap-1 text-[11px] font-bold text-sky-400 hover:text-sky-300 disabled:opacity-50"
              >
                {detecting ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Search className="w-3 h-3" />
                )}
                <span>{detecting ? "Mendeteksi..." : "Deteksi Chat ID Otomatis"}</span>
              </button>
            </div>
            <input
              type="text"
              value={chatId}
              onChange={(e) => setChatId(e.target.value)}
              placeholder="Contoh: 123456789 (atau klik Deteksi Otomatis)"
              className="w-full bg-zinc-950 border border-zinc-800 rounded-2xl px-3.5 py-2.5 text-xs text-white placeholder-zinc-500 font-mono focus:outline-none focus:border-sky-500"
            />
          </div>

          {/* Enable Toggle */}
          <div className="bg-zinc-950/70 border border-zinc-800 rounded-2xl p-3 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold text-white">Aktifkan Pengiriman Notifikasi</p>
              <p className="text-[10px] text-zinc-400">
                Kirim struk otomatis saat transaksi masuk via Gmail, aplikasi, atau jadwal rutin.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={enabled}
              onClick={() => setEnabled(!enabled)}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                enabled ? "bg-sky-500" : "bg-zinc-700"
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
                  enabled ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </button>
          </div>

          {/* Action Buttons */}
          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={handleTest}
              disabled={testing || saving}
              className="py-2.5 px-3 rounded-2xl bg-zinc-800 hover:bg-zinc-700 text-sky-300 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
            >
              {testing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              <span>{testing ? "Mengirim..." : "Kirim Pesan Tes"}</span>
            </button>

            <button
              type="submit"
              disabled={saving || testing}
              className="py-2.5 px-3 rounded-2xl bg-sky-500 hover:bg-sky-400 text-black font-bold text-xs flex items-center justify-center gap-1.5 shadow-lg transition-colors disabled:opacity-50"
            >
              {saving ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <ShieldCheck className="w-3.5 h-3.5" />
              )}
              <span>{saving ? "Menyimpan..." : "Simpan ke Database"}</span>
            </button>
          </div>
        </form>

        {/* Disconnect Option */}
        {status?.hasStoredToken && (
          <div className="pt-2 border-t border-zinc-800/80 flex items-center justify-between">
            <span className="text-[10px] text-zinc-500">
              Sumber konfigurasi: <strong className="text-zinc-300">{status.source === "database" ? "Database PostgreSQL" : "Environment Variable"}</strong>
            </span>
            <button
              type="button"
              onClick={handleDisconnect}
              disabled={disconnecting}
              className="flex items-center gap-1 text-[11px] font-semibold text-rose-400 hover:text-rose-300 disabled:opacity-50"
            >
              <Unlink className="w-3 h-3" />
              <span>{disconnecting ? "Memutus..." : "Putuskan"}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
