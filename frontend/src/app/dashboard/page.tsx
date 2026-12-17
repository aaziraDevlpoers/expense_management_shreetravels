"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AppShell, AuthUser } from "@/components/AppShell";
import { formatMoney, MoneyCell } from "@/components/MoneyCell";
import { PlusCircle, ArrowRight, Filter } from "lucide-react";

interface DashboardResponse {
  metrics: {
    totalDrivers: number;
    activeDrivers: number;
    totalBpoEmployees: number;
    totalTripEntries: number;
    totalOfficeAdvances: string;
    totalCustomerAdvances: string;
    totalDaPay: string;
    totalFuelExpenses: string;
    totalTollParking: string;
    totalOtherExpenses: string;
    totalDa: string;
    totalCashJama: string;
    overallNetDriverBalance: string;
  };
  driverBalances: Array<{
    driverId: string;
    driverCode: string;
    driverName: string;
    status: string;
    netBalance: string;
    tripCount: number;
  }>;
  recentEntries: Array<{
    id: string;
    entryCode: string;
    date: string;
    tripDetails: string;
    tripBalance: string;
    runningBalance: string;
    driver: { id: string; name: string };
    vehicle: { registrationNumber: string };
    createdBy: { name: string };
  }>;
  recentActivities: Array<{
    id: string;
    userName: string;
    userRole: string;
    action: string;
    entityType: string;
    entityId: string;
    reason: string | null;
    createdAt: string;
  }>;
}

export default function DashboardPage() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (fromDate) params.set("fromDate", fromDate);
      if (toDate) params.set("toDate", toDate);

      const [meRes, dashRes] = await Promise.all([
        fetch("/api/auth/me"),
        fetch(`/api/dashboard?${params.toString()}`),
      ]);
      if (meRes.ok) {
        const me = await meRes.json();
        setUser(me.user);
      }
      if (dashRes.ok) {
        setData(await dashRes.json());
      }
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const isAdmin = user?.role === "ADMIN";
  const m = data?.metrics;

  return (
    <AppShell
      title={isAdmin ? "Admin Dashboard" : "BPO Operations Dashboard"}
      subtitle={
        isAdmin
          ? "Complete financial overview, driver balances, and employee audit activity"
          : "Centralized driver ledgers, running balances, and quick trip entry"
      }
      actions={
        <Link
          href="/drivers"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700"
        >
          <span>All Drivers</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      }
    >
      <div className="space-y-6">
        {/* Date Filter Bar */}
        <div className="bg-white p-3.5 rounded-lg border border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Filter className="w-4 h-4 text-slate-500" />
            <span className="font-semibold text-slate-700">Date Filter:</span>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="px-2.5 py-1.5 border border-slate-300 rounded text-xs"
            />
            <span className="text-slate-400">to</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="px-2.5 py-1.5 border border-slate-300 rounded text-xs"
            />
            {(fromDate || toDate) && (
              <button
                onClick={() => {
                  setFromDate("");
                  setToDate("");
                }}
                className="px-2.5 py-1.5 text-xs text-slate-600 hover:text-slate-900 underline"
              >
                Clear
              </button>
            )}
          </div>
          <Link
            href="/quick-entry"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span>New Trip Entry</span>
          </Link>
        </div>

        {loading || !m ? (
          <div className="bg-white rounded-lg border border-slate-200 p-8 text-center text-sm text-slate-500">
            Loading dashboard metrics...
          </div>
        ) : (
          <>
            {/* KPI Grid */}
            {isAdmin ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                {[
                  { label: "Total Drivers", value: String(m.totalDrivers), isMoney: false },
                  { label: "Active Drivers", value: String(m.activeDrivers), isMoney: false },
                  { label: "BPO Employees", value: String(m.totalBpoEmployees), isMoney: false },
                  { label: "Total Trip Entries", value: String(m.totalTripEntries), isMoney: false },
                  {
                    label: "Overall Net Balance",
                    value: m.overallNetDriverBalance,
                    isMoney: true,
                    highlight: true,
                  },
                  { label: "Office Advances", value: m.totalOfficeAdvances, isMoney: true },
                  { label: "Customer Advances", value: m.totalCustomerAdvances, isMoney: true },
                  { label: "Total DA PAY", value: m.totalDaPay, isMoney: true },
                  { label: "Fuel Expenses", value: m.totalFuelExpenses, isMoney: true },
                  { label: "Toll / Parking", value: m.totalTollParking, isMoney: true },
                  { label: "Other Expenses", value: m.totalOtherExpenses, isMoney: true },
                  { label: "Total DA", value: m.totalDa, isMoney: true },
                  { label: "Total Cash Jama", value: m.totalCashJama, isMoney: true },
                ].map((card) => (
                  <div
                    key={card.label}
                    className={`p-3.5 rounded-lg border ${
                      card.highlight
                        ? "bg-[#234675] text-white border-[#234675]"
                        : "bg-white border-slate-200"
                    }`}
                  >
                    <div
                      className={`text-[11px] font-medium uppercase tracking-wide ${
                        card.highlight ? "text-slate-200" : "text-slate-500"
                      }`}
                    >
                      {card.label}
                    </div>
                    <div className="text-lg font-bold tabular-nums mt-1">
                      {card.isMoney ? `₹ ${formatMoney(card.value)}` : card.value}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-4 rounded-lg bg-white border border-slate-200">
                  <div className="text-xs text-slate-500 font-medium">Total Drivers</div>
                  <div className="text-2xl font-bold text-slate-900 mt-1">{m.totalDrivers}</div>
                </div>
                <div className="p-4 rounded-lg bg-white border border-slate-200">
                  <div className="text-xs text-slate-500 font-medium">Active Drivers</div>
                  <div className="text-2xl font-bold text-emerald-700 mt-1">{m.activeDrivers}</div>
                </div>
                <div className="p-4 rounded-lg bg-white border border-slate-200">
                  <div className="text-xs text-slate-500 font-medium">Total Trip Entries</div>
                  <div className="text-2xl font-bold text-slate-900 mt-1">{m.totalTripEntries}</div>
                </div>
                <div className="p-4 rounded-lg bg-[#234675] text-white">
                  <div className="text-xs text-slate-200 font-medium">Quick Action</div>
                  <Link
                    href="/quick-entry"
                    className="inline-flex items-center gap-1.5 mt-2 text-sm font-semibold underline"
                  >
                    <PlusCircle className="w-4 h-4" />
                    <span>Add Trip Entry</span>
                  </Link>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Driver Running Balances */}
              <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between bg-slate-50">
                  <h2 className="text-sm font-semibold text-slate-800">
                    Driver-wise Running Balances
                  </h2>
                  <Link href="/summary" className="text-xs font-medium text-[#234675] hover:underline">
                    Full Summary
                  </Link>
                </div>
                <div className="overflow-x-auto max-h-96">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-100 text-slate-700 sticky top-0">
                      <tr>
                        <th className="px-3 py-2 text-left">Driver</th>
                        <th className="px-3 py-2 text-center">Trips</th>
                        <th className="px-3 py-2 text-right">Net Balance (₹)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.driverBalances.map((d) => (
                        <tr key={d.driverId} className="hover:bg-slate-50">
                          <td className="px-3 py-2 font-medium">
                            <Link
                              href={`/drivers/${d.driverId}`}
                              className="text-[#234675] hover:underline"
                            >
                              {d.driverName}
                            </Link>
                            <span className="ml-1.5 text-[10px] text-slate-400">
                              {d.driverCode}
                            </span>
                          </td>
                          <td className="px-3 py-2 text-center tabular-nums">{d.tripCount}</td>
                          <td className="px-3 py-2 text-right">
                            <MoneyCell value={d.netBalance} highlightSign />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Recent Entries */}
              <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between bg-slate-50">
                  <h2 className="text-sm font-semibold text-slate-800">Recent Trip Entries</h2>
                  <Link
                    href="/master-entries"
                    className="text-xs font-medium text-[#234675] hover:underline"
                  >
                    Master Entries
                  </Link>
                </div>
                <div className="overflow-x-auto max-h-96">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-100 text-slate-700 sticky top-0">
                      <tr>
                        <th className="px-3 py-2 text-left">Date</th>
                        <th className="px-3 py-2 text-left">Driver</th>
                        <th className="px-3 py-2 text-left">Car</th>
                        <th className="px-3 py-2 text-right">Trip Bal</th>
                        <th className="px-3 py-2 text-left">By</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.recentEntries.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-3 py-6 text-center text-slate-500">
                            No trip entries recorded yet.
                          </td>
                        </tr>
                      ) : (
                        data.recentEntries.map((e) => (
                          <tr key={e.id} className="hover:bg-slate-50">
                            <td className="px-3 py-2 whitespace-nowrap">{e.date}</td>
                            <td className="px-3 py-2 font-medium">
                              <Link
                                href={`/drivers/${e.driver.id}`}
                                className="text-[#234675] hover:underline"
                              >
                                {e.driver.name}
                              </Link>
                            </td>
                            <td className="px-3 py-2 whitespace-nowrap">
                              {e.vehicle.registrationNumber}
                            </td>
                            <td className="px-3 py-2 text-right">
                              <MoneyCell value={e.tripBalance} highlightSign />
                            </td>
                            <td className="px-3 py-2 text-slate-500">{e.createdBy.name}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Admin Recent Activities */}
            {isAdmin && (
              <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between bg-slate-50">
                  <h2 className="text-sm font-semibold text-slate-800">
                    Recent Audit & Employee Activities
                  </h2>
                  <Link href="/audit" className="text-xs font-medium text-[#234675] hover:underline">
                    View All Audit Logs
                  </Link>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-100 text-slate-700">
                      <tr>
                        <th className="px-3 py-2 text-left">Timestamp</th>
                        <th className="px-3 py-2 text-left">User</th>
                        <th className="px-3 py-2 text-left">Role</th>
                        <th className="px-3 py-2 text-left">Action</th>
                        <th className="px-3 py-2 text-left">Entity</th>
                        <th className="px-3 py-2 text-left">Reason / Notes</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.recentActivities.map((a) => (
                        <tr key={a.id} className="hover:bg-slate-50">
                          <td className="px-3 py-2 whitespace-nowrap text-slate-500">
                            {new Date(a.createdAt).toLocaleString()}
                          </td>
                          <td className="px-3 py-2 font-medium">{a.userName}</td>
                          <td className="px-3 py-2">{a.userRole}</td>
                          <td className="px-3 py-2 font-semibold text-[#234675]">{a.action}</td>
                          <td className="px-3 py-2">{a.entityType}</td>
                          <td className="px-3 py-2 text-slate-600">{a.reason || "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}
