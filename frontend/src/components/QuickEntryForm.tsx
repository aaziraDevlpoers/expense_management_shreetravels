"use client";

import React, { useEffect, useMemo, useState } from "react";
import { CheckCircle2, AlertCircle, RotateCcw } from "lucide-react";
import { formatMoney, MoneyCell } from "./MoneyCell";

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
  daPay: string;
  fuel: string;
  tollParking: string;
  other: string;
  da: string;
  cashJama: string;
  tripBalance: string;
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
  const [daPay, setDaPay] = useState("0");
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
    if (!driverId || !showDriverPreview) {
      setRecentEntries([]);
      setDriverNetBalance("0");
      return;
    }
    fetch(`/api/drivers/${driverId}?page=1&pageSize=10&sortDir=desc`)
      .then((r) => r.json())
      .then((data) => {
        if (data.summary) setDriverNetBalance(data.summary.netClosingBalance);
        if (data.ledger?.entries) setRecentEntries(data.ledger.entries.slice(0, 5));
      })
      .catch(() => {});
  }, [driverId, showDriverPreview, success]);

  const liveTripBalance = useMemo(() => {
    const n = (v: string) => {
      const parsed = Number(v || 0);
      return Number.isFinite(parsed) ? parsed : 0;
    };
    const advances = n(offAdv) + n(custAdv);
    const expenses =
      n(daPay) + n(fuel) + n(tollParking) + n(other) + n(da) + n(cashJama);
    return Math.round((advances - expenses) * 100) / 100;
  }, [offAdv, custAdv, daPay, fuel, tollParking, other, da, cashJama]);

  function resetForm() {
    setDate(today);
    if (!fixedDriverId) setDriverId("");
    setVehicleId("");
    setTripDetails("");
    setOffAdv("0");
    setCustAdv("0");
    setDaPay("0");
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
          daPay,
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
        className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden"
      >
        <div className="bg-[#234675] text-white px-5 py-3 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold tracking-wide">
              DRIVER HISOB — QUICK DATA ENTRY FORM
            </h2>
            <p className="text-[11px] text-slate-200">
              Keyboard-friendly entry form. Negative values allowed where applicable.
            </p>
          </div>
          <div className="text-right">
            <div className="text-[10px] uppercase tracking-wider text-slate-200">
              Auto Trip Balance
            </div>
            <div
              className={`text-lg font-bold tabular-nums ${
                liveTripBalance > 0
                  ? "text-emerald-300"
                  : liveTripBalance < 0
                    ? "text-rose-300"
                    : "text-white"
              }`}
            >
              ₹ {formatMoney(liveTripBalance)}
            </div>
          </div>
        </div>

        <div className="p-5 space-y-4">
          {error && (
            <div className="flex items-start gap-2 p-3 rounded-md bg-rose-50 border border-rose-200 text-rose-800 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
          {success && (
            <div className="flex items-start gap-2 p-3 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{success}</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                DATE <span className="text-rose-600">*</span>
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#234675]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                DRIVER <span className="text-rose-600">*</span>
              </label>
              <select
                value={driverId}
                onChange={(e) => setDriverId(e.target.value)}
                disabled={Boolean(fixedDriverId)}
                required
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-[#234675] disabled:bg-slate-100"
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
                CAR (VEHICLE) <span className="text-rose-600">*</span>
              </label>
              <select
                value={vehicleId}
                onChange={(e) => setVehicleId(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-[#234675]"
              >
                <option value="">Select vehicle...</option>
                {vehicles.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.registrationNumber} — {v.vehicleType}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              TRIP DETAILS <span className="text-rose-600">*</span>
            </label>
            <input
              type="text"
              value={tripDetails}
              onChange={(e) => setTripDetails(e.target.value)}
              placeholder="e.g. O/T 3 DAYS / DROP - CR + PICKUP - CASH"
              required
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#234675]"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
            {[
              { label: "OFF ADV", val: offAdv, set: setOffAdv, hint: "Office advance (₹)" },
              { label: "CUST ADV", val: custAdv, set: setCustAdv, hint: "Customer advance (₹)" },
              { label: "DA PAY", val: daPay, set: setDaPay, hint: "Daily allowance paid (₹)" },
              { label: "FUEL", val: fuel, set: setFuel, hint: "Fuel expense (₹)" },
              { label: "TOLL/P", val: tollParking, set: setTollParking, hint: "Toll & parking (₹)" },
              { label: "OTHER", val: other, set: setOther, hint: "Other expenses (₹)" },
              { label: "DA", val: da, set: setDa, hint: "Applicable DA (₹)" },
              { label: "CASH JAMA", val: cashJama, set: setCashJama, hint: "Cash deposited (₹)" },
            ].map((field) => (
              <div key={field.label}>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {field.label}
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={field.val}
                  onChange={(e) => field.set(e.target.value)}
                  onFocus={(e) => e.target.select()}
                  placeholder="0"
                  className="w-full px-3 py-2 text-sm tabular-nums border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#234675]"
                />
                <span className="text-[10px] text-slate-400">{field.hint}</span>
              </div>
            ))}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              REMARK (Optional)
            </label>
            <input
              type="text"
              value={remark}
              onChange={(e) => setRemark(e.target.value)}
              placeholder="Optional trip notes or remarks"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#234675]"
            />
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded-md transition-colors"
            >
              {submitting ? "Saving..." : "Submit Entry"}
            </button>
          </div>
        </div>
      </form>

      {showDriverPreview && driverId && (
        <div className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
          <div className="bg-[#334479] text-white px-4 py-2.5 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide">
              Selected Driver Live Balance & Recent Entries
            </span>
            <span className="text-xs font-semibold">
              Current Net Balance:{" "}
              <span className="underline ml-1">₹ {formatMoney(driverNetBalance)}</span>
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-100 text-slate-700 border-b border-slate-200">
                <tr>
                  <th className="px-3 py-2 text-left">DATE</th>
                  <th className="px-3 py-2 text-left">CAR</th>
                  <th className="px-3 py-2 text-left">TRIP DETAILS</th>
                  <th className="px-3 py-2 text-right">OFF ADV</th>
                  <th className="px-3 py-2 text-right">CUST ADV</th>
                  <th className="px-3 py-2 text-right">FUEL</th>
                  <th className="px-3 py-2 text-right">DA</th>
                  <th className="px-3 py-2 text-right">CASH JAMA</th>
                  <th className="px-3 py-2 text-right">BALANCE</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentEntries.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-3 py-4 text-center text-slate-500">
                      No entries yet for this driver.
                    </td>
                  </tr>
                ) : (
                  recentEntries.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50">
                      <td className="px-3 py-2 whitespace-nowrap">{r.date}</td>
                      <td className="px-3 py-2 whitespace-nowrap">{r.vehicle.registrationNumber}</td>
                      <td className="px-3 py-2 max-w-xs truncate">{r.tripDetails}</td>
                      <td className="px-3 py-2 text-right"><MoneyCell value={r.offAdv} /></td>
                      <td className="px-3 py-2 text-right"><MoneyCell value={r.custAdv} /></td>
                      <td className="px-3 py-2 text-right"><MoneyCell value={r.fuel} /></td>
                      <td className="px-3 py-2 text-right"><MoneyCell value={r.da} /></td>
                      <td className="px-3 py-2 text-right"><MoneyCell value={r.cashJama} /></td>
                      <td className="px-3 py-2 text-right">
                        <MoneyCell value={r.tripBalance} highlightSign />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
