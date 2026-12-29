"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { formatCurrency, formatMoney, MoneyCell } from "@/components/MoneyCell";
import {
  AlertCircle,
  Car,
  CheckCircle2,
  Download,
  Edit2,
  Plus,
  Printer,
  RotateCcw,
  Save,
  Search,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
  ListChecks,
} from "lucide-react";

interface VehicleOption {
  id: string;
  vehicleCode: string;
  registrationNumber: string;
  vehicleType: string;
}

interface DriverOption {
  id: string;
  name: string;
}

interface CarEntryRow {
  id: string;
  entryCode: string;
  entryType: "TRIP" | "FIXED";
  date: string;
  vehicleId: string;
  vehicle: { id: string; registrationNumber: string; vehicleType: string };
  driverName: string;
  startKm: string;
  details: string;
  creditSale: string;
  cashSale: string;
  totalSale: string;
  fuel: string;
  toll: string;
  other: string;
  da: string;
  fixedExpense: string;
  totalExpense: string;
  tripBalance: string;
}

interface CarSummary {
  totalCreditSale: string;
  totalCashSale: string;
  totalSale: string;
  totalTripExpense: string;
  totalFixedExpense: string;
  totalExpense: string;
  netBalance: string;
  tripCount: number;
}

export default function CarEntryPage() {
  const today = new Date().toISOString().slice(0, 10);

  const [vehicles, setVehicles] = useState<VehicleOption[]>([]);
  const [drivers, setDrivers] = useState<DriverOption[]>([]);
  const [selectedVehicleId, setSelectedVehicleId] = useState("");
  const [entries, setEntries] = useState<CarEntryRow[]>([]);
  const [summary, setSummary] = useState<CarSummary>({
    totalCreditSale: "0",
    totalCashSale: "0",
    totalSale: "0",
    totalTripExpense: "0",
    totalFixedExpense: "0",
    totalExpense: "0",
    netBalance: "0",
    tripCount: 0,
  });
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<"ALL" | "TRIP" | "FIXED">("ALL");

  // Entry form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [entryType, setEntryType] = useState<"TRIP" | "FIXED">("TRIP");
  const [date, setDate] = useState(today);
  const [startKm, setStartKm] = useState("");
  const [driverName, setDriverName] = useState("");
  const [details, setDetails] = useState("");
  const [creditSale, setCreditSale] = useState("0");
  const [cashSale, setCashSale] = useState("0");
  const [fuel, setFuel] = useState("0");
  const [toll, setToll] = useState("0");
  const [other, setOther] = useState("0");
  const [da, setDa] = useState("0");
  const [fixedExpense, setFixedExpense] = useState("0");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      fetch("/api/vehicles?status=ACTIVE").then((r) => r.json()),
      fetch("/api/drivers?status=ACTIVE").then((r) => r.json()),
    ])
      .then(([vData, dData]) => {
        const vList: VehicleOption[] = vData.vehicles || [];
        setVehicles(vList);
        if (vList.length > 0) {
          setSelectedVehicleId((prev) => prev || vList[0].id);
        }
        setDrivers(dData.drivers || []);
      })
      .catch(() => { });
  }, []);

  const loadEntries = useCallback(async () => {
    if (!selectedVehicleId) return;
    setLoading(true);
    try {
      const params = new URLSearchParams({ vehicleId: selectedVehicleId });
      if (typeFilter !== "ALL") params.set("entryType", typeFilter);
      if (search.trim()) params.set("search", search.trim());
      const res = await fetch(`/api/car-entries?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setEntries(data.entries || []);
        if (data.summary) setSummary(data.summary);
      }
    } finally {
      setLoading(false);
    }
  }, [selectedVehicleId, typeFilter, search]);

  useEffect(() => {
    loadEntries();
  }, [loadEntries]);

  const selectedVehicle = useMemo(
    () => vehicles.find((v) => v.id === selectedVehicleId) || null,
    [vehicles, selectedVehicleId]
  );

  const { liveSale, liveExpense, liveBalance } = useMemo(() => {
    const n = (v: string) => {
      const parsed = Number(v || 0);
      return Number.isFinite(parsed) ? parsed : 0;
    };
    if (entryType === "FIXED") {
      const exp = Math.round(n(fixedExpense) * 100) / 100;
      return { liveSale: 0, liveExpense: exp, liveBalance: -exp };
    }
    const sale = Math.round((n(creditSale) + n(cashSale)) * 100) / 100;
    const exp = Math.round((n(fuel) + n(toll) + n(other) + n(da)) * 100) / 100;
    return {
      liveSale: sale,
      liveExpense: exp,
      liveBalance: Math.round((sale - exp) * 100) / 100,
    };
  }, [entryType, creditSale, cashSale, fuel, toll, other, da, fixedExpense]);

  function clearForm() {
    setEditingId(null);
    setDate(today);
    setStartKm("");
    setDriverName("");
    setDetails("");
    setCreditSale("0");
    setCashSale("0");
    setFuel("0");
    setToll("0");
    setOther("0");
    setDa("0");
    setFixedExpense("0");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setSuccess(null);

    if (!selectedVehicleId) {
      setError("Please select a car first.");
      return;
    }
    if (!details.trim()) {
      setError(
        entryType === "FIXED"
          ? "Please enter fixed expense description."
          : "Please enter travels details."
      );
      return;
    }

    setSubmitting(true);
    try {
      const url = editingId ? `/api/car-entries/${editingId}` : "/api/car-entries";
      const method = editingId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entryType,
          date,
          vehicleId: selectedVehicleId,
          driverName: entryType === "FIXED" ? "" : driverName,
          startKm: entryType === "FIXED" ? "0" : startKm || "0",
          details,
          creditSale,
          cashSale,
          fuel,
          toll,
          other,
          da,
          fixedExpense,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to save car entry.");
        return;
      }
      setSuccess(
        editingId
          ? `Entry ${json.entry.entryCode} updated.`
          : `Entry ${json.entry.entryCode} saved successfully.`
      );
      clearForm();
      await loadEntries();
    } catch {
      setError("Network error while saving car entry.");
    } finally {
      setSubmitting(false);
    }
  }

  function startEdit(row: CarEntryRow) {
    setEditingId(row.id);
    setEntryType(row.entryType);
    setDate(row.date);
    setStartKm(row.startKm === "0.00" || row.startKm === "0" ? "" : row.startKm);
    setDriverName(row.driverName || "");
    setDetails(row.details);
    setCreditSale(row.creditSale);
    setCashSale(row.cashSale);
    setFuel(row.fuel);
    setToll(row.toll);
    setOther(row.other);
    setDa(row.da);
    setFixedExpense(row.fixedExpense);
    setError(null);
    setSuccess(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleDelete(row: CarEntryRow) {
    if (!window.confirm(`Delete car entry ${row.entryCode} (${row.details})?`)) return;
    const res = await fetch(`/api/car-entries/${row.id}`, { method: "DELETE" });
    if (res.ok) {
      if (editingId === row.id) clearForm();
      await loadEntries();
    }
  }

  function sanitizeCsvCell(val: string) {
    const str = String(val ?? "");
    const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
    return `"${safe.replace(/"/g, '""')}"`;
  }

  function handleExportCsv() {
    const header = [
      "Entry Code",
      "Type",
      "Date",
      "Car",
      "Start KM",
      "Driver",
      "Details",
      "Credit Sale",
      "Cash Sale",
      "Total Sale",
      "Fuel",
      "Toll",
      "Other",
      "DA",
      "Fixed Expense",
      "Total Expense",
      "Trip Balance",
    ];
    const rows = entries.map((r) => [
      sanitizeCsvCell(r.entryCode),
      sanitizeCsvCell(r.entryType),
      sanitizeCsvCell(r.date),
      sanitizeCsvCell(r.vehicle.registrationNumber),
      r.startKm,
      sanitizeCsvCell(r.driverName),
      sanitizeCsvCell(r.details),
      r.creditSale,
      r.cashSale,
      r.totalSale,
      r.fuel,
      r.toll,
      r.other,
      r.da,
      r.fixedExpense,
      r.totalExpense,
      r.tripBalance,
    ]);
    const csv = [header.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `car-statement-${selectedVehicle?.registrationNumber || "all"}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <AppShell
      title="Car Entry"
      subtitle="Unified Car Sale, Purchase / Expense & Fixed Monthly Expense Statement"
    >
      <div className="space-y-5">
        {/* Top Plum Header Bar with Marigold Top Edge */}
        <div className="rounded-[var(--radius-panel)] bg-[var(--color-sidebar)] border border-[var(--color-sidebar)] border-t-4 border-t-[var(--color-accent)] text-white px-5 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-[var(--radius-control)] bg-white/10 text-white flex items-center justify-center border border-white/15">
              <Car className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-semibold tracking-wide">
                Car Hisob | Shree Travels
              </div>
              <div className="text-[11px] text-[var(--color-sidebar-text)]">
                {selectedVehicle
                  ? `${selectedVehicle.vehicleType} • ${selectedVehicle.registrationNumber}`
                  : "Select a vehicle"}
              </div>
            </div>
          </div>

          <div className="no-print flex flex-wrap items-center gap-2.5 bg-white/10 px-3 py-1.5 rounded-[var(--radius-control)] border border-white/15">
            <span className="text-[11px] text-[var(--color-sidebar-text)] font-medium">Select main car:</span>
            <select
              value={selectedVehicleId}
              onChange={(e) => setSelectedVehicleId(e.target.value)}
              className="bg-black/25 text-white text-xs font-semibold px-3 py-1.5 rounded-[var(--radius-control)] border border-white/20"
            >
              {vehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.registrationNumber} ({v.vehicleType})
                </option>
              ))}
            </select>
          </div>

          <div className="no-print flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              className="btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--radius-control)] bg-white/10 hover:bg-white/20 text-white text-xs font-semibold"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print</span>
            </button>
          </div>
        </div>

        {/* 4 Summary KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="panel-card p-4 flex items-start justify-between">
            <div>
              <div className="text-xs font-medium text-[var(--color-text-muted)]">
                Total sale
              </div>
              <div className="mt-1 text-xl font-bold tabular-nums text-[var(--color-money-positive)]">
                {formatCurrency(summary.totalSale)}
              </div>
              <div className="mt-1 text-[11px] text-[var(--color-text-muted)] tabular-nums">
                Credit: {formatCurrency(summary.totalCreditSale)} • Cash: {formatCurrency(summary.totalCashSale)}
              </div>
            </div>
            <div className="w-8 h-8 rounded-full bg-[var(--color-page)] text-[var(--color-money-positive)] flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>

          <div className="panel-card p-4 flex items-start justify-between">
            <div>
              <div className="text-xs font-medium text-[var(--color-text-muted)]">
                Total purchase / expense
              </div>
              <div className="mt-1 text-xl font-bold tabular-nums text-[var(--color-money-negative)]">
                {formatCurrency(summary.totalExpense)}
              </div>
              <div className="mt-1 text-[11px] text-[var(--color-text-muted)] tabular-nums">
                Trip: {formatCurrency(summary.totalTripExpense)} • Fixed: {formatCurrency(summary.totalFixedExpense)}
              </div>
            </div>
            <div className="w-8 h-8 rounded-full bg-[var(--color-page)] text-[var(--color-money-negative)] flex items-center justify-center">
              <TrendingDown className="w-4 h-4" />
            </div>
          </div>

          <div className="panel-card p-4 flex items-start justify-between">
            <div>
              <div className="text-xs font-medium text-[var(--color-text-muted)]">
                Net balance
              </div>
              <div className="mt-1 text-xl font-bold tabular-nums text-[var(--color-primary)]">
                {formatCurrency(summary.netBalance)}
              </div>
              <div className="mt-1 text-[11px] text-[var(--color-text-muted)]">Net profit</div>
            </div>
            <div className="w-8 h-8 rounded-full bg-[var(--color-page)] text-[var(--color-primary)] flex items-center justify-center">
              <Wallet className="w-4 h-4" />
            </div>
          </div>

          <div className="panel-card p-4 flex items-start justify-between">
            <div>
              <div className="text-xs font-medium text-[var(--color-text-muted)]">
                Total trips / fixed expense
              </div>
              <div className="mt-1 text-xl font-bold tabular-nums text-[var(--color-text)]">
                {summary.tripCount} trips
              </div>
              <div className="mt-1 text-[11px] text-[var(--color-text-muted)] tabular-nums">
                Fixed expense: {formatCurrency(summary.totalFixedExpense)}
              </div>
            </div>
            <div className="w-8 h-8 rounded-full bg-[var(--color-page)] text-[var(--color-primary)] flex items-center justify-center">
              <ListChecks className="w-4 h-4" />
            </div>
          </div>
        </div>

        {/* Unified Entry Box */}
        <form
          onSubmit={handleSubmit}
          className="no-print panel-card overflow-hidden"
        >
          <div className="px-5 py-3.5 border-b border-[var(--color-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-[var(--radius-control)] bg-[var(--color-primary)] text-white flex items-center justify-center">
                <Plus className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-[var(--color-text)]">
                  {editingId ? "Edit car entry" : "Add new entry (unified entry box)"}
                </h2>
                <p className="text-[11px] text-[var(--color-text-muted)]">
                  Enter trip sale, purchase &amp; balance in one place or record a fixed monthly expense.
                </p>
              </div>
            </div>

            <div className="inline-flex rounded-[var(--radius-control)] bg-[var(--color-page)] p-1 border border-[var(--color-border)]">
              <button
                type="button"
                onClick={() => setEntryType("TRIP")}
                className={`px-3 py-1.5 rounded-[var(--radius-control)] text-xs font-semibold transition-colors ${entryType === "TRIP"
                    ? "bg-[var(--color-primary)] text-white"
                    : "text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
                  }`}
              >
                Trip entry (sale + purchase)
              </button>
              <button
                type="button"
                onClick={() => setEntryType("FIXED")}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${entryType === "FIXED"
                    ? "bg-white text-rose-700 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                  }`}
              >
                Fixed Monthly Expense
              </button>
            </div>
          </div>

          <div className="p-5 space-y-4">
            {error && (
              <div className="flex items-start gap-2 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}
            {success && (
              <div className="flex items-start gap-2 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{success}</span>
              </div>
            )}

            {entryType === "TRIP" ? (
              <>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Date <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      required
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Start KM
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={startKm}
                      onChange={(e) => setStartKm(e.target.value)}
                      placeholder="e.g. 177786"
                      className="w-full px-3 py-2 text-sm tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Driver
                    </label>
                    <input
                      type="text"
                      list="car-driver-options"
                      value={driverName}
                      onChange={(e) => setDriverName(e.target.value)}
                      placeholder="e.g. KIRAN / BHARAT"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    <datalist id="car-driver-options">
                      {drivers.map((d) => (
                        <option key={d.id} value={d.name} />
                      ))}
                    </datalist>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Travels Details <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="text"
                      value={details}
                      onChange={(e) => setDetails(e.target.value)}
                      placeholder="e.g. DROP + PICKUP - CR"
                      required
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                  {/* Green SALE Panel */}
                  <div className="lg:col-span-5 rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 space-y-3">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-800">
                      <span className="w-2 h-2 rounded-full bg-emerald-500" />
                      <span>SALE</span>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Credit / Bill (₹)
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          value={creditSale}
                          onChange={(e) => setCreditSale(e.target.value)}
                          onFocus={(e) => e.target.select()}
                          className="w-full px-3 py-2 text-sm tabular-nums bg-white border border-emerald-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Cash (₹)
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          value={cashSale}
                          onChange={(e) => setCashSale(e.target.value)}
                          onFocus={(e) => e.target.select()}
                          className="w-full px-3 py-2 text-sm tabular-nums bg-white border border-emerald-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Rose PURCHASE / EXPENSE Panel */}
                  <div className="lg:col-span-7 rounded-xl border border-rose-200 bg-rose-50/40 p-4 space-y-3">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-rose-800">
                      <span className="w-2 h-2 rounded-full bg-rose-500" />
                      <span>PURCHASE / EXPENSE</span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {[
                        { label: "Fuel (₹)", val: fuel, set: setFuel },
                        { label: "Toll (₹)", val: toll, set: setToll },
                        { label: "Other (₹)", val: other, set: setOther },
                        { label: "DA (₹)", val: da, set: setDa },
                      ].map((f) => (
                        <div key={f.label}>
                          <label className="block text-xs font-medium text-slate-700 mb-1">
                            {f.label}
                          </label>
                          <input
                            type="number"
                            step="0.01"
                            value={f.val}
                            onChange={(e) => f.set(e.target.value)}
                            onFocus={(e) => e.target.select()}
                            className="w-full px-3 py-2 text-sm tabular-nums bg-white border border-rose-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-rose-500"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Date <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    required
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Fixed Expense Description <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    value={details}
                    onChange={(e) => setDetails(e.target.value)}
                    placeholder="e.g. Monthly EMI / Insurance / Maintenance"
                    required
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Fixed Expense Amount (₹) <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={fixedExpense}
                    onChange={(e) => setFixedExpense(e.target.value)}
                    onFocus={(e) => e.target.select()}
                    required
                    className="w-full px-3 py-2 text-sm tabular-nums border border-rose-300 rounded-lg"
                  />
                </div>
              </div>
            )}

            {/* Formula Bar + Clear & Save */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 rounded-[var(--radius-control)] bg-[var(--color-page)] border border-[var(--color-border)]">
              <div className="flex flex-wrap items-center gap-5 text-xs">
                <div>
                  <div className="text-[10px] text-[var(--color-text-muted)]">Total sale</div>
                  <div className="text-sm font-bold tabular-nums text-[var(--color-money-positive)]">
                    {formatCurrency(liveSale)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-[var(--color-text-muted)]">Total expense</div>
                  <div className="text-sm font-bold tabular-nums text-[var(--color-money-negative)]">
                    {formatCurrency(liveExpense)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-[var(--color-text-muted)]">Trip balance</div>
                  <div
                    className="text-sm font-bold tabular-nums"
                    style={{
                      color:
                        liveBalance > 0
                          ? "var(--color-money-positive)"
                          : liveBalance < 0
                            ? "var(--color-money-negative)"
                            : "var(--color-text)",
                    }}
                  >
                    {formatCurrency(liveBalance)}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={clearForm}
                  className="btn-outlined inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{editingId ? "Cancel" : "Clear"}</span>
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-primary inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{submitting ? "Saving..." : editingId ? "Update" : "Save"}</span>
                </button>
              </div>
            </div>
          </div>
        </form>

        {/* Unified Statement Table */}
        <div className="panel-card overflow-clip">
          <div className="px-5 py-3.5 border-b border-[var(--color-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-[var(--color-text)]">Unified statement</h3>
              <p className="text-[11px] text-[var(--color-text-muted)]">
                Trip details, sale, purchase/expense, and trip balance in one row
              </p>
            </div>
            <div className="no-print flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[var(--color-text-muted)] absolute left-2.5 top-2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search date, driver, details..."
                  className="input-control pl-8 pr-3 py-1.5 text-xs w-52"
                />
              </div>
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as "ALL" | "TRIP" | "FIXED")}
                className="input-control px-2.5 py-1.5 text-xs"
              >
                <option value="ALL">All</option>
                <option value="TRIP">Trip entries</option>
                <option value="FIXED">Fixed expenses</option>
              </select>
            </div>
          </div>

          <div>
            <table className="w-full text-[11px] border-collapse table-light sticky-page-table">
              <thead>
                <tr className="text-[10px] font-semibold">
                  <th className="px-1.5 py-2 text-left">Date</th>
                  <th className="px-1.5 py-2 text-left">Start km</th>
                  <th className="px-1.5 py-2 text-left">Driver</th>
                  <th className="px-1.5 py-2 text-left">Details</th>
                  <th className="px-1.5 py-2 text-right">Credit</th>
                  <th className="px-1.5 py-2 text-right">Cash</th>
                  <th className="px-1.5 py-2 text-right">Total sale</th>
                  <th className="px-1.5 py-2 text-right">Fuel</th>
                  <th className="px-1.5 py-2 text-right">Toll</th>
                  <th className="px-1.5 py-2 text-right">Other</th>
                  <th className="px-1.5 py-2 text-right">DA</th>
                  <th className="px-1.5 py-2 text-right">Total exp</th>
                  <th className="px-1.5 py-2 text-right">Trip bal</th>
                  <th className="px-1.5 py-2 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)]">
                {loading ? (
                  <tr>
                    <td colSpan={14} className="px-4 py-8 text-center text-[var(--color-text-muted)]">
                      Loading car statement...
                    </td>
                  </tr>
                ) : entries.length === 0 ? (
                  <tr>
                    <td colSpan={14} className="px-4 py-8 text-center text-[var(--color-text-muted)]">
                      No entries yet for this car. Add a Trip entry or Fixed monthly expense above.
                    </td>
                  </tr>
                ) : (
                  entries.map((r) => (
                    <tr key={r.id}>
                      <td className="px-1.5 py-2 whitespace-nowrap">{r.date}</td>
                      <td className="px-1.5 py-2 tabular-nums text-[var(--color-text-muted)]">
                        {Number(r.startKm) === 0 ? "—" : formatMoney(r.startKm)}
                      </td>
                      <td className="px-1.5 py-2">
                        {r.driverName ? (
                          <span className="px-1.5 py-0.5 rounded bg-[var(--color-page)] border border-[var(--color-border)] font-medium text-[10px]">
                            {r.driverName}
                          </span>
                        ) : (
                          <span className="px-1.5 py-0.5 rounded bg-[var(--color-page)] border border-[var(--color-border)] text-[var(--color-money-negative)] font-medium text-[10px]">
                            Fixed
                          </span>
                        )}
                      </td>
                      <td className="px-1.5 py-2 font-medium text-[var(--color-text)] break-words">
                        {r.details}
                      </td>
                      <td className="px-1.5 py-2 text-right">
                        <MoneyCell value={r.creditSale} showCurrency />
                      </td>
                      <td className="px-1.5 py-2 text-right">
                        <MoneyCell value={r.cashSale} showCurrency />
                      </td>
                      <td className="px-1.5 py-2 text-right font-semibold">
                        <MoneyCell value={r.totalSale} highlightSign showCurrency />
                      </td>
                      <td className="px-1.5 py-2 text-right">
                        <MoneyCell value={r.fuel} showCurrency />
                      </td>
                      <td className="px-1.5 py-2 text-right">
                        <MoneyCell value={r.toll} showCurrency />
                      </td>
                      <td className="px-1.5 py-2 text-right">
                        <MoneyCell value={r.other} showCurrency />
                      </td>
                      <td className="px-1.5 py-2 text-right">
                        <MoneyCell value={r.da} showCurrency />
                      </td>
                      <td className="px-1.5 py-2 text-right font-semibold">
                        <MoneyCell value={r.totalExpense} showCurrency />
                      </td>
                      <td className="px-1.5 py-2 text-right font-semibold">
                        <MoneyCell value={r.tripBalance} highlightSign showCurrency />
                      </td>
                      <td className="px-1.5 py-2 text-center whitespace-nowrap space-x-1">
                        <button
                          type="button"
                          onClick={() => startEdit(r)}
                          title="Edit"
                          className="p-1 rounded hover:bg-[var(--color-page)] text-[var(--color-text)]"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(r)}
                          title="Delete"
                          className="p-1 rounded hover:bg-[var(--color-page)] text-[var(--color-money-negative)]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
