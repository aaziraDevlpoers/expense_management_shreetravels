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
          className="btn-outlined inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export Excel</span>
        </a>
      }
    >
      <div className="space-y-4">
        <div className="panel-card p-3.5 flex flex-wrap items-center gap-2.5 text-xs">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-[var(--color-text-muted)] absolute left-2.5 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search trip details, entry ID, driver, vehicle..."
              className="input-control w-full pl-8 pr-3 py-1.5"
            />
          </div>
          <select
            value={driverId}
            onChange={(e) => {
              setDriverId(e.target.value);
              setPage(1);
            }}
            className="input-control px-2.5 py-1.5"
          >
            <option value="">All drivers</option>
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
            className="input-control px-2.5 py-1.5"
          >
            <option value="">All vehicles</option>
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
            className="input-control px-2.5 py-1.5"
          />
          <input
            type="date"
            value={toDate}
            onChange={(e) => {
              setToDate(e.target.value);
              setPage(1);
            }}
            className="input-control px-2.5 py-1.5"
          />
          <button
            onClick={() => {
              setSortBy("date");
              setSortDir((d) => (d === "desc" ? "asc" : "desc"));
            }}
            className="btn-outlined inline-flex items-center gap-1 px-2.5 py-1.5"
          >
            <ArrowUpDown className="w-3.5 h-3.5" />
            <span>Date ({sortDir})</span>
          </button>
        </div>

        <div className="panel-card overflow-clip">
          <div>
            <table className="w-full text-[11px] table-light sticky-page-table border-collapse">
              <thead>
                <tr>
                  <th className="px-1.5 py-2.5 text-left">ID / date</th>
                  <th className="px-1.5 py-2.5 text-left">Driver</th>
                  <th className="px-1.5 py-2.5 text-left">Car</th>
                  <th className="px-1.5 py-2.5 text-left">Trip details</th>
                  <th className="px-1.5 py-2.5 text-right">Off adv</th>
                  <th className="px-1.5 py-2.5 text-right">Cust adv</th>
                  <th className="px-1.5 py-2.5 text-right">Start km</th>
                  <th className="px-1.5 py-2.5 text-right">Fuel</th>
                  <th className="px-1.5 py-2.5 text-right">Toll/P</th>
                  <th className="px-1.5 py-2.5 text-right">Other</th>
                  <th className="px-1.5 py-2.5 text-right">DA</th>
                  <th className="px-1.5 py-2.5 text-right">Cash jama</th>
                  <th className="px-1.5 py-2.5 text-right">Balance</th>
                  <th className="px-1.5 py-2.5 text-left">Remark</th>
                  <th className="px-1.5 py-2.5 text-left">By</th>
                  <th className="px-1.5 py-2.5 text-center">Act</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)]">
                {loading ? (
                  <tr>
                    <td colSpan={16} className="px-4 py-8 text-center text-[var(--color-text-muted)]">
                      Loading master entries...
                    </td>
                  </tr>
                ) : entries.length === 0 ? (
                  <tr>
                    <td colSpan={16} className="px-4 py-8 text-center text-[var(--color-text-muted)]">
                      No entries found.
                    </td>
                  </tr>
                ) : (
                  entries.map((e) => (
                    <tr key={e.id}>
                      <td className="px-1.5 py-1.5">
                        <div className="font-mono text-[10px] text-[var(--color-text-muted)]">{e.entryCode}</div>
                        <div className="whitespace-nowrap">{e.date}</div>
                      </td>
                      <td className="px-1.5 py-1.5 font-medium break-words">
                        <Link
                          href={`/drivers/${e.driver.id}`}
                          className="text-[var(--color-primary)] hover:underline"
                        >
                          {e.driver.name}
                        </Link>
                      </td>
                      <td className="px-1.5 py-1.5">{e.vehicle.registrationNumber}</td>
                      <td className="px-1.5 py-1.5 break-words">{e.tripDetails}</td>
                      <td className="px-1.5 py-1.5 text-right"><MoneyCell value={e.offAdv} showCurrency /></td>
                      <td className="px-1.5 py-1.5 text-right"><MoneyCell value={e.custAdv} showCurrency /></td>
                      <td className="px-1.5 py-1.5 text-right tabular-nums text-[var(--color-text-muted)]">{formatMoney(e.startKm)}</td>
                      <td className="px-1.5 py-1.5 text-right"><MoneyCell value={e.fuel} showCurrency /></td>
                      <td className="px-1.5 py-1.5 text-right"><MoneyCell value={e.tollParking} showCurrency /></td>
                      <td className="px-1.5 py-1.5 text-right"><MoneyCell value={e.other} showCurrency /></td>
                      <td className="px-1.5 py-1.5 text-right"><MoneyCell value={e.da} showCurrency /></td>
                      <td className="px-1.5 py-1.5 text-right"><MoneyCell value={e.cashJama} showCurrency /></td>
                      <td className="px-1.5 py-1.5 text-right bg-[var(--color-page)]">
                        <MoneyCell value={e.tripBalance} highlightSign showCurrency />
                      </td>
                      <td className="px-1.5 py-1.5 text-[var(--color-text-muted)] break-words">{e.remark || "—"}</td>
                      <td className="px-1.5 py-1.5 text-[var(--color-text-muted)]">
                        <div className="truncate max-w-[80px]" title={`Created: ${e.createdBy.name} | Updated: ${e.updatedBy.name}`}>
                          {e.createdBy.name}
                        </div>
                        <div className="text-[10px] opacity-75">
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
              <tfoot className="bg-[var(--color-page)] font-bold text-[var(--color-text)] border-t-2 border-[var(--color-border)]">
                <tr>
                  <td colSpan={4} className="px-1.5 py-2">Filtered totals</td>
                  <td className="px-1.5 py-2 text-right"><MoneyCell value={totals.offAdv} showCurrency /></td>
                  <td className="px-1.5 py-2 text-right"><MoneyCell value={totals.custAdv} showCurrency /></td>
                  <td className="px-1.5 py-2 text-right">—</td>
                  <td className="px-1.5 py-2 text-right"><MoneyCell value={totals.fuel} showCurrency /></td>
                  <td className="px-1.5 py-2 text-right"><MoneyCell value={totals.tollParking} showCurrency /></td>
                  <td className="px-1.5 py-2 text-right"><MoneyCell value={totals.other} showCurrency /></td>
                  <td className="px-1.5 py-2 text-right"><MoneyCell value={totals.da} showCurrency /></td>
                  <td className="px-1.5 py-2 text-right"><MoneyCell value={totals.cashJama} showCurrency /></td>
                  <td className="px-1.5 py-2 text-right">
                    <MoneyCell value={totals.tripBalance} highlightSign showCurrency />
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
