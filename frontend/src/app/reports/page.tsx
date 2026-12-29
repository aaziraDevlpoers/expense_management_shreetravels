"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { formatCurrency, formatMoney, MoneyCell } from "@/components/MoneyCell";
import { Download, FileText, Printer } from "lucide-react";

interface ReportsResponse {
  driverWise: {
    rows: Array<{
      driverId: string;
      driverName: string;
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

interface CompanyReportResponse {
  month: string;
  fuelRate: string;
  monthlySale: {
    rows: Array<{ no: number; vehicleId: string; carName: string; number: string; cash: string; credit: string; total: string; isRecent?: boolean }>;
    outsideCarSales: Array<{ id: string; title: string; details: string; amount: number; isRecent?: boolean }>;
    totalCarSale: string;
    outsideSaleTotal: string;
    grandTotalSale: string;
  };
  fuelDetails: {
    rows: Array<{
      no: number;
      carName: string;
      number: string;
      rsPerLiter: string;
      cash: string;
      quantity: string;
      totalKm: string;
      avgPerLiter: string;
      rsPerKm: string;
      total: string;
      isRecent?: boolean;
    }>;
    totalFuel: string;
  };
  tollOther: {
    rows: Array<{ no: number; carName: string; number: string; tollParking: string; other: string; total: string; isRecent?: boolean }>;
    totalTollOther: string;
  };
  maintenance: { rows: Array<{ no: number; date: string; carName: string; number: string; title: string; details: string; amount: string; isRecent?: boolean }>; total: string };
  papers: { rows: Array<{ no: number; date: string; carName: string; number: string; title: string; details: string; paymentMode: string; amount: string; extraData: Record<string, unknown>; isRecent?: boolean }>; total: string };
  rentBills: { rows: Array<{ no: number; date: string; title: string; details: string; amount: string; isRecent?: boolean }>; total: string };
  operatingPay: { rows: Array<{ no: number; carName: string; number: string; details: string; amount: string; isRecent?: boolean }>; total: string };
  salaries: { rows: Array<{ no: number; title: string; amount: string; extraData: Record<string, unknown>; isRecent?: boolean }>; total: string };
  loans: { rows: Array<{ no: number; carName: string; title: string; amount: string; extraData: Record<string, unknown>; isRecent?: boolean }>; total: string };
  grandTotals: { allSale: string; allExpenses: string; netProfit: string };
  particularCarSheet: {
    vehicle: { id: string; registrationNumber: string; vehicleType: string } | null;
    trips: Array<{
      id: string;
      date: string;
      startKm: string;
      driverName: string;
      details: string;
      creditSale: string;
      cashSale: string;
      fuel: string;
      toll: string;
      other: string;
      da: string;
      tripBalance: string;
      isRecent?: boolean;
    }>;
    fixedExpenses: Array<{ label: string; date: string; amount: string; isRecent?: boolean }>;
    totals: {
      creditSale: string;
      cashSale: string;
      totalSale: string;
      fuel: string;
      toll: string;
      other: string;
      da: string;
      tripProfit: string;
      fixedTotal: string;
      netProfit: string;
    };
  } | null;
}

export default function ReportsPage() {
  const [data, setData] = useState<ReportsResponse | null>(null);
  const [companyData, setCompanyData] = useState<CompanyReportResponse | null>(null);
  const [vehicles, setVehicles] = useState<Array<{ id: string; registrationNumber: string; vehicleType: string }>>([]);
  const [tab, setTab] = useState<"company" | "car_sheet" | "driver" | "vehicle" | "date" | "bpo">("company");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [month, setMonth] = useState("");
  const [fuelRate, setFuelRate] = useState("93");
  const [selectedVehicleId, setSelectedVehicleId] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/vehicles?status=ACTIVE")
      .then((r) => r.json())
      .then((d) => {
        const list = d.vehicles || [];
        setVehicles(list);
        if (list.length > 0) setSelectedVehicleId((prev) => prev || list[0].id);
      })
      .catch(() => {});
  }, []);

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      if (tab === "company" || tab === "car_sheet") {
        const cqs = new URLSearchParams();
        if (month) cqs.set("month", month);
        if (fuelRate) cqs.set("fuelRate", fuelRate);
        if (selectedVehicleId) cqs.set("vehicleId", selectedVehicleId);
        const cRes = await fetch(`/api/reports/company-sheet?${cqs.toString()}`);
        if (cRes.ok) setCompanyData(await cRes.json());
      } else {
        const qs = new URLSearchParams();
        if (fromDate) qs.set("fromDate", fromDate);
        if (toDate) qs.set("toDate", toDate);
        const rRes = await fetch(`/api/reports?${qs.toString()}`);
        if (rRes.ok) setData(await rRes.json());
      }
    } finally {
      setLoading(false);
    }
  }, [tab, fromDate, toDate, month, fuelRate, selectedVehicleId]);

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
          <button
            type="button"
            onClick={() => window.print()}
            className="btn-outlined inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print / PDF</span>
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="no-print panel-card p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap gap-1.5">
            {[
              ["company", "Company monthly sheet (9 sections)"],
              ["car_sheet", "Particular car sheet"],
              ["driver", "Driver-wise & closing balances"],
              ["vehicle", "Vehicle-wise expenses"],
              ["date", "Date-wise trip summary"],
              ["bpo", "BPO employee activity"],
            ].map(([key, label]) => (
              <button
                key={key}
                onClick={() => setTab(key as typeof tab)}
                className={`px-3 py-1.5 rounded-[var(--radius-control)] font-medium transition-colors ${
                  tab === key
                    ? "bg-[var(--color-primary)] text-white"
                    : "bg-[var(--color-page)] text-[var(--color-text)] hover:bg-[var(--color-border)]/50"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {tab === "company" || tab === "car_sheet" ? (
            <div className="flex flex-wrap items-center gap-2">
              {tab === "car_sheet" && (
                <select
                  value={selectedVehicleId}
                  onChange={(e) => setSelectedVehicleId(e.target.value)}
                  className="input-control px-2.5 py-1.5 font-semibold"
                >
                  {vehicles.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.vehicleType} — {v.registrationNumber}
                    </option>
                  ))}
                </select>
              )}
              <input
                type="month"
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                className="input-control px-2.5 py-1.5"
              />
              {tab === "company" && (
                <label className="inline-flex items-center gap-1 text-[var(--color-text-muted)]">
                  <span>Fuel ₹/L:</span>
                  <input
                    type="number"
                    value={fuelRate}
                    onChange={(e) => setFuelRate(e.target.value)}
                    className="input-control w-16 px-2 py-1.5"
                  />
                </label>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2">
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
          )}
        </div>

        {loading ? (
          <div className="panel-card p-8 text-center text-sm text-[var(--color-text-muted)]">
            Generating report...
          </div>
        ) : tab === "company" && companyData ? (
          <div className="space-y-5">
            {/* Grand Summary Banner */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="panel-card p-3.5">
                <div className="text-xs font-medium text-[var(--color-text-muted)]">All sale</div>
                <div className="text-lg font-bold tabular-nums text-[var(--color-money-positive)]">
                  {formatCurrency(companyData.grandTotals.allSale)}
                </div>
              </div>
              <div className="panel-card p-3.5">
                <div className="text-xs font-medium text-[var(--color-text-muted)]">All expenses</div>
                <div className="text-lg font-bold tabular-nums text-[var(--color-money-negative)]">
                  {formatCurrency(companyData.grandTotals.allExpenses)}
                </div>
              </div>
              <div className="rounded-[var(--radius-panel)] bg-[var(--color-sidebar)] border border-[var(--color-sidebar)] border-t-4 border-t-[var(--color-accent)] p-3.5 text-white">
                <div className="text-xs font-medium text-[var(--color-sidebar-text)]">Total (net profit / loss)</div>
                <div className="text-lg font-bold tabular-nums text-white">
                  {formatCurrency(companyData.grandTotals.netProfit)}
                </div>
              </div>
            </div>

            {/* 1. MONTHLY SALE */}
            <div className="bg-white rounded-lg border border-slate-200 overflow-hidden shadow-sm">
              <div className="bg-[var(--color-sidebar)] text-white px-3 py-2 text-xs font-semibold flex justify-between">
                <span>1. MONTHLY SALE</span>
                <span>Total: ₹ {formatMoney(companyData.monthlySale.grandTotalSale)}</span>
              </div>
              <table className="w-full text-[11px] zebra-rows">
                <thead className="bg-slate-100 border-b border-slate-200">
                  <tr>
                    <th className="px-2 py-1.5 text-left">NO</th>
                    <th className="px-2 py-1.5 text-left">CAR NAME</th>
                    <th className="px-2 py-1.5 text-left">NUMBER</th>
                    <th className="px-2 py-1.5 text-right bg-emerald-50 text-emerald-800">CASH</th>
                    <th className="px-2 py-1.5 text-right bg-emerald-50 text-emerald-800">CREDIT</th>
                    <th className="px-2 py-1.5 text-right bg-emerald-100/70 text-emerald-900">TOTAL</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {companyData.monthlySale.rows.map((r) => (
                    <tr key={r.vehicleId}>
                      <td className="px-2 py-1.5">{r.no}</td>
                      <td className="px-2 py-1.5 font-medium">{r.carName}</td>
                      <td className="px-2 py-1.5">{r.number}</td>
                      <td className="px-2 py-1.5 text-right"><MoneyCell value={r.cash} /></td>
                      <td className="px-2 py-1.5 text-right"><MoneyCell value={r.credit} /></td>
                      <td className="px-2 py-1.5 text-right font-semibold"><MoneyCell value={r.total} /></td>
                    </tr>
                  ))}
                  {companyData.monthlySale.outsideCarSales.map((o) => (
                    <tr key={o.id} className="bg-slate-50">
                      <td className="px-2 py-1.5">—</td>
                      <td className="px-2 py-1.5 font-medium">{o.title}</td>
                      <td className="px-2 py-1.5 text-slate-500">{o.details}</td>
                      <td className="px-2 py-1.5 text-right">—</td>
                      <td className="px-2 py-1.5 text-right">—</td>
                      <td className="px-2 py-1.5 text-right font-semibold"><MoneyCell value={o.amount} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* 2. ALL FUEL DETAILS */}
            <div className="bg-white rounded-lg border border-slate-200 overflow-hidden shadow-sm">
              <div className="bg-[var(--color-sidebar)] text-white px-3 py-2 text-xs font-semibold flex justify-between">
                <span>2. ALL FUEL DETAILS</span>
                <span>Total: ₹ {formatMoney(companyData.fuelDetails.totalFuel)}</span>
              </div>
              <table className="w-full text-[11px] zebra-rows">
                <thead className="bg-slate-100 border-b border-slate-200">
                  <tr>
                    <th className="px-2 py-1.5 text-left">NO</th>
                    <th className="px-2 py-1.5 text-left">CAR NAME</th>
                    <th className="px-2 py-1.5 text-right">RS/L</th>
                    <th className="px-2 py-1.5 text-right bg-rose-50 text-rose-800">FUEL AMT</th>
                    <th className="px-2 py-1.5 text-right">QUANTITY (L)</th>
                    <th className="px-2 py-1.5 text-right">TOTAL KM</th>
                    <th className="px-2 py-1.5 text-right">AVG KM/L</th>
                    <th className="px-2 py-1.5 text-right">RS/KM</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {companyData.fuelDetails.rows.map((r) => (
                    <tr key={r.no}>
                      <td className="px-2 py-1.5">{r.no}</td>
                      <td className="px-2 py-1.5 font-medium">{r.carName}</td>
                      <td className="px-2 py-1.5 text-right">{r.rsPerLiter}</td>
                      <td className="px-2 py-1.5 text-right"><MoneyCell value={r.cash} /></td>
                      <td className="px-2 py-1.5 text-right tabular-nums">{r.quantity}</td>
                      <td className="px-2 py-1.5 text-right tabular-nums">{r.totalKm}</td>
                      <td className="px-2 py-1.5 text-right tabular-nums">{r.avgPerLiter}</td>
                      <td className="px-2 py-1.5 text-right tabular-nums">{r.rsPerKm}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* 3. ALL TOLL PARKING & OTHER */}
            <div className="bg-white rounded-lg border border-slate-200 overflow-hidden shadow-sm">
              <div className="bg-[var(--color-sidebar)] text-white px-3 py-2 text-xs font-semibold flex justify-between">
                <span>3. ALL TOLL PARKING &amp; OTHER</span>
                <span>Total: ₹ {formatMoney(companyData.tollOther.totalTollOther)}</span>
              </div>
              <table className="w-full text-[11px] zebra-rows">
                <thead className="bg-slate-100 border-b border-slate-200">
                  <tr>
                    <th className="px-2 py-1.5 text-left">NO</th>
                    <th className="px-2 py-1.5 text-left">CAR NAME</th>
                    <th className="px-2 py-1.5 text-right bg-rose-50 text-rose-800">TOLL &amp; PARKING</th>
                    <th className="px-2 py-1.5 text-right bg-rose-50 text-rose-800">OTHER</th>
                    <th className="px-2 py-1.5 text-right bg-rose-100/70 text-rose-900">TOTAL</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {companyData.tollOther.rows.map((r) => (
                    <tr key={r.no}>
                      <td className="px-2 py-1.5">{r.no}</td>
                      <td className="px-2 py-1.5 font-medium">{r.carName}</td>
                      <td className="px-2 py-1.5 text-right"><MoneyCell value={r.tollParking} /></td>
                      <td className="px-2 py-1.5 text-right"><MoneyCell value={r.other} /></td>
                      <td className="px-2 py-1.5 text-right font-semibold"><MoneyCell value={r.total} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* 4-9 Office Expense Sections */}
            {[
              { title: "4. ALL CARS MAINTENANCE", rows: companyData.maintenance.rows, total: companyData.maintenance.total },
              { title: "5. ALL CARS PAPERS", rows: companyData.papers.rows, total: companyData.papers.total },
              { title: "6. RENT & BILLS", rows: companyData.rentBills.rows, total: companyData.rentBills.total },
              { title: "7. MONTHLY TOTAL OPERATING PAY", rows: companyData.operatingPay.rows, total: companyData.operatingPay.total },
              { title: "8. ALL EMPLOYEE SALARY", rows: companyData.salaries.rows, total: companyData.salaries.total },
              { title: "9. ALL LOAN / EMI", rows: companyData.loans.rows, total: companyData.loans.total },
            ].map((sec) => (
              <div key={sec.title} className="bg-white rounded-lg border border-slate-200 overflow-hidden shadow-sm">
                <div className="bg-[var(--color-sidebar)] text-white px-3 py-2 text-xs font-semibold flex justify-between">
                  <span>{sec.title}</span>
                  <span>Total: ₹ {formatMoney(sec.total)}</span>
                </div>
                <table className="w-full text-[11px]">
                  <thead className="bg-slate-100 border-b border-slate-200">
                    <tr>
                      <th className="px-2 py-1.5 text-left">NO</th>
                      <th className="px-2 py-1.5 text-left">TITLE / CAR</th>
                      <th className="px-2 py-1.5 text-left">DETAILS</th>
                      <th className="px-2 py-1.5 text-right">TOTAL (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {sec.rows.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-3 py-3 text-center text-slate-400">
                          No entries recorded in Office Expenses for this section.
                        </td>
                      </tr>
                    ) : (
                      sec.rows.map((r: { no: number; title?: string; carName?: string; details?: string; amount: string }) => (
                        <tr key={r.no}>
                          <td className="px-2 py-1.5">{r.no}</td>
                          <td className="px-2 py-1.5 font-medium">{r.carName || r.title}</td>
                          <td className="px-2 py-1.5 text-slate-600">{r.details || r.title || "—"}</td>
                          <td className="px-2 py-1.5 text-right font-semibold">
                            <MoneyCell value={r.amount} />
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            ))}
          </div>
        ) : tab === "car_sheet" && companyData?.particularCarSheet ? (
          <div className="space-y-4">
            <div className="bg-[var(--color-sidebar)] text-white px-4 py-2.5 rounded-[var(--radius-panel)] flex items-center justify-between text-xs font-semibold">
              <span>
                {companyData.particularCarSheet.vehicle
                  ? `${companyData.particularCarSheet.vehicle.vehicleType} — ${companyData.particularCarSheet.vehicle.registrationNumber}`
                  : "Particular Car Sheet"}
              </span>
              <span>
                Net Profit: ₹ {formatMoney(companyData.particularCarSheet.totals.netProfit)}
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-9 bg-white rounded-lg border border-slate-200 overflow-hidden shadow-sm">
                <table className="w-full text-[11px] table-light sticky-page-table">
                  <thead>
                    <tr>
                      <th className="px-1.5 py-2 text-left">Date</th>
                      <th className="px-1.5 py-2 text-left">Start km</th>
                      <th className="px-1.5 py-2 text-left">Driver</th>
                      <th className="px-1.5 py-2 text-left">Travels details</th>
                      <th className="px-1.5 py-2 text-right">Credit</th>
                      <th className="px-1.5 py-2 text-right">Cash</th>
                      <th className="px-1.5 py-2 text-right">Fuel</th>
                      <th className="px-1.5 py-2 text-right">Toll/P</th>
                      <th className="px-1.5 py-2 text-right">Other</th>
                      <th className="px-1.5 py-2 text-right">DA</th>
                      <th className="px-1.5 py-2 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {companyData.particularCarSheet.trips.length === 0 ? (
                      <tr>
                        <td colSpan={11} className="px-4 py-6 text-center text-slate-500">
                          No trips recorded for this car in the selected period.
                        </td>
                      </tr>
                    ) : (
                      companyData.particularCarSheet.trips.map((t) => (
                        <tr key={t.id}>
                          <td className="px-1.5 py-1.5 whitespace-nowrap">{t.date}</td>
                          <td className="px-1.5 py-1.5 tabular-nums">{t.startKm}</td>
                          <td className="px-1.5 py-1.5 font-medium">{t.driverName}</td>
                          <td className="px-1.5 py-1.5 break-words">{t.details}</td>
                          <td className="px-1.5 py-1.5 text-right"><MoneyCell value={t.creditSale} /></td>
                          <td className="px-1.5 py-1.5 text-right"><MoneyCell value={t.cashSale} /></td>
                          <td className="px-1.5 py-1.5 text-right"><MoneyCell value={t.fuel} /></td>
                          <td className="px-1.5 py-1.5 text-right"><MoneyCell value={t.toll} /></td>
                          <td className="px-1.5 py-1.5 text-right"><MoneyCell value={t.other} /></td>
                          <td className="px-1.5 py-1.5 text-right"><MoneyCell value={t.da} /></td>
                          <td className="px-1.5 py-1.5 text-right font-semibold">
                            <MoneyCell value={t.tripBalance} highlightSign />
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                  <tfoot className="bg-slate-100 font-bold border-t border-slate-300">
                    <tr>
                      <td colSpan={4} className="px-1.5 py-2">
                        TOTAL SALE: ₹{formatMoney(companyData.particularCarSheet.totals.totalSale)}
                      </td>
                      <td className="px-1.5 py-2 text-right">
                        <MoneyCell value={companyData.particularCarSheet.totals.creditSale} />
                      </td>
                      <td className="px-1.5 py-2 text-right">
                        <MoneyCell value={companyData.particularCarSheet.totals.cashSale} />
                      </td>
                      <td className="px-1.5 py-2 text-right">
                        <MoneyCell value={companyData.particularCarSheet.totals.fuel} />
                      </td>
                      <td className="px-1.5 py-2 text-right">
                        <MoneyCell value={companyData.particularCarSheet.totals.toll} />
                      </td>
                      <td className="px-1.5 py-2 text-right">
                        <MoneyCell value={companyData.particularCarSheet.totals.other} />
                      </td>
                      <td className="px-1.5 py-2 text-right">
                        <MoneyCell value={companyData.particularCarSheet.totals.da} />
                      </td>
                      <td className="px-1.5 py-2 text-right">
                        <MoneyCell value={companyData.particularCarSheet.totals.tripProfit} highlightSign />
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              <div className="lg:col-span-3 bg-white rounded-lg border border-slate-200 overflow-hidden h-fit shadow-sm">
                <div className="bg-[var(--color-sidebar)] text-white px-3 py-2 text-[11px] font-semibold">
                  Fixed / other details
                </div>
                <div className="divide-y divide-slate-100 text-[11px]">
                  {companyData.particularCarSheet.fixedExpenses.length === 0 ? (
                    <div className="p-4 text-center text-slate-400">No fixed expenses</div>
                  ) : (
                    companyData.particularCarSheet.fixedExpenses.map((f, idx) => (
                      <div key={idx} className="px-3 py-2 flex justify-between gap-2 text-slate-700">
                        <span className="break-words">{f.label}</span>
                        <span className="font-semibold tabular-nums whitespace-nowrap">
                          ₹{formatMoney(f.amount)}
                        </span>
                      </div>
                    ))
                  )}
                </div>
                <div className="bg-[var(--color-page)] px-3 py-2 border-t border-[var(--color-border)] flex justify-between text-xs font-bold text-[var(--color-text)]">
                  <span>Fixed total</span>
                  <span className="tabular-nums">{formatCurrency(companyData.particularCarSheet.totals.fixedTotal)}</span>
                </div>
              </div>
            </div>
          </div>
        ) : tab === "driver" && data ? (
          <div className="panel-card overflow-clip">
            <table className="w-full text-xs table-light sticky-page-table">
              <thead>
                <tr>
                  <th className="px-3 py-2.5 text-left">Driver</th>
                  <th className="px-3 py-2.5 text-center">Trips</th>
                  <th className="px-3 py-2.5 text-right">Opening bal</th>
                  <th className="px-3 py-2.5 text-right">Off adv</th>
                  <th className="px-3 py-2.5 text-right">Cust adv</th>
                  <th className="px-3 py-2.5 text-right">Fuel</th>
                  <th className="px-3 py-2.5 text-right">DA</th>
                  <th className="px-3 py-2.5 text-right">Cash jama</th>
                  <th className="px-3 py-2.5 text-right">Closing bal</th>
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
                      <MoneyCell value={r.da} />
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
        ) : tab === "vehicle" && data ? (
          <div className="panel-card overflow-clip">
            <table className="w-full text-xs table-light sticky-page-table">
              <thead>
                <tr>
                  <th className="px-3 py-2.5 text-left">Vehicle</th>
                  <th className="px-3 py-2.5 text-left">Type</th>
                  <th className="px-3 py-2.5 text-center">Trips</th>
                  <th className="px-3 py-2.5 text-right">Off adv</th>
                  <th className="px-3 py-2.5 text-right">Cust adv</th>
                  <th className="px-3 py-2.5 text-right">Fuel</th>
                  <th className="px-3 py-2.5 text-right">Toll/P</th>
                  <th className="px-3 py-2.5 text-right">Other</th>
                  <th className="px-3 py-2.5 text-right">Cash jama</th>
                  <th className="px-3 py-2.5 text-right">Net trip bal</th>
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
        ) : tab === "date" && data ? (
          <div className="panel-card overflow-clip">
            <table className="w-full text-xs table-light sticky-page-table">
              <thead>
                <tr>
                  <th className="px-3 py-2.5 text-left">Date</th>
                  <th className="px-3 py-2.5 text-center">Trips</th>
                  <th className="px-3 py-2.5 text-right">Off adv</th>
                  <th className="px-3 py-2.5 text-right">Cust adv</th>
                  <th className="px-3 py-2.5 text-right">Fuel</th>
                  <th className="px-3 py-2.5 text-right">Toll/P</th>
                  <th className="px-3 py-2.5 text-right">DA</th>
                  <th className="px-3 py-2.5 text-right">Cash jama</th>
                  <th className="px-3 py-2.5 text-right">Net trip bal</th>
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
        ) : data ? (
          <div className="panel-card overflow-clip">
            {data.bpoActivity.length === 0 ? (
              <div className="p-8 text-center text-xs text-[var(--color-text-muted)]">
                BPO employee activity metrics are available to Admin accounts only.
              </div>
            ) : (
              <table className="w-full text-xs table-light sticky-page-table">
                <thead>
                  <tr>
                    <th className="px-3 py-2.5 text-left">Employee name</th>
                    <th className="px-3 py-2.5 text-left">Username</th>
                    <th className="px-3 py-2.5 text-left">Role</th>
                    <th className="px-3 py-2.5 text-center">Entries created</th>
                    <th className="px-3 py-2.5 text-center">Entries last updated</th>
                    <th className="px-3 py-2.5 text-center">Total audit events</th>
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
        ) : null}
      </div>
    </AppShell>
  );
}
