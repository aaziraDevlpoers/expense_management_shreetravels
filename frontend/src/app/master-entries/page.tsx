"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { formatMoney, MoneyCell } from "@/components/MoneyCell";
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
          <div className="overflow-x-auto max-h-[68vh]">
            <table className="w-full text-xs ledger-table border-collapse">
              <thead>
                <tr className="bg-[#234675] text-white">
                  <th className="px-2.5 py-2.5 text-left whitespace-nowrap">ENTRY ID</th>
                  <th className="px-2.5 py-2.5 text-left whitespace-nowrap">DATE</th>
                  <th className="px-2.5 py-2.5 text-left whitespace-nowrap">DRIVER</th>
                  <th className="px-2.5 py-2.5 text-left whitespace-nowrap">CAR</th>
                  <th className="px-2.5 py-2.5 text-left min-w-[200px]">TRIP DETAILS</th>
                  <th className="px-2.5 py-2.5 text-right whitespace-nowrap">OFF ADV</th>
                  <th className="px-2.5 py-2.5 text-right whitespace-nowrap">CUST ADV</th>
                  <th className="px-2.5 py-2.5 text-right whitespace-nowrap">START KM</th>
                  <th className="px-2.5 py-2.5 text-right whitespace-nowrap">FUEL</th>
                  <th className="px-2.5 py-2.5 text-right whitespace-nowrap">TOLL/P</th>
                  <th className="px-2.5 py-2.5 text-right whitespace-nowrap">OTHER</th>
                  <th className="px-2.5 py-2.5 text-right whitespace-nowrap">DA</th>
                  <th className="px-2.5 py-2.5 text-right whitespace-nowrap">CASH JAMA</th>
                  <th className="px-2.5 py-2.5 text-right whitespace-nowrap">BALANCE</th>
                  <th className="px-2.5 py-2.5 text-left min-w-[120px]">REMARK</th>
                  <th className="px-2.5 py-2.5 text-left whitespace-nowrap">CREATED BY</th>
                  <th className="px-2.5 py-2.5 text-left whitespace-nowrap">UPDATED BY</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {loading ? (
                  <tr>
                    <td colSpan={17} className="px-4 py-8 text-center text-slate-500">
                      Loading master entries...
                    </td>
                  </tr>
                ) : entries.length === 0 ? (
                  <tr>
                    <td colSpan={17} className="px-4 py-8 text-center text-slate-500">
                      No entries found.
                    </td>
                  </tr>
                ) : (
                  entries.map((e) => (
                    <tr key={e.id} className="hover:bg-slate-50">
                      <td className="px-2.5 py-2 font-mono text-slate-500 whitespace-nowrap">
                        {e.entryCode}
                      </td>
                      <td className="px-2.5 py-2 whitespace-nowrap">{e.date}</td>
                      <td className="px-2.5 py-2 font-medium whitespace-nowrap">
                        <Link
                          href={`/drivers/${e.driver.id}`}
                          className="text-[#234675] hover:underline"
                        >
                          {e.driver.name}
                        </Link>
                      </td>
                      <td className="px-2.5 py-2 whitespace-nowrap">{e.vehicle.registrationNumber}</td>
                      <td className="px-2.5 py-2">{e.tripDetails}</td>
                      <td className="px-2.5 py-2 text-right"><MoneyCell value={e.offAdv} /></td>
                      <td className="px-2.5 py-2 text-right"><MoneyCell value={e.custAdv} /></td>
                      <td className="px-2.5 py-2 text-right tabular-nums text-slate-600">{formatMoney(e.startKm)}</td>
                      <td className="px-2.5 py-2 text-right"><MoneyCell value={e.fuel} /></td>
                      <td className="px-2.5 py-2 text-right"><MoneyCell value={e.tollParking} /></td>
                      <td className="px-2.5 py-2 text-right"><MoneyCell value={e.other} /></td>
                      <td className="px-2.5 py-2 text-right"><MoneyCell value={e.da} /></td>
                      <td className="px-2.5 py-2 text-right"><MoneyCell value={e.cashJama} /></td>
                      <td className="px-2.5 py-2 text-right bg-slate-50/60">
                        <MoneyCell value={e.tripBalance} highlightSign />
                      </td>
                      <td className="px-2.5 py-2 text-slate-600">{e.remark || "—"}</td>
                      <td className="px-2.5 py-2 whitespace-nowrap text-slate-600">
                        <div>{e.createdBy.name}</div>
                        <div className="text-[10px] text-slate-400">
                          {new Date(e.createdAt).toLocaleDateString()}
                        </div>
                      </td>
                      <td className="px-2.5 py-2 whitespace-nowrap text-slate-600">
                        <div>{e.updatedBy.name}</div>
                        <div className="text-[10px] text-slate-400">
                          {new Date(e.updatedAt).toLocaleDateString()}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              <tfoot className="bg-[#D8E2F8] font-bold text-slate-900 border-t-2 border-slate-300">
                <tr>
                  <td colSpan={5} className="px-2.5 py-2.5">FILTERED TOTALS</td>
                  <td className="px-2.5 py-2.5 text-right"><MoneyCell value={totals.offAdv} /></td>
                  <td className="px-2.5 py-2.5 text-right"><MoneyCell value={totals.custAdv} /></td>
                  <td className="px-2.5 py-2.5 text-right">—</td>
                  <td className="px-2.5 py-2.5 text-right"><MoneyCell value={totals.fuel} /></td>
                  <td className="px-2.5 py-2.5 text-right"><MoneyCell value={totals.tollParking} /></td>
                  <td className="px-2.5 py-2.5 text-right"><MoneyCell value={totals.other} /></td>
                  <td className="px-2.5 py-2.5 text-right"><MoneyCell value={totals.da} /></td>
                  <td className="px-2.5 py-2.5 text-right"><MoneyCell value={totals.cashJama} /></td>
                  <td className="px-2.5 py-2.5 text-right">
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
