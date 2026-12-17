"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { MoneyCell } from "@/components/MoneyCell";
import { Download, FileText, Search } from "lucide-react";

interface SummaryRow {
  driverId: string;
  driverCode: string;
  driverName: string;
  status: string;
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
}

export default function DriverSummaryPage() {
  const [rows, setRows] = useState<SummaryRow[]>([]);
  const [totals, setTotals] = useState<Record<string, string | number>>({});
  const [search, setSearch] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [loading, setLoading] = useState(true);

  const loadSummary = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (search) qs.set("search", search);
      if (fromDate) qs.set("fromDate", fromDate);
      if (toDate) qs.set("toDate", toDate);
      const res = await fetch(`/api/summary?${qs.toString()}`);
      if (res.ok) {
        const json = await res.json();
        setRows(json.rows || []);
        setTotals(json.totals || {});
      }
    } finally {
      setLoading(false);
    }
  }, [search, fromDate, toDate]);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  const exportQs = new URLSearchParams({ type: "summary" });
  if (fromDate) exportQs.set("fromDate", fromDate);
  if (toDate) exportQs.set("toDate", toDate);

  return (
    <AppShell
      title="Driver Summary"
      subtitle="Consolidated driver-wise advances, expenses, cash jama, and net closing balances"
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
        <div className="bg-white p-3.5 rounded-lg border border-slate-200 flex flex-wrap items-center gap-3 text-xs">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter by driver name or ID..."
              className="w-full pl-8 pr-3 py-1.5 border border-slate-300 rounded"
            />
          </div>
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

        <div className="bg-white rounded-lg border border-slate-300 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-[#234675] text-white">
                  <th className="px-3 py-2.5 text-left">DRIVER NAME</th>
                  <th className="px-3 py-2.5 text-right">OPENING BAL</th>
                  <th className="px-3 py-2.5 text-right">OFF ADV</th>
                  <th className="px-3 py-2.5 text-right">CUST ADV</th>
                  <th className="px-3 py-2.5 text-right">DA PAY</th>
                  <th className="px-3 py-2.5 text-right">FUEL</th>
                  <th className="px-3 py-2.5 text-right">TOLL/P</th>
                  <th className="px-3 py-2.5 text-right">OTHER</th>
                  <th className="px-3 py-2.5 text-right">DA</th>
                  <th className="px-3 py-2.5 text-right">CASH JAMA</th>
                  <th className="px-3 py-2.5 text-right">NET BALANCE</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {loading ? (
                  <tr>
                    <td colSpan={11} className="px-4 py-8 text-center text-slate-500">
                      Calculating driver summary...
                    </td>
                  </tr>
                ) : rows.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="px-4 py-8 text-center text-slate-500">
                      No drivers found.
                    </td>
                  </tr>
                ) : (
                  rows.map((r) => (
                    <tr key={r.driverId} className="hover:bg-slate-50">
                      <td className="px-3 py-2.5 font-semibold whitespace-nowrap">
                        <Link
                          href={`/drivers/${r.driverId}`}
                          className="text-[#234675] hover:underline"
                        >
                          {r.driverName}
                        </Link>
                      </td>
                      <td className="px-3 py-2.5 text-right"><MoneyCell value={r.openingBal} /></td>
                      <td className="px-3 py-2.5 text-right"><MoneyCell value={r.offAdv} /></td>
                      <td className="px-3 py-2.5 text-right"><MoneyCell value={r.custAdv} /></td>
                      <td className="px-3 py-2.5 text-right"><MoneyCell value={r.daPay} /></td>
                      <td className="px-3 py-2.5 text-right"><MoneyCell value={r.fuel} /></td>
                      <td className="px-3 py-2.5 text-right"><MoneyCell value={r.tollParking} /></td>
                      <td className="px-3 py-2.5 text-right"><MoneyCell value={r.other} /></td>
                      <td className="px-3 py-2.5 text-right"><MoneyCell value={r.da} /></td>
                      <td className="px-3 py-2.5 text-right"><MoneyCell value={r.cashJama} /></td>
                      <td className="px-3 py-2.5 text-right bg-slate-50">
                        <MoneyCell value={r.netBalance} highlightSign showLabel />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              <tfoot className="bg-[#D8E2F8] font-bold text-slate-900 border-t-2 border-slate-300">
                <tr>
                  <td className="px-3 py-2.5">TOTAL ({rows.length} drivers)</td>
                  <td className="px-3 py-2.5 text-right"><MoneyCell value={totals.openingBal} /></td>
                  <td className="px-3 py-2.5 text-right"><MoneyCell value={totals.offAdv} /></td>
                  <td className="px-3 py-2.5 text-right"><MoneyCell value={totals.custAdv} /></td>
                  <td className="px-3 py-2.5 text-right"><MoneyCell value={totals.daPay} /></td>
                  <td className="px-3 py-2.5 text-right"><MoneyCell value={totals.fuel} /></td>
                  <td className="px-3 py-2.5 text-right"><MoneyCell value={totals.tollParking} /></td>
                  <td className="px-3 py-2.5 text-right"><MoneyCell value={totals.other} /></td>
                  <td className="px-3 py-2.5 text-right"><MoneyCell value={totals.da} /></td>
                  <td className="px-3 py-2.5 text-right"><MoneyCell value={totals.cashJama} /></td>
                  <td className="px-3 py-2.5 text-right">
                    <MoneyCell value={totals.netBalance} highlightSign />
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
