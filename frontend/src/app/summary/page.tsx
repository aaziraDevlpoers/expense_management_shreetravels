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
        <div className="panel-card p-3.5 flex flex-wrap items-center gap-3 text-xs">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-[var(--color-text-muted)] absolute left-2.5 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter by driver name or ID..."
              className="input-control w-full pl-8 pr-3 py-1.5"
            />
          </div>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="input-control px-2.5 py-1.5"
          />
          <span className="text-[var(--color-text-muted)]">to</span>
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="input-control px-2.5 py-1.5"
          />
        </div>

        <div className="panel-card overflow-clip">
          <div>
            <table className="w-full text-[11px] border-collapse table-light sticky-page-table">
              <thead>
                <tr>
                  <th className="px-2 py-2.5 text-left">Driver name</th>
                  <th className="px-2 py-2.5 text-right">Opening bal</th>
                  <th className="px-2 py-2.5 text-right">Off adv</th>
                  <th className="px-2 py-2.5 text-right">Cust adv</th>
                  <th className="px-2 py-2.5 text-right">Fuel</th>
                  <th className="px-2 py-2.5 text-right">Toll/P</th>
                  <th className="px-2 py-2.5 text-right">Other</th>
                  <th className="px-2 py-2.5 text-right">DA</th>
                  <th className="px-2 py-2.5 text-right">Cash jama</th>
                  <th className="px-2 py-2.5 text-right">Net balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)]">
                {loading ? (
                  <tr>
                    <td colSpan={10} className="px-4 py-8 text-center text-[var(--color-text-muted)]">
                      Calculating driver summary...
                    </td>
                  </tr>
                ) : rows.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="px-4 py-8 text-center text-[var(--color-text-muted)]">
                      No drivers found.
                    </td>
                  </tr>
                ) : (
                  rows.map((r) => (
                    <tr key={r.driverId}>
                      <td className="px-2 py-2 font-semibold break-words">
                        <Link
                          href={`/drivers/${r.driverId}`}
                          className="text-[var(--color-primary)] hover:underline"
                        >
                          {r.driverName}
                        </Link>
                      </td>
                      <td className="px-2 py-2 text-right"><MoneyCell value={r.openingBal} showCurrency /></td>
                      <td className="px-2 py-2 text-right"><MoneyCell value={r.offAdv} showCurrency /></td>
                      <td className="px-2 py-2 text-right"><MoneyCell value={r.custAdv} showCurrency /></td>
                      <td className="px-2 py-2 text-right"><MoneyCell value={r.fuel} showCurrency /></td>
                      <td className="px-2 py-2 text-right"><MoneyCell value={r.tollParking} showCurrency /></td>
                      <td className="px-2 py-2 text-right"><MoneyCell value={r.other} showCurrency /></td>
                      <td className="px-2 py-2 text-right"><MoneyCell value={r.da} showCurrency /></td>
                      <td className="px-2 py-2 text-right"><MoneyCell value={r.cashJama} showCurrency /></td>
                      <td className="px-2 py-2 text-right bg-[var(--color-page)]">
                        <MoneyCell value={r.netBalance} highlightSign showLabel showCurrency />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              <tfoot className="bg-[var(--color-page)] font-bold text-[var(--color-text)] border-t-2 border-[var(--color-border)]">
                <tr>
                  <td className="px-2 py-2.5">Total ({rows.length} drivers)</td>
                  <td className="px-2 py-2.5 text-right"><MoneyCell value={totals.openingBal} showCurrency /></td>
                  <td className="px-2 py-2.5 text-right"><MoneyCell value={totals.offAdv} showCurrency /></td>
                  <td className="px-2 py-2.5 text-right"><MoneyCell value={totals.custAdv} showCurrency /></td>
                  <td className="px-2 py-2.5 text-right"><MoneyCell value={totals.fuel} showCurrency /></td>
                  <td className="px-2 py-2.5 text-right"><MoneyCell value={totals.tollParking} showCurrency /></td>
                  <td className="px-2 py-2.5 text-right"><MoneyCell value={totals.other} showCurrency /></td>
                  <td className="px-2 py-2.5 text-right"><MoneyCell value={totals.da} showCurrency /></td>
                  <td className="px-2 py-2.5 text-right"><MoneyCell value={totals.cashJama} showCurrency /></td>
                  <td className="px-2 py-2.5 text-right">
                    <MoneyCell value={totals.netBalance} highlightSign showCurrency />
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
