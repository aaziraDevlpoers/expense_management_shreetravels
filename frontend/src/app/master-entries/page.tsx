"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { formatMoney, MoneyCell } from "@/components/MoneyCell";
import { CopyEntryButton } from "@/components/CopyEntryButton";
import { ArrowUpDown, Download, Search } from "lucide-react";

interface MasterEntryRow {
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
  runningBalance: string;
  remark: string | null;
  createdAt: string;
  updatedAt: string;
  driver: { id: string; driverCode: string; name: string };
  vehicle: { id: string; registrationNumber: string };
  createdBy: { name: string };
  updatedBy: { name: string };
}

export default function MasterEntriesPage() {
  const [entries, setEntries] = useState<MasterEntryRow[]>([]);
  const [totals, setTotals] = useState<Record<string, string>>({});
  const [pagination, setPagination] = useState({ page: 1, pageSize: 25, total: 0, totalPages: 1 });
  const [drivers, setDrivers] = useState<Array<{ id: string; name: string }>>([]);
  const [vehicles, setVehicles] = useState<Array<{ id: string; registrationNumber: string }>>([]);

  const [search, setSearch] = useState("");
  const [driverId, setDriverId] = useState("");
  const [vehicleId, setVehicleId] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [sortBy, setSortBy] = useState("date");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch("/api/drivers").then((r) => r.json()),
      fetch("/api/vehicles").then((r) => r.json()),
    ]).then(([d, v]) => {
      setDrivers(d.drivers || []);
      setVehicles(v.vehicles || []);
    });
  }, []);

  const loadEntries = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        page: String(page),
        pageSize: "25",
        sortBy,
        sortDir,
      });
      if (search) qs.set("search", search);
      if (driverId) qs.set("driverId", driverId);
      if (vehicleId) qs.set("vehicleId", vehicleId);
      if (fromDate) qs.set("fromDate", fromDate);
      if (toDate) qs.set("toDate", toDate);

      const res = await fetch(`/api/entries?${qs.toString()}`);
      if (res.ok) {
        const json = await res.json();
        setEntries(json.entries || []);
        setTotals(json.totals || {});
        setPagination(json.pagination);
      }
    } finally {
      setLoading(false);
    }
  }, [page, sortBy, sortDir, search, driverId, vehicleId, fromDate, toDate]);

  useEffect(() => {
    loadEntries();
  }, [loadEntries]);

  const exportQs = new URLSearchParams({ type: "master" });
  if (driverId) exportQs.set("driverId", driverId);
  if (vehicleId) exportQs.set("vehicleId", vehicleId);
  if (fromDate) exportQs.set("fromDate", fromDate);
  if (toDate) exportQs.set("toDate", toDate);

  return (
    <AppShell
      title="Master Entries"
      subtitle="Centralized database of all trip records entered by all BPO employees & Admin"
      actions={
        <a
          href={`/api/export/excel?${exportQs.toString()}`}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-emerald-700 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-medium"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export Excel</span>
        </a>
      }
    >
      <div className="space-y-4">
        <div className="bg-white p-3.5 rounded-lg border border-slate-200 flex flex-wrap items-center gap-2.5 text-xs">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search trip details, entry ID, driver, vehicle..."
              className="w-full pl-8 pr-3 py-1.5 border border-slate-300 rounded"
            />
          </div>
          <select
            value={driverId}
            onChange={(e) => {
              setDriverId(e.target.value);
              setPage(1);
            }}
            className="px-2.5 py-1.5 border border-slate-300 rounded bg-white"
          >
            <option value="">All Drivers</option>
            {drivers.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
          <select
            value={vehicleId}
            onChange={(e) => {
              setVehicleId(e.target.value);
              setPage(1);
            }}
            className="px-2.5 py-1.5 border border-slate-300 rounded bg-white"
          >
            <option value="">All Vehicles</option>
            {vehicles.map((v) => (
              <option key={v.id} value={v.id}>
                {v.registrationNumber}
              </option>
            ))}
          </select>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => {
              setFromDate(e.target.value);
              setPage(1);
            }}
            className="px-2.5 py-1.5 border border-slate-300 rounded"
          />
          <input
            type="date"
            value={toDate}
            onChange={(e) => {
              setToDate(e.target.value);
              setPage(1);
            }}
            className="px-2.5 py-1.5 border border-slate-300 rounded"
          />
          <button
            onClick={() => {
              setSortBy("date");
              setSortDir((d) => (d === "desc" ? "asc" : "desc"));
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-slate-300 rounded bg-slate-50"
          >
            <ArrowUpDown className="w-3.5 h-3.5" />
            <span>Date ({sortDir})</span>
          </button>
        </div>

        <div className="bg-white rounded-lg border border-slate-300 shadow-sm overflow-hidden">
          <div className="max-h-[68vh] overflow-y-auto">
            <table className="w-full text-[11px] ledger-table border-collapse">
              <thead>
                <tr className="bg-[#234675] text-white leading-tight">
                  <th className="px-1.5 py-2 text-left">ID / DATE</th>
                  <th className="px-1.5 py-2 text-left">DRIVER</th>
                  <th className="px-1.5 py-2 text-left">CAR</th>
                  <th className="px-1.5 py-2 text-left">TRIP DETAILS</th>
                  <th className="px-1.5 py-2 text-right">OFF ADV</th>
                  <th className="px-1.5 py-2 text-right">CUST ADV</th>
                  <th className="px-1.5 py-2 text-right">START KM</th>
                  <th className="px-1.5 py-2 text-right">FUEL</th>
                  <th className="px-1.5 py-2 text-right">TOLL/P</th>
                  <th className="px-1.5 py-2 text-right">OTHER</th>
                  <th className="px-1.5 py-2 text-right">DA</th>
                  <th className="px-1.5 py-2 text-right">CASH JAMA</th>
                  <th className="px-1.5 py-2 text-right">BALANCE</th>
                  <th className="px-1.5 py-2 text-left">REMARK</th>
                  <th className="px-1.5 py-2 text-left">BY</th>
                  <th className="px-1.5 py-2 text-center">ACT</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {loading ? (
                  <tr>
                    <td colSpan={16} className="px-4 py-8 text-center text-slate-500">
                      Loading master entries...
                    </td>
                  </tr>
                ) : entries.length === 0 ? (
                  <tr>
                    <td colSpan={16} className="px-4 py-8 text-center text-slate-500">
                      No entries found.
                    </td>
                  </tr>
                ) : (
                  entries.map((e) => (
                    <tr key={e.id} className="hover:bg-slate-50">
                      <td className="px-1.5 py-1.5">
                        <div className="font-mono text-[10px] text-slate-500">{e.entryCode}</div>
                        <div className="whitespace-nowrap">{e.date}</div>
                      </td>
                      <td className="px-1.5 py-1.5 font-medium break-words">
                        <Link
                          href={`/drivers/${e.driver.id}`}
                          className="text-[#234675] hover:underline"
                        >
                          {e.driver.name}
                        </Link>
                      </td>
                      <td className="px-1.5 py-1.5">{e.vehicle.registrationNumber}</td>
                      <td className="px-1.5 py-1.5 break-words">{e.tripDetails}</td>
                      <td className="px-1.5 py-1.5 text-right"><MoneyCell value={e.offAdv} /></td>
                      <td className="px-1.5 py-1.5 text-right"><MoneyCell value={e.custAdv} /></td>
                      <td className="px-1.5 py-1.5 text-right tabular-nums text-slate-600">{formatMoney(e.startKm)}</td>
                      <td className="px-1.5 py-1.5 text-right"><MoneyCell value={e.fuel} /></td>
                      <td className="px-1.5 py-1.5 text-right"><MoneyCell value={e.tollParking} /></td>
                      <td className="px-1.5 py-1.5 text-right"><MoneyCell value={e.other} /></td>
                      <td className="px-1.5 py-1.5 text-right"><MoneyCell value={e.da} /></td>
                      <td className="px-1.5 py-1.5 text-right"><MoneyCell value={e.cashJama} /></td>
                      <td className="px-1.5 py-1.5 text-right bg-slate-50/60">
                        <MoneyCell value={e.tripBalance} highlightSign />
                      </td>
                      <td className="px-1.5 py-1.5 text-slate-600 break-words">{e.remark || "—"}</td>
                      <td className="px-1.5 py-1.5 text-slate-600">
                        <div className="truncate max-w-[80px]" title={`Created: ${e.createdBy.name} | Updated: ${e.updatedBy.name}`}>
                          {e.createdBy.name}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {new Date(e.updatedAt).toLocaleDateString()}
                        </div>
                      </td>
                      <td className="px-1.5 py-1.5 text-center">
                        <CopyEntryButton
                          entry={{
                            entryCode: e.entryCode,
                            date: e.date,
                            driverName: e.driver.name,
                            vehicleReg: e.vehicle.registrationNumber,
                            tripDetails: e.tripDetails,
                            offAdv: e.offAdv,
                            custAdv: e.custAdv,
                            startKm: e.startKm,
                            fuel: e.fuel,
                            tollParking: e.tollParking,
                            other: e.other,
                            da: e.da,
                            cashJama: e.cashJama,
                            tripBalance: e.tripBalance,
                            runningBalance: e.runningBalance,
                            remark: e.remark,
                          }}
                        />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              <tfoot className="bg-[#D8E2F8] font-bold text-slate-900 border-t-2 border-slate-300">
                <tr>
                  <td colSpan={4} className="px-1.5 py-2">FILTERED TOTALS</td>
                  <td className="px-1.5 py-2 text-right"><MoneyCell value={totals.offAdv} /></td>
                  <td className="px-1.5 py-2 text-right"><MoneyCell value={totals.custAdv} /></td>
                  <td className="px-1.5 py-2 text-right">—</td>
                  <td className="px-1.5 py-2 text-right"><MoneyCell value={totals.fuel} /></td>
                  <td className="px-1.5 py-2 text-right"><MoneyCell value={totals.tollParking} /></td>
                  <td className="px-1.5 py-2 text-right"><MoneyCell value={totals.other} /></td>
                  <td className="px-1.5 py-2 text-right"><MoneyCell value={totals.da} /></td>
                  <td className="px-1.5 py-2 text-right"><MoneyCell value={totals.cashJama} /></td>
                  <td className="px-1.5 py-2 text-right">
                    <MoneyCell value={totals.tripBalance} highlightSign />
                  </td>
                  <td colSpan={3}></td>
                </tr>
              </tfoot>
            </table>
          </div>

          {pagination.totalPages > 1 && (
            <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs">
              <span>
                Page {pagination.page} of {pagination.totalPages} ({pagination.total} records)
              </span>
              <div className="space-x-2">
                <button
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="px-2.5 py-1 border rounded bg-white disabled:opacity-40"
                >
                  Previous
                </button>
                <button
                  disabled={page >= pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="px-2.5 py-1 border rounded bg-white disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
