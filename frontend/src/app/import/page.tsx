"use client";

import React, { useState } from "react";
import { AppShell } from "@/components/AppShell";
import { MoneyCell } from "@/components/MoneyCell";
import { Upload, CheckCircle2, AlertTriangle } from "lucide-react";

interface PreviewRow {
  rowNumber: number;
  date: string;
  driverName: string;
  vehicleReg: string;
  tripDetails: string;
  offAdv: string;
  custAdv: string;
  fuel: string;
  da: string;
  cashJama: string;
  tripBalance: string;
  errors: string[];
  isDuplicate: boolean;
}

interface PreviewResponse {
  sheetName: string;
  totalRows: number;
  validCount: number;
  invalidCount: number;
  duplicateCount: number;
  rows: PreviewRow[];
}

export default function ExcelImportPage() {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<PreviewResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handlePreview(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;
    setError(null);
    setSuccess(null);
    setLoading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("mode", "preview");
      const res = await fetch("/api/import/excel", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to parse workbook");
        setPreview(null);
        return;
      }
      setPreview(json);
    } finally {
      setLoading(false);
    }
  }

  async function handleConfirm() {
    if (!file) return;
    setError(null);
    setLoading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("mode", "confirm");
      const res = await fetch("/api/import/excel", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Import failed");
        return;
      }
      setSuccess(
        `Imported ${json.importedCount} valid entries. Skipped ${json.skippedDuplicate} duplicates and ${json.skippedInvalid} invalid rows.`
      );
      setPreview(null);
    } finally {
      setLoading(false);
    }
  }

  return (
    <AppShell
      title="Excel Import"
      subtitle="Admin-only historical workbook import with structure, driver, vehicle, and duplicate validation"
    >
      <div className="space-y-4">
        <form
          onSubmit={handlePreview}
          className="bg-white p-5 rounded-lg border border-slate-200 space-y-4"
        >
          <div className="text-xs text-slate-600">
            Upload an `.xlsx` workbook containing a <code className="font-mono">Master_Entries</code>{" "}
            sheet. Drivers and Vehicles must already exist in the system before importing.
          </div>

          {error && (
            <div className="p-3 rounded bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
          {success && (
            <div className="p-3 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{success}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <input
              type="file"
              accept=".xlsx"
              onChange={(e) => {
                setFile(e.target.files?.[0] || null);
                setPreview(null);
                setSuccess(null);
              }}
              className="text-xs"
            />
            <button
              type="submit"
              disabled={!file || loading}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-[#234675] hover:bg-[#1a355a] text-white text-xs font-semibold disabled:opacity-50"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{loading ? "Validating..." : "Validate & Preview"}</span>
            </button>
          </div>
        </form>

        {preview && (
          <div className="bg-white rounded-lg border border-slate-200 overflow-hidden shadow-sm">
            <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-3 text-xs">
                <span className="font-semibold">Sheet: {preview.sheetName}</span>
                <span className="text-emerald-700 font-semibold">
                  Valid: {preview.validCount}
                </span>
                <span className="text-amber-700 font-semibold">
                  Duplicates: {preview.duplicateCount}
                </span>
                <span className="text-rose-700 font-semibold">
                  Invalid: {preview.invalidCount}
                </span>
              </div>
              {preview.validCount > 0 && (
                <button
                  onClick={handleConfirm}
                  disabled={loading}
                  className="px-4 py-1.5 rounded bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold disabled:opacity-50"
                >
                  Confirm Import ({preview.validCount} rows)
                </button>
              )}
            </div>

            <div className="max-h-[55vh] overflow-y-auto">
              <table className="w-full text-xs">
                <thead className="bg-[#234675] text-white sticky top-0">
                  <tr>
                    <th className="px-2.5 py-2 text-left">Row</th>
                    <th className="px-2.5 py-2 text-left">Status</th>
                    <th className="px-2.5 py-2 text-left">Date</th>
                    <th className="px-2.5 py-2 text-left">Driver</th>
                    <th className="px-2.5 py-2 text-left">Car</th>
                    <th className="px-2.5 py-2 text-left">Trip Details</th>
                    <th className="px-2.5 py-2 text-right">Trip Bal</th>
                    <th className="px-2.5 py-2 text-left">Validation Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {preview.rows.map((r) => {
                    const invalid = r.errors.length > 0;
                    return (
                      <tr
                        key={r.rowNumber}
                        className={
                          invalid
                            ? "bg-rose-50"
                            : r.isDuplicate
                              ? "bg-amber-50"
                              : "hover:bg-slate-50"
                        }
                      >
                        <td className="px-2.5 py-2 font-mono">{r.rowNumber}</td>
                        <td className="px-2.5 py-2 font-semibold">
                          {invalid ? (
                            <span className="text-rose-700">INVALID</span>
                          ) : r.isDuplicate ? (
                            <span className="text-amber-700">DUPLICATE</span>
                          ) : (
                            <span className="text-emerald-700">VALID</span>
                          )}
                        </td>
                        <td className="px-2.5 py-2">{r.date}</td>
                        <td className="px-2.5 py-2">{r.driverName}</td>
                        <td className="px-2.5 py-2">{r.vehicleReg}</td>
                        <td className="px-2.5 py-2">{r.tripDetails}</td>
                        <td className="px-2.5 py-2 text-right">
                          <MoneyCell value={r.tripBalance} highlightSign />
                        </td>
                        <td className="px-2.5 py-2 text-rose-700">
                          {r.errors.join("; ") || (r.isDuplicate ? "Matches existing record" : "OK")}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
