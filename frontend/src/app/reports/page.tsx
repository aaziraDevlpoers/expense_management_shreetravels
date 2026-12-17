"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { MoneyCell } from "@/components/MoneyCell";
import { Download, FileText } from "lucide-react";

interface ReportsResponse {
  driverWise: {
    rows: Array<{
      driverId: string;
      driverName: string;
      openingBal: string;
      offAdv: string;
      custAdv: string;
      daPay: string;
      fuel: string;
      tollParking: string;
      other: string;
      da: string;
      cashJama: string;
      netBalance: string;
      tripCount: number;
    }>;
    totals: Record<string, string | number>;
  };
  vehicleWise: Array<{
    vehicleId: string;
    registrationNumber: string;
    vehicleType: string;
    tripCount: number;
    fuel: string;
    tollParking: string;
    other: string;
    offAdv: string;
    custAdv: string;
    cashJama: string;
    tripBalance: string;
  }>;
  dateWise: Array<{
    date: string;
    tripCount: number;
    offAdv: string;
    custAdv: string;
    fuel: string;
    tollParking: string;
    other: string;
    da: string;
    cashJama: string;
    tripBalance: string;
  }>;
  bpoActivity: Array<{
    id: string;
    username: string;
    name: string;
    role: string;
    _count: { createdEntries: number; updatedEntries: number; auditLogs: number };
  }>;
}

export default function ReportsPage() {
  const [data, setData] = useState<ReportsResponse | null>(null);
  const [tab, setTab] = useState<"driver" | "vehicle" | "date" | "bpo">("driver");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [loading, setLoading] = useState(true);

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (fromDate) qs.set("fromDate", fromDate);
      if (toDate) qs.set("toDate", toDate);
      const res = await fetch(`/api/reports?${qs.toString()}`);
      if (res.ok) setData(await res.json());
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const exportQs = new URLSearchParams({ type: "summary" });
  if (fromDate) exportQs.set("fromDate", fromDate);
  if (toDate) exportQs.set("toDate", toDate);

  return (
    <AppShell
      title="Reports & Analytics"
      subtitle="Driver-wise, Vehicle-wise, Date-wise, Expense, Cash Jama, and BPO Activity reports"
      actions={
        <div className="flex items-center gap-2">
          <a
            href={`/api/export/excel?${exportQs.toString()}`}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-emerald-700 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-medium"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Excel</span>
          </a>
          <a
            href={`/api/export/pdf?${exportQs.toString()}`}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-rose-700 bg-rose-50 hover:bg-rose-100 text-rose-800 text-xs font-medium"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>PDF</span>
          </a>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="bg-white p-3.5 rounded-lg border border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap gap-1.5">
            {[
              ["driver", "Driver-wise & Closing Balances"],
              ["vehicle", "Vehicle-wise Expenses"],
              ["date", "Date-wise Trip Summary"],
              ["bpo", "BPO Employee Activity"],
            ].map(([key, label]) => (
              <button
                key={key}
                onClick={() => setTab(key as typeof tab)}
                className={`px-3 py-1.5 rounded font-medium ${
                  tab === key
                    ? "bg-[#234675] text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="px-2.5 py-1.5 border border-slate-300 rounded"
            />
            <span className="text-slate-400">to</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="px-2.5 py-1.5 border border-slate-300 rounded"
            />
          </div>
        </div>

        {loading || !data ? (
          <div className="bg-white p-8 rounded-lg border border-slate-200 text-center text-sm text-slate-500">
            Generating report...
          </div>
        ) : tab === "driver" ? (
          <div className="bg-white rounded-lg border border-slate-200 overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#234675] text-white">
                <tr>
                  <th className="px-3 py-2.5 text-left">Driver</th>
                  <th className="px-3 py-2.5 text-center">Trips</th>
                  <th className="px-3 py-2.5 text-right">Opening Bal</th>
                  <th className="px-3 py-2.5 text-right">Off Adv</th>
                  <th className="px-3 py-2.5 text-right">Cust Adv</th>
                  <th className="px-3 py-2.5 text-right">Fuel</th>
                  <th className="px-3 py-2.5 text-right">DA + DA Pay</th>
                  <th className="px-3 py-2.5 text-right">Cash Jama</th>
                  <th className="px-3 py-2.5 text-right">Closing Bal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.driverWise.rows.map((r) => (
                  <tr key={r.driverId} className="hover:bg-slate-50">
                    <td className="px-3 py-2 font-semibold">{r.driverName}</td>
                    <td className="px-3 py-2 text-center">{r.tripCount}</td>
                    <td className="px-3 py-2 text-right"><MoneyCell value={r.openingBal} /></td>
                    <td className="px-3 py-2 text-right"><MoneyCell value={r.offAdv} /></td>
                    <td className="px-3 py-2 text-right"><MoneyCell value={r.custAdv} /></td>
                    <td className="px-3 py-2 text-right"><MoneyCell value={r.fuel} /></td>
                    <td className="px-3 py-2 text-right">
                      <MoneyCell value={Number(r.da) + Number(r.daPay)} />
                    </td>
                    <td className="px-3 py-2 text-right"><MoneyCell value={r.cashJama} /></td>
                    <td className="px-3 py-2 text-right">
                      <MoneyCell value={r.netBalance} highlightSign />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : tab === "vehicle" ? (
          <div className="bg-white rounded-lg border border-slate-200 overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#234675] text-white">
                <tr>
                  <th className="px-3 py-2.5 text-left">Vehicle</th>
                  <th className="px-3 py-2.5 text-left">Type</th>
                  <th className="px-3 py-2.5 text-center">Trips</th>
                  <th className="px-3 py-2.5 text-right">Off Adv</th>
                  <th className="px-3 py-2.5 text-right">Cust Adv</th>
                  <th className="px-3 py-2.5 text-right">Fuel</th>
                  <th className="px-3 py-2.5 text-right">Toll/P</th>
                  <th className="px-3 py-2.5 text-right">Other</th>
                  <th className="px-3 py-2.5 text-right">Cash Jama</th>
                  <th className="px-3 py-2.5 text-right">Net Trip Bal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.vehicleWise.map((v) => (
                  <tr key={v.vehicleId} className="hover:bg-slate-50">
                    <td className="px-3 py-2 font-semibold">{v.registrationNumber}</td>
                    <td className="px-3 py-2">{v.vehicleType}</td>
                    <td className="px-3 py-2 text-center">{v.tripCount}</td>
                    <td className="px-3 py-2 text-right"><MoneyCell value={v.offAdv} /></td>
                    <td className="px-3 py-2 text-right"><MoneyCell value={v.custAdv} /></td>
                    <td className="px-3 py-2 text-right"><MoneyCell value={v.fuel} /></td>
                    <td className="px-3 py-2 text-right"><MoneyCell value={v.tollParking} /></td>
                    <td className="px-3 py-2 text-right"><MoneyCell value={v.other} /></td>
                    <td className="px-3 py-2 text-right"><MoneyCell value={v.cashJama} /></td>
                    <td className="px-3 py-2 text-right">
                      <MoneyCell value={v.tripBalance} highlightSign />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : tab === "date" ? (
          <div className="bg-white rounded-lg border border-slate-200 overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#234675] text-white">
                <tr>
                  <th className="px-3 py-2.5 text-left">Date</th>
                  <th className="px-3 py-2.5 text-center">Trips</th>
                  <th className="px-3 py-2.5 text-right">Off Adv</th>
                  <th className="px-3 py-2.5 text-right">Cust Adv</th>
                  <th className="px-3 py-2.5 text-right">Fuel</th>
                  <th className="px-3 py-2.5 text-right">Toll/P</th>
                  <th className="px-3 py-2.5 text-right">DA</th>
                  <th className="px-3 py-2.5 text-right">Cash Jama</th>
                  <th className="px-3 py-2.5 text-right">Net Trip Bal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.dateWise.map((d) => (
                  <tr key={d.date} className="hover:bg-slate-50">
                    <td className="px-3 py-2 font-semibold">{d.date}</td>
                    <td className="px-3 py-2 text-center">{d.tripCount}</td>
                    <td className="px-3 py-2 text-right"><MoneyCell value={d.offAdv} /></td>
                    <td className="px-3 py-2 text-right"><MoneyCell value={d.custAdv} /></td>
                    <td className="px-3 py-2 text-right"><MoneyCell value={d.fuel} /></td>
                    <td className="px-3 py-2 text-right"><MoneyCell value={d.tollParking} /></td>
                    <td className="px-3 py-2 text-right"><MoneyCell value={d.da} /></td>
                    <td className="px-3 py-2 text-right"><MoneyCell value={d.cashJama} /></td>
                    <td className="px-3 py-2 text-right">
                      <MoneyCell value={d.tripBalance} highlightSign />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="bg-white rounded-lg border border-slate-200 overflow-x-auto">
            {data.bpoActivity.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                BPO employee activity metrics are available to Admin accounts only.
              </div>
            ) : (
              <table className="w-full text-xs">
                <thead className="bg-[#234675] text-white">
                  <tr>
                    <th className="px-3 py-2.5 text-left">Employee Name</th>
                    <th className="px-3 py-2.5 text-left">Username</th>
                    <th className="px-3 py-2.5 text-left">Role</th>
                    <th className="px-3 py-2.5 text-center">Entries Created</th>
                    <th className="px-3 py-2.5 text-center">Entries Last Updated</th>
                    <th className="px-3 py-2.5 text-center">Total Audit Events</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.bpoActivity.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50">
                      <td className="px-3 py-2 font-semibold">{u.name}</td>
                      <td className="px-3 py-2">@{u.username}</td>
                      <td className="px-3 py-2">{u.role}</td>
                      <td className="px-3 py-2 text-center font-semibold">{u._count.createdEntries}</td>
                      <td className="px-3 py-2 text-center">{u._count.updatedEntries}</td>
                      <td className="px-3 py-2 text-center">{u._count.auditLogs}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
}
