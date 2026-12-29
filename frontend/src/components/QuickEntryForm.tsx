"use client";

import React, { useEffect, useMemo, useState } from "react";
import { CheckCircle2, AlertCircle, RotateCcw, FileText, Save, Receipt } from "lucide-react";
import { formatCurrency, formatMoney, MoneyCell } from "./MoneyCell";

interface DriverOption {
  id: string;
  driverCode: string;
  name: string;
  netBalance: string;
}

interface VehicleOption {
  id: string;
  vehicleCode: string;
  registrationNumber: string;
  vehicleType: string;
}

interface RecentEntry {
  id: string;
  entryCode: string;
  date: string;
  tripDetails: string;
  offAdv: string;
  custAdv: string;
  startKm: string;
  fuel: string;
  tollParking: string;
  other: string;
  da: string;
  cashJama: string;
  tripBalance: string;
  driver?: { name: string };
  vehicle: { registrationNumber: string };
}

export function QuickEntryForm({
  fixedDriverId,
  onSuccess,
  showDriverPreview = true,
}: {
  fixedDriverId?: string;
  onSuccess?: () => void;
  showDriverPreview?: boolean;
}) {
  const today = new Date().toISOString().slice(0, 10);

  const [drivers, setDrivers] = useState<DriverOption[]>([]);
  const [vehicles, setVehicles] = useState<VehicleOption[]>([]);
  const [recentEntries, setRecentEntries] = useState<RecentEntry[]>([]);
  const [driverNetBalance, setDriverNetBalance] = useState<string>("0");

  const [date, setDate] = useState(today);
  const [driverId, setDriverId] = useState(fixedDriverId || "");
  const [vehicleId, setVehicleId] = useState("");
  const [tripDetails, setTripDetails] = useState("");
  const [offAdv, setOffAdv] = useState("0");
  const [custAdv, setCustAdv] = useState("0");
  const [startKm, setStartKm] = useState("0");
  const [fuel, setFuel] = useState("0");
  const [tollParking, setTollParking] = useState("0");
  const [other, setOther] = useState("0");
  const [da, setDa] = useState("0");
  const [cashJama, setCashJama] = useState("0");
  const [remark, setRemark] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      fetch("/api/drivers?status=ACTIVE").then((r) => r.json()),
      fetch("/api/vehicles?status=ACTIVE").then((r) => r.json()),
    ])
      .then(([dData, vData]) => {
        setDrivers(dData.drivers || []);
        setVehicles(vData.vehicles || []);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (fixedDriverId) setDriverId(fixedDriverId);
  }, [fixedDriverId]);

  useEffect(() => {
    if (!showDriverPreview) {
      setRecentEntries([]);
      setDriverNetBalance("0");
      return;
    }
    if (!driverId) {
      setDriverNetBalance("0");
      fetch(`/api/entries?page=1&pageSize=10&sortDir=desc`)
        .then((r) => r.json())
        .then((data) => {
          if (data.entries) setRecentEntries(data.entries.slice(0, 10));
        })
        .catch(() => {});
      return;
    }
    fetch(`/api/drivers/${driverId}?page=1&pageSize=10&sortDir=desc`)
      .then((r) => r.json())
      .then((data) => {
        if (data.summary) setDriverNetBalance(data.summary.netClosingBalance);
        if (data.ledger?.entries) setRecentEntries(data.ledger.entries.slice(0, 10));
      })
      .catch(() => {});
  }, [driverId, showDriverPreview, success]);

  const { totalAdvances, totalExpenses, liveTripBalance } = useMemo(() => {
    const n = (v: string) => {
      const parsed = Number(v || 0);
      return Number.isFinite(parsed) ? parsed : 0;
    };
    const advances = Math.round((n(offAdv) + n(custAdv)) * 100) / 100;
    const expenses =
      Math.round((n(fuel) + n(tollParking) + n(other) + n(da) + n(cashJama)) * 100) / 100;
    return {
      totalAdvances: advances,
      totalExpenses: expenses,
      liveTripBalance: Math.round((advances - expenses) * 100) / 100,
    };
  }, [offAdv, custAdv, fuel, tollParking, other, da, cashJama]);

  const previewTotals = useMemo(() => {
    return recentEntries.reduce(
      (acc, r) => {
        const n = (v: string) => {
          const parsed = Number(v || 0);
          return Number.isFinite(parsed) ? parsed : 0;
        };
        acc.advances += n(r.offAdv) + n(r.custAdv);
        acc.expenses += n(r.fuel) + n(r.tollParking) + n(r.other) + n(r.da);
        acc.cashJama += n(r.cashJama);
        acc.net += n(r.tripBalance);
        return acc;
      },
      { advances: 0, expenses: 0, cashJama: 0, net: 0 }
    );
  }, [recentEntries]);

  function resetForm() {
    setDate(today);
    if (!fixedDriverId) setDriverId("");
    setVehicleId("");
    setTripDetails("");
    setOffAdv("0");
    setCustAdv("0");
    setStartKm("0");
    setFuel("0");
    setTollParking("0");
    setOther("0");
    setDa("0");
    setCashJama("0");
    setRemark("");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setSuccess(null);

    if (!driverId) {
      setError("Please select a driver.");
      return;
    }
    if (!vehicleId) {
      setError("Please select a vehicle.");
      return;
    }
    if (!tripDetails.trim()) {
      setError("Please enter trip details.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/entries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date,
          driverId,
          vehicleId,
          tripDetails,
          offAdv,
          custAdv,
          startKm,
          fuel,
          tollParking,
          other,
          da,
          cashJama,
          remark,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save trip entry.");
        return;
      }
      setSuccess(
        `Entry ${data.entry.entryCode} saved! Trip Balance: ₹${formatMoney(
          data.entry.tripBalance
        )} | Running Balance: ₹${formatMoney(data.entry.runningBalance)}`
      );
      resetForm();
      onSuccess?.();
    } catch {
      setError("Network error while saving entry.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-5">
      <form
        onSubmit={handleSubmit}
        className="panel-card overflow-hidden"
      >
        <div className="px-5 py-3.5 border-b border-[var(--color-border)] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-[var(--radius-control)] bg-[var(--color-page)] text-[var(--color-primary)] border border-[var(--color-border)] flex items-center justify-center">
              <FileText className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[var(--color-text)]">
                Record new driver entry
              </h2>
              <p className="text-[11px] text-[var(--color-text-muted)]">
                Drivers entry form — negative values allowed where applicable
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={resetForm}
            className="btn-outlined inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        </div>

        <div className="p-5 space-y-4">
          {error && (
            <div className="flex items-start gap-2 p-3 rounded-[var(--radius-control)] border border-[var(--color-money-negative)]/30 bg-[var(--color-page)] text-[var(--color-money-negative)] text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
          {success && (
            <div className="flex items-start gap-2 p-3 rounded-[var(--radius-control)] border border-[var(--color-money-positive)]/30 bg-[var(--color-page)] text-[var(--color-money-positive)] text-xs">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{success}</span>
            </div>
          )}

          {/* Top 4-column row: Driver, Car, Date, Trip Details */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-[var(--color-text)] mb-1">
                Driver <span className="text-[var(--color-money-negative)]">*</span>
              </label>
              <select
                value={driverId}
                onChange={(e) => setDriverId(e.target.value)}
                disabled={Boolean(fixedDriverId)}
                required
                className="input-control w-full px-3 py-2 text-sm disabled:opacity-60"
              >
                <option value="">Select driver...</option>
                {drivers.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.driverCode})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Car <span className="text-rose-600">*</span>
              </label>
              <select
                value={vehicleId}
                onChange={(e) => setVehicleId(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">Select vehicle...</option>
                {vehicles.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.registrationNumber} ({v.vehicleType})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Date <span className="text-rose-600">*</span>
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Trip Details <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                value={tripDetails}
                onChange={(e) => setTripDetails(e.target.value)}
                placeholder="e.g. Pune to Mumbai Trip"
                required
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          {/* Two-panel Advances (Green) & Expenses/KM/Cash Jama (Rose) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Green Advances Panel */}
            <div className="lg:col-span-4 rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-800">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>Advances (Jama)</span>
                </div>
                <span className="text-xs font-bold tabular-nums text-emerald-700">
                  ₹ {formatMoney(totalAdvances)}
                </span>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    1. Office Advance (₹)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={offAdv}
                    onChange={(e) => setOffAdv(e.target.value)}
                    onFocus={(e) => e.target.select()}
                    placeholder="0"
                    className="w-full px-3 py-2 text-sm tabular-nums bg-white border border-emerald-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    2. Customer Advance (₹)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={custAdv}
                    onChange={(e) => setCustAdv(e.target.value)}
                    onFocus={(e) => e.target.select()}
                    placeholder="0"
                    className="w-full px-3 py-2 text-sm tabular-nums bg-white border border-emerald-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>
            </div>

            {/* Rose Expenses, Start KM & Cash Jama Panel */}
            <div className="lg:col-span-8 rounded-xl border border-rose-200 bg-rose-50/40 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-bold text-rose-800">
                  <Receipt className="w-4 h-4 text-rose-600" />
                  <span>Expenses, Start KM &amp; Cash Jama</span>
                </div>
                <span className="text-xs font-bold tabular-nums text-rose-700">
                  ₹ {formatMoney(totalExpenses)}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {[
                  { label: "3. Start KM (Odometer)", val: startKm, set: setStartKm },
                  { label: "4. Fuel (₹)", val: fuel, set: setFuel },
                  { label: "5. Toll / Parking (₹)", val: tollParking, set: setTollParking },
                  { label: "6. Other (₹)", val: other, set: setOther },
                  { label: "7. DA (₹)", val: da, set: setDa },
                  { label: "8. Cash Jama Office (₹)", val: cashJama, set: setCashJama },
                ].map((field) => (
                  <div key={field.label}>
                    <label className="block text-xs font-medium text-slate-700 mb-1 truncate">
                      {field.label}
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={field.val}
                      onChange={(e) => field.set(e.target.value)}
                      onFocus={(e) => e.target.select()}
                      placeholder="0"
                      className="w-full px-3 py-2 text-sm tabular-nums bg-white border border-rose-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-rose-500"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Optional Remark */}
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Remark (Optional)
            </label>
            <input
              type="text"
              value={remark}
              onChange={(e) => setRemark(e.target.value)}
              placeholder="Optional trip notes or remarks"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Formula Pill + Submit Button */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-[var(--color-border)]">
            <div className="inline-flex flex-wrap items-center gap-3 px-4 py-2.5 rounded-[var(--radius-control)] bg-[var(--color-page)] border border-[var(--color-border)] text-xs">
              <div>
                <div className="text-[10px] text-[var(--color-text-muted)]">Total advances</div>
                <div className="font-bold tabular-nums text-[var(--color-money-positive)]">
                  {formatCurrency(totalAdvances)}
                </div>
              </div>
              <span className="text-[var(--color-text-muted)] font-bold">−</span>
              <div>
                <div className="text-[10px] text-[var(--color-text-muted)]">Total expenses + cash jama</div>
                <div className="font-bold tabular-nums text-[var(--color-money-negative)]">
                  {formatCurrency(totalExpenses)}
                </div>
              </div>
              <span className="text-[var(--color-text-muted)] font-bold">=</span>
              <div>
                <div className="text-[10px] text-[var(--color-text-muted)]">Trip balance</div>
                <div
                  className="text-sm font-bold tabular-nums"
                  style={{
                    color:
                      liveTripBalance > 0
                        ? "var(--color-money-positive)"
                        : liveTripBalance < 0
                          ? "var(--color-money-negative)"
                          : "var(--color-text)",
                  }}
                >
                  {formatCurrency(liveTripBalance)}
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn-primary inline-flex items-center justify-center gap-2 px-6 py-2.5 text-sm font-semibold disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{submitting ? "Saving..." : "Submit entry"}</span>
            </button>
          </div>
        </div>
      </form>

      {showDriverPreview && (
        <>
          {/* 4 Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="panel-card p-4">
              <div className="text-xs font-medium text-[var(--color-text-muted)]">
                Office + customer advance (last 10)
              </div>
              <div className="mt-1 text-lg font-bold tabular-nums text-[var(--color-money-positive)]">
                {formatCurrency(previewTotals.advances)}
              </div>
            </div>
            <div className="panel-card p-4">
              <div className="text-xs font-medium text-[var(--color-text-muted)]">
                Expenses (fuel + toll + other + DA)
              </div>
              <div className="mt-1 text-lg font-bold tabular-nums text-[var(--color-money-negative)]">
                {formatCurrency(previewTotals.expenses)}
              </div>
            </div>
            <div className="panel-card p-4">
              <div className="text-xs font-medium text-[var(--color-text-muted)]">
                Cash jama office (last 10)
              </div>
              <div className="mt-1 text-lg font-bold tabular-nums text-[var(--color-primary)]">
                {formatCurrency(previewTotals.cashJama)}
              </div>
            </div>
            <div className="panel-card p-4">
              <div className="text-xs font-medium text-[var(--color-text-muted)]">
                {driverId ? "Selected driver net balance" : "Net balance (last 10 entries)"}
              </div>
              <div className="mt-1 text-lg font-bold tabular-nums text-[var(--color-text)]">
                {formatCurrency(driverId ? driverNetBalance : previewTotals.net)}
              </div>
            </div>
          </div>

          {/* Last 10 Entries Report Table */}
          <div className="panel-card overflow-clip">
            <div className="px-5 py-3.5 border-b border-[var(--color-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-[var(--color-text)]">
                  {driverId
                    ? `Selected driver last 10 entries (${recentEntries.length})`
                    : `Recent entries — last 10 (${recentEntries.length})`}
                </h3>
                <p className="text-[11px] text-[var(--color-text-muted)]">
                  Total = (Office advance + Customer advance) − (Fuel + Toll/P + Other + DA + Cash jama)
                </p>
              </div>
              {driverId && (
                <span className="text-xs font-semibold text-[var(--color-text)] bg-[var(--color-page)] border border-[var(--color-border)] px-3 py-1 rounded-full">
                  Current net balance:{" "}
                  <span className="font-bold">{formatCurrency(driverNetBalance)}</span>
                </span>
              )}
            </div>
            <div>
              <table className="w-full text-[11px] table-light">
                <thead>
                  <tr>
                    <th className="px-2 py-2 text-left">Date</th>
                    {!driverId && (
                      <th className="px-2 py-2 text-left">Driver</th>
                    )}
                    <th className="px-2 py-2 text-left">Car</th>
                    <th className="px-2 py-2 text-left">Trip details</th>
                    <th className="px-2 py-2 text-right">Off adv</th>
                    <th className="px-2 py-2 text-right">Cust adv</th>
                    <th className="px-2 py-2 text-right">Start km</th>
                    <th className="px-2 py-2 text-right">Fuel</th>
                    <th className="px-2 py-2 text-right">Toll/P</th>
                    <th className="px-2 py-2 text-right">Other</th>
                    <th className="px-2 py-2 text-right">DA</th>
                    <th className="px-2 py-2 text-right">Cash jama</th>
                    <th className="px-2 py-2 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-border)]">
                  {recentEntries.length === 0 ? (
                    <tr>
                      <td
                        colSpan={driverId ? 12 : 13}
                        className="px-3 py-8 text-center text-[var(--color-text-muted)]"
                      >
                        {driverId ? "No entries yet for this driver." : "No entries yet."}
                      </td>
                    </tr>
                  ) : (
                    recentEntries.map((r) => (
                      <tr key={r.id}>
                        <td className="px-2 py-2 whitespace-nowrap">{r.date}</td>
                        {!driverId && (
                          <td className="px-2 py-2 font-medium text-[var(--color-text)] break-words">
                            {r.driver?.name ?? "—"}
                          </td>
                        )}
                        <td className="px-2 py-2">{r.vehicle.registrationNumber}</td>
                        <td className="px-2 py-2 break-words">{r.tripDetails}</td>
                        <td className="px-2 py-2 text-right"><MoneyCell value={r.offAdv} showCurrency /></td>
                        <td className="px-2 py-2 text-right"><MoneyCell value={r.custAdv} showCurrency /></td>
                        <td className="px-2 py-2 text-right tabular-nums text-[var(--color-text-muted)]">
                          {formatMoney(r.startKm)}
                        </td>
                        <td className="px-2 py-2 text-right"><MoneyCell value={r.fuel} showCurrency /></td>
                        <td className="px-2 py-2 text-right"><MoneyCell value={r.tollParking} showCurrency /></td>
                        <td className="px-2 py-2 text-right"><MoneyCell value={r.other} showCurrency /></td>
                        <td className="px-2 py-2 text-right"><MoneyCell value={r.da} showCurrency /></td>
                        <td className="px-2 py-2 text-right"><MoneyCell value={r.cashJama} showCurrency /></td>
                        <td className="px-2 py-2 text-right">
                          <MoneyCell value={r.tripBalance} highlightSign showCurrency />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
