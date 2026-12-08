"use client";

import React, { useState } from "react";
import { X, UploadCloud, FileText, CheckCircle2, AlertCircle, ArrowRight } from "lucide-react";
import { formatIDR } from "@/lib/utils";

interface MoneyManagerImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

interface ParsedRow {
  date: string;
  account: string;
  category?: string;
  type: "EXPENSE" | "INCOME" | "TRANSFER";
  amount: number;
  note?: string;
  toAccount?: string;
}

export default function MoneyManagerImportModal({
  isOpen,
  onClose,
  onSuccess,
}: MoneyManagerImportModalProps) {
  const [csvText, setCsvText] = useState("");
  const [parsedRows, setParsedRows] = useState<ParsedRow[]>([]);
  const [step, setStep] = useState<"INPUT" | "PREVIEW" | "SUCCESS">("INPUT");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [importedCount, setImportedCount] = useState(0);

  if (!isOpen) return null;

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      if (text) {
        setCsvText(text);
        parseCSV(text);
      }
    };
    reader.readAsText(file);
  };

  const parseCSV = (content: string) => {
    setError(null);
    try {
      const lines = content.split(/\r?\n/).filter((l) => l.trim().length > 0);
      if (lines.length < 2) {
        throw new Error("File CSV harus memiliki baris judul kolom dan minimal satu baris data.");
      }

      // Deteksi separator (koma atau titik koma)
      const headerLine = lines[0];
      const sep = headerLine.includes(";") ? ";" : ",";

      const headers = headerLine.split(sep).map((h) => h.trim().replace(/^["']|["']$/g, "").toLowerCase());

      // Cari indeks kolom
      const dateIdx = headers.findIndex((h) => h.includes("date") || h.includes("tanggal") || h.includes("tgl") || h.includes("period"));
      const accountIdx = headers.findIndex((h) => h.includes("account") || h.includes("akun") || h.includes("rekening") || h.includes("dompet"));
      const categoryIdx = headers.findIndex((h) => h.includes("category") || h.includes("kategori"));
      const amountIdx = headers.findIndex((h) => h.includes("amount") || h.includes("jumlah") || h.includes("nominal") || h.includes("total"));
      const typeIdx = headers.findIndex((h) => h.includes("type") || h.includes("tipe") || h.includes("income/expense") || h.includes("jenis"));
      const noteIdx = headers.findIndex((h) => h.includes("note") || h.includes("catatan") || h.includes("description") || h.includes("keterangan") || h.includes("memo"));

      const rows: ParsedRow[] = [];

      for (let i = 1; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line) continue;

        // Simple CSV splitting (handling quoted values)
        const cols = line.split(sep).map((c) => c.trim().replace(/^["']|["']$/g, ""));

        const dateStr = dateIdx !== -1 ? cols[dateIdx] : new Date().toISOString();
        const accStr = accountIdx !== -1 ? cols[accountIdx] : "Dompet Tunai";
        const catStr = categoryIdx !== -1 ? cols[categoryIdx] : "Lainnya";
        const rawAmount = amountIdx !== -1 ? cols[amountIdx] : "0";
        const typeStr = typeIdx !== -1 ? cols[typeIdx].toLowerCase() : "expense";
        const noteStr = noteIdx !== -1 ? cols[noteIdx] : "";

        // Bersihkan amount (hapus Rp, titik, koma, spasi)
        const cleanAmount = Math.abs(parseFloat(rawAmount.replace(/[^0-9.-]/g, ""))) || 0;
        if (cleanAmount <= 0) continue;

        let parsedType: "EXPENSE" | "INCOME" | "TRANSFER" = "EXPENSE";
        if (typeStr.includes("income") || typeStr.includes("masuk") || typeStr.includes("pemasukan")) {
          parsedType = "INCOME";
        } else if (typeStr.includes("transfer")) {
          parsedType = "TRANSFER";
        }

        rows.push({
          date: dateStr,
          account: accStr || "Dompet",
          category: catStr,
          type: parsedType,
          amount: cleanAmount,
          note: noteStr,
        });
      }

      if (rows.length === 0) {
        throw new Error("Tidak ada data transaksi yang valid ditemukan dari file CSV");
      }

      setParsedRows(rows);
      setStep("PREVIEW");
    } catch (err: any) {
      setError(err?.message || "Gagal memproses format CSV");
    }
  };

  const handleImportSubmit = async () => {
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/transactions/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: parsedRows }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Gagal mengimpor transaksi");
      }

      setImportedCount(json.count || parsedRows.length);
      setStep("SUCCESS");
      onSuccess();
    } catch (err: any) {
      setError(err?.message || "Terjadi kesalahan saat impor ke database");
    } finally {
      setLoading(false);
    }
  };

  const resetAll = () => {
    setCsvText("");
    setParsedRows([]);
    setStep("INPUT");
    setError(null);
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget && !loading) onClose();
      }}
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200"
    >
      <div className="w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-t-3xl sm:rounded-3xl p-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] space-y-4 max-h-[88dvh] overflow-y-auto no-scrollbar shadow-2xl">
        <div className="flex justify-center -mt-2 mb-1 sm:hidden">
          <span className="w-10 h-1 rounded-full bg-zinc-700" />
        </div>
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-800/80 pb-3">
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-xl bg-purple-500/10 text-purple-400">
              <UploadCloud className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-base font-extrabold text-white">Impor Money Manager</h2>
              <p className="text-[11px] text-zinc-400">Migrasi history transaksi dari CSV</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="flex items-center gap-2 p-3 bg-rose-500/10 border border-rose-500/20 text-rose-400 rounded-2xl text-xs">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* STEP 1: Upload or Paste CSV */}
        {step === "INPUT" && (
          <div className="space-y-3.5">
            {/* File Upload Zone */}
            <div className="border-2 border-dashed border-zinc-800 hover:border-purple-500/50 rounded-2xl p-5 text-center transition-colors">
              <input
                type="file"
                accept=".csv,.txt"
                onChange={handleFileUpload}
                id="csv-file-input"
                className="hidden"
              />
              <label htmlFor="csv-file-input" className="cursor-pointer block space-y-2">
                <div className="w-10 h-10 mx-auto rounded-full bg-purple-500/10 text-purple-400 flex items-center justify-center">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-xs font-bold text-white block">Pilih File CSV Money Manager</span>
                  <span className="text-[10px] text-zinc-400">atau drag & drop file ekspor ke sini</span>
                </div>
              </label>
            </div>

            <div className="text-center text-[11px] text-zinc-500 font-medium">-- ATAU PASTE TEKS CSV --</div>

            <div>
              <textarea
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                placeholder="Contoh format:&#10;Date,Account,Category,Amount,Type,Note&#10;2026-10-10,BCA,Makan & Minum,45000,EXPENSE,Makan Siang&#10;2026-10-11,GoPay,Gaji Bulanan,5000000,INCOME,Gaji"
                rows={5}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-3 text-xs text-white placeholder-zinc-600 focus:outline-none focus:border-purple-500 font-mono"
              />
            </div>

            <button
              type="button"
              onClick={() => parseCSV(csvText)}
              disabled={!csvText.trim()}
              className="w-full py-3 bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs rounded-xl shadow-lg transition-all disabled:opacity-40 flex items-center justify-center gap-1.5"
            >
              <span>Periksa Data CSV</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* STEP 2: Preview Parsed Records */}
        {step === "PREVIEW" && (
          <div className="space-y-3.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-zinc-300 font-semibold">
                Ditemukan <span className="text-purple-400 font-bold">{parsedRows.length}</span> transaksi siap diimpor
              </span>
              <button
                type="button"
                onClick={resetAll}
                className="text-[11px] text-zinc-400 hover:text-white underline"
              >
                Ganti File
              </button>
            </div>

            {/* Preview table (5 items) */}
            <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-3 space-y-2 max-h-56 overflow-y-auto no-scrollbar">
              {parsedRows.slice(0, 5).map((row, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between p-2 rounded-xl bg-zinc-900/60 border border-zinc-800/40 text-xs"
                >
                  <div>
                    <p className="font-semibold text-white">{row.note || row.category || "Transaksi"}</p>
                    <p className="text-[10px] text-zinc-400">
                      {row.account} • {row.date.substring(0, 10)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p
                      className={`font-bold ${
                        row.type === "INCOME" ? "text-emerald-400" : "text-rose-400"
                      }`}
                    >
                      {row.type === "INCOME" ? "+" : "-"}
                      {formatIDR(row.amount)}
                    </p>
                    <p className="text-[10px] text-zinc-500">{row.type}</p>
                  </div>
                </div>
              ))}
              {parsedRows.length > 5 && (
                <p className="text-[10px] text-zinc-500 text-center py-1">
                  ...dan {parsedRows.length - 5} transaksi lainnya.
                </p>
              )}
            </div>

            <div className="p-3 bg-purple-500/10 border border-purple-500/20 rounded-xl text-[11px] text-purple-300 leading-relaxed">
              💡 Akun dan Kategori baru yang belum terdaftar di FinMan akan otomatis dibuatkan sesuai data Money Manager Anda.
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={resetAll}
                disabled={loading}
                className="flex-1 py-3 bg-zinc-800 text-zinc-300 font-semibold text-xs rounded-xl"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleImportSubmit}
                disabled={loading}
                className="flex-1 py-3 bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs rounded-xl shadow-lg transition-all flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                {loading ? "Mengimpor..." : `Mulai Impor (${parsedRows.length})`}
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: Success Screen */}
        {step === "SUCCESS" && (
          <div className="text-center py-6 space-y-4">
            <div className="w-12 h-12 mx-auto rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-white">Impor Berhasil!</h3>
              <p className="text-xs text-zinc-400 mt-1">
                Sebanyak <span className="text-emerald-400 font-bold">{importedCount} transaksi</span> dari Money Manager telah tersimpan di FinMan.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-full py-3 bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-xs rounded-xl shadow-lg transition-all"
            >
              Selesai & Lihat Riwayat
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

