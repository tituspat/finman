"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  Mail,
  Copy,
  Check,
  Sparkles,
  Play,
  ArrowLeft,
  ShieldCheck,
  Code2,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  ArrowUpRight,
  ArrowDownLeft,
  Zap,
  HelpCircle,
  Send,
} from "lucide-react";
import { formatIDR } from "@/lib/utils";
import CustomSelect from "@/components/ui/CustomSelect";
import TelegramSyncCard from "@/components/automation/TelegramSyncCard";

interface SampleEmailTemplate {
  id: string;
  label: string;
  bankBadge: string;
  from: string;
  subject: string;
  body: string;
}

const SAMPLE_TEMPLATES: SampleEmailTemplate[] = [
  {
    id: "bca_qris",
    label: "BCA — QRIS Kopi",
    bankBadge: "BCA",
    from: "bca@bca.co.id",
    subject: "Internet Transaction Journal - Pembayaran QRIS",
    body: `Berikut ini adalah informasi transaksi yang telah Anda lakukan di myBCA:
Tanggal : ${new Date().toLocaleDateString("id-ID")}
Jenis Transaksi : Pembayaran QRIS
Nama Merchant : KOPI KENANGAN GI
Lokasi : JAKARTA
Nominal : Rp 48.500,00
Status : Berhasil`,
  },
  {
    id: "mandiri_livin",
    label: "Mandiri — Belanja",
    bankBadge: "Mandiri",
    from: "noreply.livin@bankmandiri.co.id",
    subject: "Bukti Transaksi Livin' by Mandiri - Pembayaran Berhasil",
    body: `Halo Nasabah Yth,
Transaksi Pembayaran QRIS Anda melalui Livin' by Mandiri telah berhasil.
Merchant : INDOMARET POINT SUDIRMAN
Total Transaksi : Rp 82.000
Waktu : ${new Date().toISOString()}
Status : Berhasil`,
  },
  {
    id: "jago_transport",
    label: "Jago — Transportasi",
    bankBadge: "Jago",
    from: "noreply@jago.com",
    subject: "Notifikasi Transaksi Bank Jago",
    body: `Kamu baru saja melakukan pembayaran dari Kantong Utama.
Merchant: GRAB TRANSPORT INDONESIA
Jumlah: Rp 36.000
Keterangan: Perjalanan GrabCar`,
  },
  {
    id: "bri_tagihan",
    label: "BRI — Tagihan Listrik",
    bankBadge: "BRI",
    from: "bri@bri.co.id",
    subject: "Notifikasi Transaksi BRImo - Pembayaran PLN",
    body: `Transaksi Pembayaran Tagihan telah berhasil dilakukan.
Layanan : PLN Postpaid / Listrik
Nominal : Rp 350.000,00
Status : Sukses`,
  },
  {
    id: "bca_income",
    label: "BCA — Dana Masuk",
    bankBadge: "BCA Masuk",
    from: "bca@bca.co.id",
    subject: "Notifikasi Dana Masuk - Transfer BI-FAST",
    body: `Informasi Transaksi Kredit Rekening:
Jenis Transaksi : Transfer Masuk BI-FAST
Pengirim : PT TEKNOLOGI NUSANTARA (Gaji & Bonus)
Nominal : Rp 2.500.000,00
Berita : Pembayaran Invoice Proyek`,
  },
];

export default function EmailAutomationPage() {
  const [loadingConfig, setLoadingConfig] = useState(true);
  const [webhookKey, setWebhookKey] = useState("");
  const [webhookEndpoint, setWebhookEndpoint] = useState("");
  const [accounts, setAccounts] = useState<any[]>([]);
  const [recentAuto, setRecentAuto] = useState<any[]>([]);

  const [copiedKey, setCopiedKey] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedScript, setCopiedScript] = useState(false);

  // Tab State
  const [activeTab, setActiveTab] = useState<"SIMULATOR" | "SETUP" | "TELEGRAM">("SIMULATOR");
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>("bca_qris");
  const [simFrom, setSimFrom] = useState(SAMPLE_TEMPLATES[0].from);
  const [simSubject, setSimSubject] = useState(SAMPLE_TEMPLATES[0].subject);
  const [simBody, setSimBody] = useState(SAMPLE_TEMPLATES[0].body);
  const [simAccountId, setSimAccountId] = useState<string>("");

  const [simRunning, setSimRunning] = useState(false);
  const [simResult, setSimResult] = useState<any | null>(null);
  const [simError, setSimError] = useState<string | null>(null);

  const fetchConfig = async () => {
    setLoadingConfig(true);
    try {
      const res = await fetch("/api/webhooks/email-transaction");
      const json = await res.json();
      if (json.success && json.data) {
        setWebhookKey(json.data.webhookKey);
        setWebhookEndpoint(json.data.webhookEndpoint);
        setAccounts(json.data.accounts || []);
        setRecentAuto(json.data.recentAutoTransactions || []);
      }
    } catch (err) {
      console.error("Failed to load email webhook config:", err);
    } finally {
      setLoadingConfig(false);
    }
  };

  useEffect(() => {
    fetchConfig();
  }, []);

  const handleSelectTemplate = (tpl: SampleEmailTemplate) => {
    setSelectedTemplateId(tpl.id);
    setSimFrom(tpl.from);
    setSimSubject(tpl.subject);
    setSimBody(tpl.body);
    setSimResult(null);
    setSimError(null);
  };

  const handleRunSimulator = async (e: React.FormEvent) => {
    e.preventDefault();
    setSimRunning(true);
    setSimResult(null);
    setSimError(null);

    try {
      const res = await fetch("/api/webhooks/email-transaction", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(webhookKey ? { Authorization: `Bearer ${webhookKey}` } : {}),
        },
        body: JSON.stringify({
          from: simFrom,
          subject: simSubject,
          body: simBody,
          date: new Date().toISOString(),
          accountId: simAccountId || undefined,
        }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Gagal memproses email simulasi");
      }

      if (json.processedCount === 0 && json.skipped?.length > 0) {
        throw new Error(json.skipped[0].reason);
      }

      setSimResult(json.processed?.[0] || null);
      await fetchConfig();
    } catch (err: any) {
      setSimError(err?.message || "Terjadi kesalahan saat memproses email");
    } finally {
      setSimRunning(false);
    }
  };

  const googleAppsScriptCode = `/**
 * ============================================================================
 * FINMAN — GOOGLE APPS SCRIPT AUTO-SYNC EMAIL BANK INDONESIA (OPSI 2)
 * ============================================================================
 * Cara Pakai:
 * 1. Buka https://script.google.com dan klik "New Project" (Proyek Baru).
 * 2. Hapus kode bawaan, lalu Paste seluruh kode ini dan tekan Simpan (Ctrl+S).
 * 3. Klik menu "Triggers" (Ikon Jam Beker di kiri) -> "+ Add Trigger":
 *    - Function to run: syncBankEmailsToFinMan
 *    - Event source: Time-driven
 *    - Type of timer: Minutes timer -> Every 5 minutes
 * 4. Selesai! Setiap ada email bukti transaksi BCA, Mandiri, BRI, BNI, Jago,
 *    SeaBank, atau E-Wallet, saldo FinMan Anda akan terpotong/bertambah otomatis!
 */

const FINMAN_WEBHOOK_URL = "${webhookEndpoint ? (/^https?:\/\//i.test(webhookEndpoint) ? webhookEndpoint : `https://${webhookEndpoint}`) : "https://use-finly.vercel.app/api/webhooks/email-transaction"}";
const FINMAN_WEBHOOK_KEY = "${webhookKey || "ISI_WEBHOOK_KEY_ANDA"}";

function syncBankEmailsToFinMan() {
  // Query email dari bank & e-wallet resmi Indonesia dalam 2 hari terakhir
  const query = 'newer_than:2d (from:bca.co.id OR from:bankmandiri.co.id OR from:bri.co.id OR from:bni.co.id OR from:jago.com OR from:seabank.co.id OR from:blubybcadigital.id OR from:gopay.co.id OR from:shopee.co.id OR from:shopeepay.co.id OR from:linkaja.id OR subject:"Bukti Transaksi" OR subject:"Notifikasi Transaksi" OR subject:"Transaksi Berhasil" OR subject:"Pembayaran Berhasil")';
  
  const threads = GmailApp.search(query, 0, 15);
  const props = PropertiesService.getUserProperties();
  const emailsPayload = [];

  for (let i = 0; i < threads.length; i++) {
    const messages = threads[i].getMessages();
    for (let j = 0; j < messages.length; j++) {
      const msg = messages[j];
      const msgId = msg.getId();

      // Cek apakah email ini sudah pernah dikirim ke FinMan
      if (props.getProperty("SYNCED_" + msgId)) {
        continue;
      }

      emailsPayload.push({
        messageId: msgId,
        from: msg.getFrom(),
        subject: msg.getSubject(),
        body: msg.getPlainBody() || msg.getBody(),
        date: msg.getDate().toISOString()
      });
    }
  }

  if (emailsPayload.length === 0) {
    Logger.log("Tidak ada email transaksi bank baru.");
    return;
  }

  const response = UrlFetchApp.fetch(FINMAN_WEBHOOK_URL, {
    method: "post",
    contentType: "application/json",
    headers: {
      "Authorization": "Bearer " + FINMAN_WEBHOOK_KEY
    },
    payload: JSON.stringify({ emails: emailsPayload }),
    muteHttpExceptions: true
  });

  const result = JSON.parse(response.getContentText());
  Logger.log(result);

  if (result.success) {
    // Tandai messageId agar tidak pernah diproses dobel
    for (let k = 0; k < emailsPayload.length; k++) {
      props.setProperty("SYNCED_" + emailsPayload[k].messageId, "true");
    }
  }
}`;

  const copyText = (text: string, setter: (v: boolean) => void) => {
    navigator.clipboard.writeText(text);
    setter(true);
    setTimeout(() => setter(false), 2000);
  };

  return (
    <div className="space-y-5 pb-10">
      {/* Header Navigation */}
      <div className="flex items-center justify-between pt-2">
        <div className="flex items-center gap-2.5">
          <Link
            href="/accounts"
            className="w-9 h-9 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-300 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="text-lg font-extrabold text-white tracking-tight flex items-center gap-1.5">
              Auto-Sync Gmail & Telegram
              <Sparkles className="w-4 h-4 text-emerald-400" />
            </h1>
            <p className="text-[11px] text-zinc-400">
              Catat otomatis dari email bank & kirim notifikasi real-time ke Telegram.
            </p>
          </div>
        </div>
      </div>

      {/* Mode Switch Tabs */}
      <div className="grid grid-cols-3 gap-1.5 p-1 bg-zinc-900 border border-zinc-800 rounded-2xl">
        <button
          type="button"
          onClick={() => setActiveTab("SIMULATOR")}
          className={`py-2.5 px-2 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1.5 transition-all ${
            activeTab === "SIMULATOR"
              ? "bg-emerald-500 text-black shadow-md"
              : "text-zinc-400 hover:text-white"
          }`}
        >
          <Zap className="w-3.5 h-3.5" />
          <span>Simulator</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("SETUP")}
          className={`py-2.5 px-2 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1.5 transition-all ${
            activeTab === "SETUP"
              ? "bg-emerald-500 text-black shadow-md"
              : "text-zinc-400 hover:text-white"
          }`}
        >
          <Code2 className="w-3.5 h-3.5" />
          <span>Gmail Sync</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("TELEGRAM")}
          className={`py-2.5 px-2 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1.5 transition-all ${
            activeTab === "TELEGRAM"
              ? "bg-sky-500 text-black shadow-md"
              : "text-zinc-400 hover:text-white"
          }`}
        >
          <Send className="w-3.5 h-3.5" />
          <span>Telegram</span>
        </button>
      </div>

      {/* TAB 3: TELEGRAM NOTIFICATIONS */}
      {activeTab === "TELEGRAM" && <TelegramSyncCard />}

      {/* TAB 1: LIVE SIMULATOR */}
      {activeTab === "SIMULATOR" && (
        <div className="space-y-4">
          <div className="bg-zinc-900/90 border border-zinc-800 rounded-3xl p-4 space-y-4 shadow-xl">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-white flex items-center gap-1.5">
                  <Mail className="w-4 h-4 text-emerald-400" />
                  Uji Coba Pembaca Email Bank Otomatis
                </h2>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  Pilih contoh format email bank di bawah atau tempel teks email asli dari m-banking Anda untuk melihat saldo langsung terpotong/bertambah.
                </p>
              </div>
            </div>

            {/* Preset Pills */}
            <div>
              <label className="text-[11px] font-semibold text-zinc-400 block mb-2">
                Pilih Contoh Email Notifikasi Bank:
              </label>
              <div className="flex flex-wrap gap-1.5">
                {SAMPLE_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => handleSelectTemplate(tpl)}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-semibold border transition-all ${
                      selectedTemplateId === tpl.id
                        ? "bg-emerald-500/15 border-emerald-500 text-emerald-300"
                        : "bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    {tpl.label}
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={handleRunSimulator} className="space-y-3 pt-1">
              <div className="grid grid-cols-1 gap-3">
                <div>
                  <label className="text-[11px] font-semibold text-zinc-300 block mb-1">
                    Pengirim Email (From)
                  </label>
                  <input
                    type="text"
                    value={simFrom}
                    onChange={(e) => setSimFrom(e.target.value)}
                    placeholder="cth. bca@bca.co.id"
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-zinc-300 block mb-1">
                    Subjek Email (Subject)
                  </label>
                  <input
                    type="text"
                    value={simSubject}
                    onChange={(e) => setSimSubject(e.target.value)}
                    placeholder="Subjek notifikasi bank..."
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-zinc-300 block mb-1">
                    Isi Email Bukti Transaksi (Body)
                  </label>
                  <textarea
                    rows={5}
                    value={simBody}
                    onChange={(e) => setSimBody(e.target.value)}
                    placeholder="Tempel isi email bukti transaksi bank Anda di sini..."
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-200 font-mono leading-relaxed focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-zinc-300 block mb-1">
                    Target Akun Dompet/Bank (Opsional — Otomatis Cocok Nama Bank)
                  </label>
                  <CustomSelect
                    accent="emerald"
                    value={simAccountId}
                    onChange={setSimAccountId}
                    placeholder="Deteksi Otomatis Sesuai Nama Bank"
                    searchPlaceholder="Cari rekening / wallet..."
                    options={[
                      {
                        value: "",
                        label: "Deteksi Otomatis Sesuai Nama Bank di Email",
                        badge: "AUTO",
                        dotColor: "#10b981",
                      },
                      ...accounts.map((acc) => ({
                        value: acc.id,
                        label: acc.name,
                        subtitle: `Saldo: ${formatIDR(BigInt(acc.currentBalance))}`,
                        badge: acc.type,
                        dotColor: acc.type === "BANK" ? "#3b82f6" : "#06b6d4",
                      })),
                    ]}
                  />
                </div>
              </div>

              {simError && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{simError}</span>
                </div>
              )}

              {simResult && (
                <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 space-y-2 animate-in fade-in">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-emerald-400 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4" />
                      Transaksi Berhasil Diekstrak & Dicatat!
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300">
                      {simResult.bankName}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs pt-1 border-t border-emerald-500/20">
                    <div>
                      <span className="text-[10px] text-zinc-400 block">Nominal & Tipe</span>
                      <span
                        className={`font-extrabold ${
                          simResult.type === "INCOME" ? "text-emerald-400" : "text-rose-400"
                        }`}
                      >
                        {simResult.type === "INCOME" ? "+" : "-"}
                        {formatIDR(BigInt(simResult.amount))}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-zinc-400 block">Akun & Kategori</span>
                      <span className="font-semibold text-white">
                        {simResult.accountName} • {simResult.categoryName}
                      </span>
                    </div>
                    <div className="col-span-2">
                      <span className="text-[10px] text-zinc-400 block">Merchant / Keterangan</span>
                      <span className="text-zinc-200 font-medium">{simResult.note}</span>
                    </div>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={simRunning}
                className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 text-black font-extrabold text-xs flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20 hover:opacity-95 transition-all disabled:opacity-50"
              >
                {simRunning ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    <Play className="w-4 h-4 fill-current" />
                    <span>Proses Email & Catat ke Saldo Sekarang</span>
                  </>
                )}
              </button>
            </form>
          </div>

          {/* Riwayat Transaksi Auto-Sync Terbaru */}
          <div className="bg-zinc-900/90 border border-zinc-800 rounded-3xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-zinc-200 uppercase tracking-wider">
                Riwayat Auto-Sync Email Terbaru ({recentAuto.length})
              </h3>
              <Link
                href="/transactions"
                className="text-[11px] text-emerald-400 hover:underline font-semibold"
              >
                Lihat Semua
              </Link>
            </div>

            {recentAuto.length === 0 ? (
              <p className="text-xs text-zinc-500 py-4 text-center">
                Belum ada transaksi dari Auto-Sync Email. Klik tombol di atas untuk mencoba!
              </p>
            ) : (
              <div className="space-y-2">
                {recentAuto.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between p-3 rounded-2xl bg-zinc-950/70 border border-zinc-800/80"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                          item.type === "INCOME"
                            ? "bg-emerald-500/10 text-emerald-400"
                            : "bg-rose-500/10 text-rose-400"
                        }`}
                      >
                        {item.type === "INCOME" ? (
                          <ArrowDownLeft className="w-4 h-4" />
                        ) : (
                          <ArrowUpRight className="w-4 h-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-white truncate">{item.note}</p>
                        <p className="text-[10px] text-zinc-400">
                          {item.accountName} • {item.categoryName}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`text-xs font-extrabold shrink-0 ml-2 ${
                        item.type === "INCOME" ? "text-emerald-400" : "text-rose-400"
                      }`}
                    >
                      {item.type === "INCOME" ? "+" : "-"}
                      {formatIDR(BigInt(item.amount))}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: GMAIL SETUP & GOOGLE APPS SCRIPT */}
      {activeTab === "SETUP" && (
        <div className="space-y-4">
          {/* Credentials Card */}
          <div className="bg-zinc-900/90 border border-zinc-800 rounded-3xl p-4 space-y-3 shadow-xl">
            <h2 className="text-sm font-bold text-white flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              1. Kredensial Webhook Pribadi Anda
            </h2>
            <p className="text-[11px] text-zinc-400">
              Gunakan URL dan Kunci Rahasia ini untuk menghubungkan Gmail / Google Apps Script Anda ke akun FinMan ini.
            </p>

            <div className="space-y-2.5 pt-1">
              <div>
                <label className="text-[10px] uppercase tracking-wider font-bold text-zinc-400 block mb-1">
                  Endpoint URL Webhook
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={loadingConfig ? "Memuat..." : webhookEndpoint}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-300 font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => copyText(webhookEndpoint, setCopiedUrl)}
                    className="px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-semibold text-white flex items-center gap-1 shrink-0"
                  >
                    {copiedUrl ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedUrl ? "Disalin" : "Salin"}</span>
                  </button>
                </div>
              </div>

              <div>
                <label className="text-[10px] uppercase tracking-wider font-bold text-zinc-400 block mb-1">
                  Secret Key Anda (Bearer Token)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={loadingConfig ? "Memuat..." : webhookKey}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-emerald-400 font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => copyText(webhookKey, setCopiedKey)}
                    className="px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-semibold text-white flex items-center gap-1 shrink-0"
                  >
                    {copiedKey ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedKey ? "Disalin" : "Salin"}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Step-by-Step Guide & Ready-to-Paste Script */}
          <div className="bg-zinc-900/90 border border-zinc-800 rounded-3xl p-4 space-y-3 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-white flex items-center gap-1.5">
                <Code2 className="w-4 h-4 text-emerald-400" />
                2. Script Otomatis Gmail (Google Apps Script)
              </h2>
              <button
                type="button"
                onClick={() => copyText(googleAppsScriptCode, setCopiedScript)}
                className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-xs flex items-center gap-1.5 shadow"
              >
                {copiedScript ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedScript ? "Kode Disalin!" : "Salin Kode Script"}</span>
              </button>
            </div>

            <div className="p-3 rounded-2xl bg-zinc-950 border border-zinc-800 text-[11px] text-zinc-300 space-y-1.5 leading-relaxed">
              <p className="font-bold text-white flex items-center gap-1.5">
                <HelpCircle className="w-3.5 h-3.5 text-emerald-400" />
                Cara Pasang di Gmail Anda (3 Menit & Gratis Selamanya):
              </p>
              <ol className="list-decimal list-inside space-y-1 text-zinc-400">
                <li>
                  Pastikan notifikasi email transaksi di aplikasi m-banking Anda (myBCA, Livin&apos;, BRImo, Jago) sudah aktif ke alamat Gmail Anda.
                </li>
                <li>
                  Buka{" "}
                  <a
                    href="https://script.google.com"
                    target="_blank"
                    rel="noreferrer"
                    className="text-emerald-400 underline font-semibold"
                  >
                    script.google.com
                  </a>{" "}
                  lalu klik <strong>New Project</strong>.
                </li>
                <li>
                  Klik tombol <strong>&quot;Salin Kode Script&quot;</strong> di atas (URL & Secret Key Anda sudah otomatis terisi di dalamnya), lalu tempel (*paste*) ke editor Google Script dan klik Simpan (ikon disket).
                </li>
                <li>
                  Di menu kiri Google Script, klik ikon jam beker (<strong>Triggers / Pemicu</strong>) → klik <strong>+ Add Trigger</strong>:
                  <ul className="list-disc list-inside pl-4 mt-0.5 text-zinc-400">
                    <li>Function: <code className="text-emerald-300">syncBankEmailsToFinMan</code></li>
                    <li>Event source: <strong>Time-driven</strong></li>
                    <li>Type: <strong>Minutes timer</strong> → <strong>Every 5 minutes</strong></li>
                  </ul>
                </li>
                <li>
                  Klik Save & berikan izin akses baca email. Mulai saat itu, setiap Anda transaksi menggunakan QRIS/Transfer/Debit, saldo akun di FinMan otomatis terpotong/bertambah sendiri!
                </li>
              </ol>
            </div>

            <pre className="w-full max-h-64 overflow-y-auto bg-zinc-950 border border-zinc-800 rounded-2xl p-3 text-[10px] text-emerald-300 font-mono leading-relaxed">
              {googleAppsScriptCode}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}

