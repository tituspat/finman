"use client";

import React, { useState, useEffect } from "react";
import {
  Sparkles,
  KeyRound,
  Eye,
  EyeOff,
  Check,
  Trash2,
  RefreshCw,
  ShieldCheck,
  AlertCircle,
  TrendingUp,
  Target,
  Lightbulb,
  ChevronDown,
  ChevronUp,
  ExternalLink,
} from "lucide-react";

interface PillarItem {
  title: string;
  status: "OPTIMAL" | "CUKUP" | "PERLU PERHATIAN" | "BAHAYA";
  score: number;
  insight: string;
}

interface RecommendationItem {
  priority: "TINGGI" | "SEDANG" | "RENDAH";
  title: string;
  action: string;
  impact: string;
}

interface AIAnalysisData {
  healthScore: number;
  healthStatus: "SANGAT SEHAT" | "SEHAT" | "WASPADA" | "KRITIS";
  executiveSummary: string;
  pillars: PillarItem[];
  recommendations: RecommendationItem[];
  allocationPlan: {
    emergencyAndLiquidTarget: string;
    debtPayoffStrategy: string;
    investmentStrategy: string;
  };
}

interface SavedAnalysisRecord {
  modelUsed: string;
  analyzedAt: string;
  data: AIAnalysisData;
}

const STORAGE_KEY_API = "finman_user_gemini_api_key";
const STORAGE_KEY_MODEL = "finman_user_gemini_model";
const STORAGE_KEY_LAST_RESULT = "finman_last_ai_analysis";

export default function AIFinancialAdvisor() {
  const [apiKey, setApiKey] = useState("");
  const [savedKeyExists, setSavedKeyExists] = useState(false);
  const [showKeyInput, setShowKeyInput] = useState(false);
  const [revealKey, setRevealKey] = useState(false);
  const [selectedModel, setSelectedModel] = useState("gemini-3.8-flash");
  const [customQuestion, setCustomQuestion] = useState("");
  const [keySavedToast, setKeySavedToast] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SavedAnalysisRecord | null>(null);
  const [expandedPillar, setExpandedPillar] = useState<number | null>(null);

  useEffect(() => {
    try {
      const storedKey = localStorage.getItem(STORAGE_KEY_API);
      const storedModel = localStorage.getItem(STORAGE_KEY_MODEL);
      const storedResult = localStorage.getItem(STORAGE_KEY_LAST_RESULT);

      if (storedKey) {
        setApiKey(storedKey);
        setSavedKeyExists(true);
      } else {
        setShowKeyInput(true);
      }

      if (storedModel) {
        setSelectedModel(storedModel);
      }

      if (storedResult) {
        setResult(JSON.parse(storedResult));
      }
    } catch {
      // Ignore storage access errors
    }
  }, []);

  const handleSaveKey = () => {
    const trimmed = apiKey.trim();
    if (!trimmed) {
      setError("Masukkan API Key Gemini terlebih dahulu");
      return;
    }
    localStorage.setItem(STORAGE_KEY_API, trimmed);
    localStorage.setItem(STORAGE_KEY_MODEL, selectedModel);
    setApiKey(trimmed);
    setSavedKeyExists(true);
    setShowKeyInput(false);
    setError(null);
    setKeySavedToast(true);
    setTimeout(() => setKeySavedToast(false), 2500);
  };

  const handleClearKey = () => {
    localStorage.removeItem(STORAGE_KEY_API);
    setApiKey("");
    setSavedKeyExists(false);
    setShowKeyInput(true);
  };

  const handleRunAnalysis = async () => {
    const trimmedKey = apiKey.trim();
    if (!trimmedKey) {
      setShowKeyInput(true);
      setError("Silakan isi dan simpan API Key Gemini Anda terlebih dahulu.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      // Pastikan key tersimpan
      localStorage.setItem(STORAGE_KEY_API, trimmedKey);
      localStorage.setItem(STORAGE_KEY_MODEL, selectedModel);
      setSavedKeyExists(true);

      const res = await fetch("/api/ai/financial-analysis", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-gemini-api-key": trimmedKey,
        },
        body: JSON.stringify({
          apiKey: trimmedKey,
          model: selectedModel,
          customQuestion: customQuestion.trim() || undefined,
        }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Gagal menjalankan analisa AI");
      }

      const record: SavedAnalysisRecord = {
        modelUsed: json.modelUsed,
        analyzedAt: json.analyzedAt,
        data: json.data,
      };

      setResult(record);
      localStorage.setItem(STORAGE_KEY_LAST_RESULT, JSON.stringify(record));
    } catch (err: any) {
      setError(err?.message || "Terjadi kesalahan saat menghubungi AI");
    } finally {
      setLoading(false);
    }
  };

  const getScoreColor = (score: number) => {
    if (score >= 80) return "text-emerald-400 border-emerald-500/40 bg-emerald-500/10";
    if (score >= 65) return "text-cyan-400 border-cyan-500/40 bg-cyan-500/10";
    if (score >= 45) return "text-amber-400 border-amber-500/40 bg-amber-500/10";
    return "text-rose-400 border-rose-500/40 bg-rose-500/10";
  };

  const getPillarBadge = (status: PillarItem["status"]) => {
    switch (status) {
      case "OPTIMAL":
        return "bg-emerald-500/15 text-emerald-400 border-emerald-500/30";
      case "CUKUP":
        return "bg-cyan-500/15 text-cyan-400 border-cyan-500/30";
      case "PERLU PERHATIAN":
        return "bg-amber-500/15 text-amber-400 border-amber-500/30";
      default:
        return "bg-rose-500/15 text-rose-400 border-rose-500/30";
    }
  };

  const getPriorityBadge = (priority: RecommendationItem["priority"]) => {
    switch (priority) {
      case "TINGGI":
        return "bg-rose-500/15 text-rose-400 border-rose-500/30";
      case "SEDANG":
        return "bg-amber-500/15 text-amber-400 border-amber-500/30";
      default:
        return "bg-emerald-500/15 text-emerald-400 border-emerald-500/30";
    }
  };

  const maskedKey =
    apiKey.length > 10
      ? `${apiKey.slice(0, 6)}••••••••••••${apiKey.slice(-4)}`
      : "••••••••••••";

  return (
    <div
      id="ai-advisor"
      className="bg-gradient-to-br from-indigo-950/50 via-zinc-900 to-zinc-950 border border-indigo-500/30 rounded-3xl p-4 shadow-xl space-y-4"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-2xl bg-indigo-500/20 border border-indigo-500/30 text-indigo-400 flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <h2 className="text-sm font-extrabold text-white tracking-tight">
                AI Financial Health Advisor
              </h2>
              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-md bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                BYOK
              </span>
            </div>
            <p className="text-[11px] text-zinc-400">
              Analisa kesehatan finansial & rekomendasi alokasi dengan API Key Anda
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowKeyInput(!showKeyInput)}
          className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border transition-colors shrink-0 ${
            savedKeyExists
              ? "bg-zinc-900/90 border-zinc-700 text-emerald-400 hover:border-emerald-500/50"
              : "bg-indigo-500/20 border-indigo-500/40 text-indigo-300"
          }`}
        >
          <KeyRound className="w-3.5 h-3.5" />
          <span>{savedKeyExists ? "API Key Aktif" : "Set API Key"}</span>
        </button>
      </div>

      {/* Toast Konfirmasi Simpan Key */}
      {keySavedToast && (
        <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs">
          <Check className="w-4 h-4 shrink-0" />
          <span>API Key berhasil disimpan di perangkat Anda.</span>
        </div>
      )}

      {/* Panel Pengaturan API Key User */}
      {showKeyInput && (
        <div className="bg-zinc-950/80 border border-zinc-800 rounded-2xl p-3.5 space-y-3">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-zinc-200 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-indigo-400" />
              <span>Konfigurasi Gemini API Key Pribadi</span>
            </label>
            <a
              href="https://aistudio.google.com/apikey"
              target="_blank"
              rel="noreferrer"
              className="text-[10px] text-indigo-400 hover:text-indigo-300 flex items-center gap-1 font-medium"
            >
              <span>Dapatkan Key Gratis</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          <div className="relative">
            <input
              type={revealKey ? "text" : "password"}
              placeholder="Tempel Gemini API Key Anda (AIzaSy...)"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-700/80 rounded-xl pl-3 pr-9 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-indigo-500 font-mono"
            />
            <button
              type="button"
              onClick={() => setRevealKey(!revealKey)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-200"
            >
              {revealKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            </button>
          </div>

          {/* Pilihan Model */}
          <div className="grid grid-cols-2 gap-2">
            {[
              {
                id: "gemini-3.8-flash",
                name: "Gemini 3.8 Flash",
                desc: "Cepat & Hemat Kuota",
              },
              {
                id: "gemini-4-argon",
                name: "Gemini 4 Argon",
                desc: "Analisa CFP Mendalam",
              },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setSelectedModel(m.id);
                  localStorage.setItem(STORAGE_KEY_MODEL, m.id);
                }}
                className={`p-2 rounded-xl border text-left transition-all ${
                  selectedModel === m.id
                    ? "bg-indigo-500/15 border-indigo-500/50 text-white"
                    : "bg-zinc-900/60 border-zinc-800 text-zinc-400 hover:border-zinc-700"
                }`}
              >
                <p className="text-[11px] font-bold">{m.name}</p>
                <p className="text-[9px] text-zinc-400">{m.desc}</p>
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between pt-1">
            <p className="text-[10px] text-zinc-500">
              {savedKeyExists ? `Tersimpan: ${maskedKey}` : "Key disimpan aman di browser perangkat Anda."}
            </p>
            <div className="flex items-center gap-2">
              {savedKeyExists && (
                <button
                  type="button"
                  onClick={handleClearKey}
                  className="px-2.5 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 text-[11px] font-semibold flex items-center gap-1"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Hapus</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleSaveKey}
                className="px-3 py-1.5 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white text-[11px] font-bold flex items-center gap-1"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Simpan Key</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Fokus / Pertanyaan Tambahan & Tombol Eksekusi Analisa */}
      <div className="space-y-2.5">
        <input
          type="text"
          placeholder="Opsional: Tanyakan fokus khusus (misal: Strategi bagi gaji ke Tabungan Rencana & Saham)"
          value={customQuestion}
          onChange={(e) => setCustomQuestion(e.target.value)}
          className="w-full bg-zinc-950/70 border border-zinc-800 rounded-2xl px-3.5 py-2.5 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-indigo-500"
        />

        <button
          type="button"
          onClick={handleRunAnalysis}
          disabled={loading}
          className={`w-full py-3 rounded-2xl font-bold text-xs text-white shadow-lg flex items-center justify-center gap-2 transition-all ${
            loading
              ? "bg-indigo-600/50 cursor-not-allowed"
              : "bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500"
          }`}
        >
          {loading ? (
            <>
              <RefreshCw className="w-4 h-4 animate-spin" />
              <span>Menganalisa Seluruh Akun, Arus Kas & Portofolio...</span>
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" />
              <span>
                {result
                  ? "Perbarui Analisa Kesehatan Finansial"
                  : "Analisa Kesehatan Finansial Sekarang"}
              </span>
            </>
          )}
        </button>
      </div>

      {/* Pesan Error */}
      {error && (
        <div className="flex items-start gap-2 p-3 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Hasil Analisa AI */}
      {result && (
        <div className="space-y-4 pt-2 border-t border-zinc-800/80">
          {/* Skor Utama & Ringkasan Eksekutif */}
          <div className="bg-zinc-950/80 border border-zinc-800 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">
                  Skor Kesehatan Finansial
                </span>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="text-2xl font-extrabold text-white">
                    {result.data.healthScore}
                    <span className="text-xs font-normal text-zinc-500">/100</span>
                  </span>
                  <span
                    className={`text-[10px] font-extrabold px-2 py-0.5 rounded-lg border ${getScoreColor(
                      result.data.healthScore
                    )}`}
                  >
                    {result.data.healthStatus}
                  </span>
                </div>
              </div>

              <div className="text-right">
                <span className="text-[10px] text-zinc-500 block">Model AI</span>
                <span className="text-[11px] font-semibold text-indigo-300">
                  {result.modelUsed}
                </span>
              </div>
            </div>

            <p className="text-xs text-zinc-300 leading-relaxed bg-zinc-900/70 p-3 rounded-xl border border-zinc-800/60">
              {result.data.executiveSummary}
            </p>
          </div>

          {/* 4 Pilar Kesehatan Finansial */}
          <div className="space-y-2">
            <h3 className="text-xs font-bold text-zinc-400 uppercase tracking-wider px-1 flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5 text-indigo-400" />
              <span>Evaluasi 4 Pilar Keuangan</span>
            </h3>

            <div className="grid grid-cols-1 gap-2">
              {result.data.pillars.map((p, idx) => {
                const isExpanded = expandedPillar === idx;
                return (
                  <div
                    key={idx}
                    onClick={() => setExpandedPillar(isExpanded ? null : idx)}
                    className="bg-zinc-950/70 border border-zinc-800/80 hover:border-zinc-700 rounded-2xl p-3 cursor-pointer transition-all"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-xs font-bold text-white truncate">
                          {p.title}
                        </span>
                        <span
                          className={`text-[9px] font-bold px-1.5 py-0.5 rounded border shrink-0 ${getPillarBadge(
                            p.status
                          )}`}
                        >
                          {p.status}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-xs font-extrabold text-zinc-200">
                          {p.score}/100
                        </span>
                        {isExpanded ? (
                          <ChevronUp className="w-3.5 h-3.5 text-zinc-500" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5 text-zinc-500" />
                        )}
                      </div>
                    </div>
                    <p
                      className={`text-[11px] text-zinc-400 mt-1.5 leading-relaxed ${
                        isExpanded ? "" : "line-clamp-2"
                      }`}
                    >
                      {p.insight}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Rekomendasi Pengelolaan Konkret */}
          <div className="space-y-2">
            <h3 className="text-xs font-bold text-zinc-400 uppercase tracking-wider px-1 flex items-center gap-1.5">
              <Lightbulb className="w-3.5 h-3.5 text-amber-400" />
              <span>Rekomendasi Pengelolaan & Aksi</span>
            </h3>

            <div className="space-y-2">
              {result.data.recommendations.map((rec, idx) => (
                <div
                  key={idx}
                  className="bg-zinc-950/70 border border-zinc-800/80 rounded-2xl p-3.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-white">{rec.title}</span>
                    <span
                      className={`text-[9px] font-bold px-1.5 py-0.5 rounded border shrink-0 ${getPriorityBadge(
                        rec.priority
                      )}`}
                    >
                      Prioritas {rec.priority}
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-300 leading-relaxed">{rec.action}</p>
                  <p className="text-[10px] text-emerald-400/90 font-medium pt-0.5">
                    💡 Dampak: {rec.impact}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Strategi Alokasi Portofolio */}
          {result.data.allocationPlan && (
            <div className="bg-zinc-950/80 border border-indigo-500/20 rounded-2xl p-3.5 space-y-2.5">
              <h3 className="text-xs font-bold text-indigo-300 flex items-center gap-1.5">
                <Target className="w-3.5 h-3.5" />
                <span>Panduan Alokasi Kas, Hutang & Investasi</span>
              </h3>
              <div className="space-y-2 text-[11px]">
                <div className="p-2.5 rounded-xl bg-zinc-900/70 border border-zinc-800/60">
                  <span className="font-bold text-emerald-400 block mb-0.5">
                    💵 Kas Lancar (BCA / Mandiri / Cash):
                  </span>
                  <span className="text-zinc-300">
                    {result.data.allocationPlan.emergencyAndLiquidTarget}
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-zinc-900/70 border border-zinc-800/60">
                  <span className="font-bold text-rose-400 block mb-0.5">
                    💳 Strategi Hutang & PayLater:
                  </span>
                  <span className="text-zinc-300">
                    {result.data.allocationPlan.debtPayoffStrategy}
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-zinc-900/70 border border-zinc-800/60">
                  <span className="font-bold text-amber-400 block mb-0.5">
                    📈 Tabungan Rencana, Crypto & Saham:
                  </span>
                  <span className="text-zinc-300">
                    {result.data.allocationPlan.investmentStrategy}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

