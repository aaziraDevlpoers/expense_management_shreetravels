"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { formatMoney, MoneyCell } from "@/components/MoneyCell";
import { CopyEntryButton } from "@/components/CopyEntryButton";
import { QuickEntryForm } from "@/components/QuickEntryForm";
import {
  ArrowLeft,
  ArrowUpDown,
  Download,
  Edit2,
  FileText,
  History,
  Plus,
  RotateCcw,
  Search,
} from "lucide-react";

interface LedgerEntry {
  id: string;
  entryCode: string;
  date: string;
  driverId: string;
  vehicleId: string;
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
  isReversed: boolean;
  reversedEntryId: string | null;
  vehicle: { id: string; registrationNumber: string; vehicleType: string };
  createdBy: { name: string };
  updatedBy: { name: string };
}

interface DriverDetailResponse {
  driver: {
    id: string;
    driverCode: string;
    name: string;
    contactNumber: string;
    address: string | null;
    joiningDate: string;
    openingBalance: string;
    status: string;
    remarks: string | null;
    latestVehicle: { registrationNumber: string; vehicleType: string } | null;
  };
  summary: {
    openingBalance: string;
    totalOfficeAdvances: string;
    totalCustomerAdvances: string;
    totalAdvances: string;
    totalFuel: string;
    totalTollParking: string;
    totalOther: string;
    totalDa: string;
    totalCashJama: string;
    totalExpensesAndCash: string;
    netClosingBalance: string;
    totalTrips: number;
  };
  ledger: {
    entries: LedgerEntry[];
    pagination: { page: number; pageSize: number; total: number; totalPages: number };
  };
}

interface AuditItem {
  id: string;
  userName: string;
  userRole: string;
  action: string;
  reason: string | null;
  previousValues: Record<string, unknown> | null;
  updatedValues: Record<string, unknown> | null;
  createdAt: string;
}

export default function DriverLedgerPage() {
  const params = useParams<{ id: string }>();
  const driverId = params.id;

  const [data, setData] = useState<DriverDetailResponse | null>(null);
  const [vehicles, setVehicles] = useState<Array<{ id: string; registrationNumber: string }>>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [vehicleId, setVehicleId] = useState("");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [page, setPage] = useState(1);

  const [showAddForm, setShowAddForm] = useState(false);

  // Edit modal
  const [editingEntry, setEditingEntry] = useState<LedgerEntry | null>(null);
  const [editForm, setEditForm] = useState({
    date: "",
    vehicleId: "",
    tripDetails: "",
    offAdv: "0",
    custAdv: "0",
    startKm: "0",
    fuel: "0",
    tollParking: "0",
    other: "0",
    da: "0",
    cashJama: "0",
    remark: "",
    reason: "",
  });
  const [editError, setEditError] = useState<string | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  // Reverse modal
  const [reversingEntry, setReversingEntry] = useState<LedgerEntry | null>(null);
  const [reverseReason, setReverseReason] = useState("");
  const [reverseError, setReverseError] = useState<string | null>(null);

  // History modal
  const [historyEntryCode, setHistoryEntryCode] = useState<string | null>(null);
  const [historyLogs, setHistoryLogs] = useState<AuditItem[]>([]);

  const loadLedger = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        page: String(page),
        pageSize: "50",
        sortDir,
      });
      if (search) qs.set("search", search);
      if (fromDate) qs.set("fromDate", fromDate);
      if (toDate) qs.set("toDate", toDate);
      if (vehicleId) qs.set("vehicleId", vehicleId);

      const [res, vRes] = await Promise.all([
        fetch(`/api/drivers/${driverId}?${qs.toString()}`),
        fetch("/api/vehicles"),
      ]);
      if (res.ok) setData(await res.json());
      if (vRes.ok) setVehicles((await vRes.json()).vehicles || []);
    } finally {
      setLoading(false);
    }
  }, [driverId, page, sortDir, search, fromDate, toDate, vehicleId]);

  useEffect(() => {
    loadLedger();
  }, [loadLedger]);

  function openEditModal(e: LedgerEntry) {
    setEditingEntry(e);
    setEditForm({
      date: e.date,
      vehicleId: e.vehicleId,
      tripDetails: e.tripDetails,
      offAdv: e.offAdv,
      custAdv: e.custAdv,
      startKm: e.startKm,
      fuel: e.fuel,
      tollParking: e.tollParking,
      other: e.other,
      da: e.da,
      cashJama: e.cashJama,
      remark: e.remark || "",
      reason: "",
    });
    setEditError(null);
  }

  async function handleSaveEdit(ev: React.FormEvent) {
    ev.preventDefault();
    if (!editingEntry) return;
    setEditError(null);
    setSavingEdit(true);
    try {
      const res = await fetch(`/api/entries/${editingEntry.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editForm),
      });
      const resData = await res.json();
      if (!res.ok) {
        setEditError(resData.error || "Failed to update entry");
        return;
      }
      setEditingEntry(null);
      await loadLedger();
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleReverse(ev: React.FormEvent) {
    ev.preventDefault();
    if (!reversingEntry) return;
    setReverseError(null);
    const res = await fetch(`/api/entries/${reversingEntry.id}/reverse`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason: reverseReason }),
    });
    const resData = await res.json();
    if (!res.ok) {
      setReverseError(resData.error || "Failed to reverse entry");
      return;
    }
    setReversingEntry(null);
    setReverseReason("");
    await loadLedger();
  }

  async function openHistory(entry: LedgerEntry) {
    setHistoryEntryCode(entry.entryCode);
    const res = await fetch(`/api/entries/${entry.id}`);
    if (res.ok) {
      const json = await res.json();
      setHistoryLogs(json.entry?.auditLogs || []);
    }
  }

  const exportParams = new URLSearchParams({ type: "ledger", driverId });
  if (fromDate) exportParams.set("fromDate", fromDate);
  if (toDate) exportParams.set("toDate", toDate);

  const d = data?.driver;
  const s = data?.summary;
  const entries = data?.ledger.entries || [];
  const pagination = data?.ledger.pagination;

  return (
    <AppShell
      title={d ? `${d.name} — Driver Ledger` : "Driver Ledger"}
      subtitle={
        d
          ? `${d.driverCode} | Contact: ${d.contactNumber} | Status: ${d.status}`
          : "Loading driver profile..."
      }
      actions={
        <div className="flex items-center gap-2">
          <Link
            href="/drivers"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Drivers</span>
          </Link>
          <a
            href={`/api/export/excel?${exportParams.toString()}`}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-emerald-700 text-emerald-800 bg-emerald-50 hover:bg-emerald-100 text-xs font-medium"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Excel</span>
          </a>
          <a
            href={`/api/export/pdf?${exportParams.toString()}`}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-rose-700 text-rose-800 bg-rose-50 hover:bg-rose-100 text-xs font-medium"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>PDF</span>
          </a>
          <button
            onClick={() => setShowAddForm((v) => !v)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{showAddForm ? "Close Form" : "Add Entry"}</span>
          </button>
        </div>
      }
    >
      {loading && !data ? (
        <div className="bg-white p-8 rounded-lg border border-slate-200 text-center text-sm text-slate-500">
          Loading driver profile and ledger...
        </div>
      ) : !d || !s ? (
        <div className="bg-white p-8 rounded-lg border border-slate-200 text-center text-sm text-rose-600">
          Driver not found.
        </div>
      ) : (
        <div className="space-y-4">
          {/* Profile Summary Cards (matching Single_Driver_Ledger top strip) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
            <div className="p-3 rounded-lg bg-[#eef1fb] border border-[#cdd5f3]">
              <div className="text-[10px] font-bold uppercase text-slate-600">Opening Balance</div>
              <div className="text-base font-bold tabular-nums mt-0.5">
                ₹ {formatMoney(s.openingBalance)}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-white border border-slate-200">
              <div className="text-[10px] font-bold uppercase text-slate-500">Off Advances</div>
              <div className="text-base font-bold tabular-nums mt-0.5">
                ₹ {formatMoney(s.totalOfficeAdvances)}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-white border border-slate-200">
              <div className="text-[10px] font-bold uppercase text-slate-500">Cust Advances</div>
              <div className="text-base font-bold tabular-nums mt-0.5">
                ₹ {formatMoney(s.totalCustomerAdvances)}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-white border border-slate-200">
              <div className="text-[10px] font-bold uppercase text-slate-500">Total Expenses</div>
              <div className="text-base font-bold tabular-nums mt-0.5">
                ₹ {formatMoney(Number(s.totalExpensesAndCash) - Number(s.totalCashJama))}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-white border border-slate-200">
              <div className="text-[10px] font-bold uppercase text-slate-500">Total Cash Jama</div>
              <div className="text-base font-bold tabular-nums mt-0.5">
                ₹ {formatMoney(s.totalCashJama)}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-white border border-slate-200">
              <div className="text-[10px] font-bold uppercase text-slate-500">
                Trips / Latest Car
              </div>
              <div className="text-sm font-bold mt-0.5">
                {s.totalTrips} trips{" "}
                <span className="text-xs font-normal text-slate-500">
                  ({d.latestVehicle?.registrationNumber || "—"})
                </span>
              </div>
            </div>
            <div className="p-3 rounded-lg bg-[var(--color-sidebar)] text-white">
              <div className="text-[10px] font-bold uppercase text-slate-200">
                Net Closing Balance
              </div>
              <div className="text-base font-bold tabular-nums mt-0.5">
                ₹ {formatMoney(s.netClosingBalance)}
              </div>
            </div>
          </div>

          {showAddForm && (
            <QuickEntryForm
              fixedDriverId={driverId}
              showDriverPreview={false}
              onSuccess={() => {
                setShowAddForm(false);
                loadLedger();
              }}
            />
          )}

          {/* Ledger Filters */}
          <div className="bg-white p-3 rounded-lg border border-slate-200 flex flex-wrap items-center gap-2.5 text-xs">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search trip details, vehicle, remark..."
                className="w-full pl-8 pr-3 py-1.5 border border-slate-300 rounded text-xs"
              />
            </div>
            <select
              value={vehicleId}
              onChange={(e) => {
                setVehicleId(e.target.value);
                setPage(1);
              }}
              className="px-2.5 py-1.5 border border-slate-300 rounded bg-white text-xs"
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
              className="px-2.5 py-1.5 border border-slate-300 rounded text-xs"
            />
            <span className="text-slate-400">to</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                setPage(1);
              }}
              className="px-2.5 py-1.5 border border-slate-300 rounded text-xs"
            />
            <button
              onClick={() => setSortDir((d) => (d === "asc" ? "desc" : "asc"))}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-slate-300 rounded bg-slate-50 hover:bg-slate-100 font-medium"
            >
              <ArrowUpDown className="w-3.5 h-3.5" />
              <span>Date: {sortDir === "asc" ? "Oldest First" : "Newest First"}</span>
            </button>
          </div>

          {/* Spreadsheet Ledger Table */}
          <div className="bg-white rounded-lg border border-slate-300 shadow-sm overflow-clip">
            <div>
              <table className="w-full text-[11px] sticky-page-table border-collapse">
                <thead>
                  <tr className="bg-[var(--color-sidebar)] text-white leading-tight">
                    <th className="px-1.5 py-2 text-left border-r border-white/15 bg-[var(--color-sidebar)]">DATE</th>
                    <th className="px-1.5 py-2 text-left border-r border-white/15 bg-[var(--color-sidebar)]">CAR</th>
                    <th className="px-1.5 py-2 text-left border-r border-white/15 bg-[var(--color-sidebar)]">TRIP DETAILS</th>
                    <th className="px-1.5 py-2 text-right border-r border-white/15 bg-emerald-900">OFF ADV</th>
                    <th className="px-1.5 py-2 text-right border-r border-white/15 bg-emerald-900">CUST ADV</th>
                    <th className="px-1.5 py-2 text-right border-r border-white/15 bg-[var(--color-sidebar)]">START KM</th>
                    <th className="px-1.5 py-2 text-right border-r border-white/15 bg-rose-900">FUEL</th>
                    <th className="px-1.5 py-2 text-right border-r border-white/15 bg-rose-900">TOLL/P</th>
                    <th className="px-1.5 py-2 text-right border-r border-white/15 bg-rose-900">OTHER</th>
                    <th className="px-1.5 py-2 text-right border-r border-white/15 bg-rose-900">DA</th>
                    <th className="px-1.5 py-2 text-right border-r border-white/15 bg-sky-900">CASH JAMA</th>
                    <th className="px-1.5 py-2 text-right border-r border-white/15 bg-[var(--color-sidebar)]">TRIP BAL</th>
                    <th className="px-1.5 py-2 text-right border-r border-white/15 bg-[var(--color-sidebar)]">RUN BAL</th>
                    <th className="px-1.5 py-2 text-left border-r border-white/15 bg-[var(--color-sidebar)]">REMARK</th>
                    <th className="px-1.5 py-2 text-center bg-[var(--color-sidebar)]">ACTIONS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {/* Opening Balance Row */}
                  <tr className="bg-[var(--color-page)] font-semibold">
                    <td className="px-1.5 py-1.5 border-r border-slate-200">—</td>
                    <td className="px-1.5 py-1.5 border-r border-slate-200">—</td>
                    <td className="px-1.5 py-1.5 border-r border-slate-200">OPENING BALANCE</td>
                    <td colSpan={9} className="px-1.5 py-1.5 border-r border-slate-200"></td>
                    <td className="px-1.5 py-1.5 text-right border-r border-slate-200">
                      <MoneyCell value={s.openingBalance} highlightSign />
                    </td>
                    <td colSpan={2} className="px-1.5 py-1.5"></td>
                  </tr>

                  {entries.length === 0 ? (
                    <tr>
                      <td colSpan={15} className="px-4 py-8 text-center text-slate-500">
                        No trip entries match the current filters.
                      </td>
                    </tr>
                  ) : (
                    entries.map((e) => (
                      <tr
                        key={e.id}
                        className={`hover:bg-slate-50 ${
                          e.isReversed ? "bg-rose-50/40 text-slate-500" : ""
                        }`}
                      >
                        <td className="px-1.5 py-1.5 whitespace-nowrap border-r border-slate-100">
                          {e.date}
                        </td>
                        <td className="px-1.5 py-1.5 font-medium border-r border-slate-100">
                          {e.vehicle.registrationNumber}
                        </td>
                        <td className="px-1.5 py-1.5 border-r border-slate-100 break-words">
                          <div className="font-medium text-slate-800">{e.tripDetails}</div>
                          <div className="text-[10px] text-slate-400">
                            {e.entryCode} • By {e.createdBy.name}
                            {e.isReversed && " • REVERSED"}
                          </div>
                        </td>
                        <td className="px-1.5 py-1.5 text-right border-r border-slate-100"><MoneyCell value={e.offAdv} /></td>
                        <td className="px-1.5 py-1.5 text-right border-r border-slate-100"><MoneyCell value={e.custAdv} /></td>
                        <td className="px-1.5 py-1.5 text-right border-r border-slate-100 tabular-nums text-slate-600">{formatMoney(e.startKm)}</td>
                        <td className="px-1.5 py-1.5 text-right border-r border-slate-100"><MoneyCell value={e.fuel} /></td>
                        <td className="px-1.5 py-1.5 text-right border-r border-slate-100"><MoneyCell value={e.tollParking} /></td>
                        <td className="px-1.5 py-1.5 text-right border-r border-slate-100"><MoneyCell value={e.other} /></td>
                        <td className="px-1.5 py-1.5 text-right border-r border-slate-100"><MoneyCell value={e.da} /></td>
                        <td className="px-1.5 py-1.5 text-right border-r border-slate-100"><MoneyCell value={e.cashJama} /></td>
                        <td className="px-1.5 py-1.5 text-right border-r border-slate-100 bg-slate-50/60">
                          <MoneyCell value={e.tripBalance} highlightSign />
                        </td>
                        <td className="px-1.5 py-1.5 text-right border-r border-slate-100 bg-[var(--color-page)]">
                          <MoneyCell value={e.runningBalance} highlightSign />
                        </td>
                        <td className="px-1.5 py-1.5 text-slate-600 border-r border-slate-100 break-words">
                          {e.remark || "—"}
                        </td>
                        <td className="px-1.5 py-1.5 whitespace-nowrap text-center space-x-0.5">
                          {!e.isReversed && (
                            <>
                              <button
                                onClick={() => openEditModal(e)}
                                title="Edit Entry"
                                className="p-1 rounded hover:bg-slate-200 text-slate-700"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => {
                                  setReversingEntry(e);
                                  setReverseReason("");
                                  setReverseError(null);
                                }}
                                title="Reverse Entry"
                                className="p-1 rounded hover:bg-rose-100 text-rose-700"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                          <button
                            onClick={() => openHistory(e)}
                            title="View Audit History"
                            className="p-1 rounded hover:bg-sky-100 text-[var(--color-primary)]"
                          >
                            <History className="w-3.5 h-3.5" />
                          </button>
                          <CopyEntryButton
                            entry={{
                              entryCode: e.entryCode,
                              date: e.date,
                              driverName: data.driver.name,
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
                <tfoot className="bg-[var(--color-page)] font-bold text-slate-900 border-t-2 border-slate-300">
                  <tr>
                    <td colSpan={3} className="px-1.5 py-2">ALL-TIME DRIVER TOTALS</td>
                    <td className="px-1.5 py-2 text-right"><MoneyCell value={s.totalOfficeAdvances} /></td>
                    <td className="px-1.5 py-2 text-right"><MoneyCell value={s.totalCustomerAdvances} /></td>
                    <td className="px-1.5 py-2 text-right">—</td>
                    <td className="px-1.5 py-2 text-right"><MoneyCell value={s.totalFuel} /></td>
                    <td className="px-1.5 py-2 text-right"><MoneyCell value={s.totalTollParking} /></td>
                    <td className="px-1.5 py-2 text-right"><MoneyCell value={s.totalOther} /></td>
                    <td className="px-1.5 py-2 text-right"><MoneyCell value={s.totalDa} /></td>
                    <td className="px-1.5 py-2 text-right"><MoneyCell value={s.totalCashJama} /></td>
                    <td className="px-1.5 py-2 text-right">—</td>
                    <td className="px-1.5 py-2 text-right">
                      <MoneyCell value={s.netClosingBalance} highlightSign />
                    </td>
                    <td colSpan={2}></td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {pagination && pagination.totalPages > 1 && (
              <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs">
                <span>
                  Page {pagination.page} of {pagination.totalPages} ({pagination.total} entries)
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
      )}

      {/* Edit Entry Modal */}
      {editingEntry && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full overflow-hidden">
            <div className="bg-[var(--color-sidebar)] text-white px-5 py-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold">
                Edit Historical Entry — {editingEntry.entryCode}
              </h3>
              <button onClick={() => setEditingEntry(null)} className="text-slate-200 hover:text-white">
                ✕
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="p-5 space-y-3 text-xs">
              {editError && (
                <div className="p-2.5 rounded bg-rose-50 border border-rose-200 text-rose-800">
                  {editError}
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Date</label>
                  <input
                    type="date"
                    value={editForm.date}
                    onChange={(e) => setEditForm({ ...editForm, date: e.target.value })}
                    required
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Vehicle</label>
                  <select
                    value={editForm.vehicleId}
                    onChange={(e) => setEditForm({ ...editForm, vehicleId: e.target.value })}
                    required
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                  >
                    {vehicles.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.registrationNumber}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1">Trip Details</label>
                <input
                  type="text"
                  value={editForm.tripDetails}
                  onChange={(e) => setEditForm({ ...editForm, tripDetails: e.target.value })}
                  required
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded"
                />
              </div>
              <div className="grid grid-cols-4 gap-2.5">
                {[
                  ["OFF ADV", "offAdv"],
                  ["CUST ADV", "custAdv"],
                  ["START KM", "startKm"],
                  ["FUEL", "fuel"],
                  ["TOLL/P", "tollParking"],
                  ["OTHER", "other"],
                  ["DA", "da"],
                  ["CASH JAMA", "cashJama"],
                ].map(([label, key]) => (
                  <div key={key}>
                    <label className="block font-semibold mb-1">{label}</label>
                    <input
                      type="number"
                      step="0.01"
                      value={editForm[key as keyof typeof editForm]}
                      onChange={(e) => setEditForm({ ...editForm, [key]: e.target.value })}
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded tabular-nums"
                    />
                  </div>
                ))}
              </div>
              <div>
                <label className="block font-semibold mb-1">Remark</label>
                <input
                  type="text"
                  value={editForm.remark}
                  onChange={(e) => setEditForm({ ...editForm, remark: e.target.value })}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded"
                />
              </div>
              <div>
                <label className="block font-semibold text-rose-700 mb-1">
                  Reason for Correction (Required for Audit Log) *
                </label>
                <input
                  type="text"
                  value={editForm.reason}
                  onChange={(e) => setEditForm({ ...editForm, reason: e.target.value })}
                  required
                  placeholder="Explain why this historical record is being corrected..."
                  className="w-full px-2.5 py-1.5 border border-rose-300 rounded"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingEntry(null)}
                  className="px-3 py-1.5 rounded bg-slate-100 text-slate-700 font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="px-4 py-1.5 rounded bg-[var(--color-sidebar)] text-white font-semibold disabled:opacity-50"
                >
                  {savingEdit ? "Recalculating..." : "Save & Recalculate Ledger"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reverse Entry Modal */}
      {reversingEntry && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full overflow-hidden">
            <div className="bg-rose-700 text-white px-5 py-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold">
                Reverse Entry — {reversingEntry.entryCode}
              </h3>
              <button onClick={() => setReversingEntry(null)}>✕</button>
            </div>
            <form onSubmit={handleReverse} className="p-5 space-y-3 text-xs">
              <p className="text-slate-600">
                Reversing creates an offsetting reversal entry so historical financial records
                remain intact for auditing.
              </p>
              {reverseError && (
                <div className="p-2 rounded bg-rose-50 text-rose-800 border border-rose-200">
                  {reverseError}
                </div>
              )}
              <div>
                <label className="block font-semibold mb-1">Reason for Reversal *</label>
                <input
                  type="text"
                  value={reverseReason}
                  onChange={(e) => setReverseReason(e.target.value)}
                  required
                  placeholder="e.g. Duplicate trip entry"
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setReversingEntry(null)}
                  className="px-3 py-1.5 rounded bg-slate-100 text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded bg-rose-700 text-white font-semibold"
                >
                  Confirm Reversal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Entry History Modal */}
      {historyEntryCode && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full overflow-hidden">
            <div className="bg-[var(--color-sidebar)] text-white px-5 py-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold">
                Audit History — {historyEntryCode}
              </h3>
              <button onClick={() => setHistoryEntryCode(null)}>✕</button>
            </div>
            <div className="p-5 max-h-[70vh] overflow-y-auto space-y-3 text-xs">
              {historyLogs.length === 0 ? (
                <div className="text-slate-500 text-center py-4">No audit logs found.</div>
              ) : (
                historyLogs.map((log) => (
                  <div key={log.id} className="p-3 rounded border border-slate-200 bg-slate-50 space-y-1">
                    <div className="flex items-center justify-between font-semibold">
                      <span className="text-[var(--color-primary)]">
                        {log.action} by {log.userName} ({log.userRole})
                      </span>
                      <span className="text-slate-500 font-normal">
                        {new Date(log.createdAt).toLocaleString()}
                      </span>
                    </div>
                    {log.reason && (
                      <div className="text-slate-700">
                        <span className="font-semibold">Reason:</span> {log.reason}
                      </div>
                    )}
                    {log.previousValues && (
                      <pre className="text-[10px] bg-white p-2 rounded border overflow-x-auto">
                        Previous: {JSON.stringify(log.previousValues, null, 2)}
                      </pre>
                    )}
                    {log.updatedValues && (
                      <pre className="text-[10px] bg-white p-2 rounded border overflow-x-auto">
                        Updated: {JSON.stringify(log.updatedValues, null, 2)}
                      </pre>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
