"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AppShell, AuthUser, getCachedUser } from "@/components/AppShell";
import { formatCurrency, getBalanceMeaning, MoneyCell } from "@/components/MoneyCell";
import { ArrowRight, Filter, PlusCircle } from "lucide-react";

interface DashboardResponse {
  metrics: {
    totalDrivers: number;
    activeDrivers: number;
    totalBpoEmployees: number;
    totalTripEntries: number;
    totalOfficeAdvances: string;
    totalCustomerAdvances: string;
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
  const [user, setUser] = useState<AuthUser | null>(() => getCachedUser());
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

      const cached = getCachedUser();
      const dashPromise = fetch(`/api/dashboard?${params.toString()}`);

      if (cached) {
        setUser(cached);
        const dashRes = await dashPromise;
        if (dashRes.ok) setData(await dashRes.json());
      } else {
        const [meRes, dashRes] = await Promise.all([
          fetch("/api/auth/me"),
          dashPromise,
        ]);
        if (meRes.ok) {
          const me = await meRes.json();
          setUser(me.user);
        }
        if (dashRes.ok) {
          setData(await dashRes.json());
        }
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
  const netBalanceInfo = m ? getBalanceMeaning(m.overallNetDriverBalance) : null;

  return (
    <AppShell
      title={isAdmin ? "Admin dashboard" : "BPO operations dashboard"}
      subtitle={
        isAdmin
          ? "Complete financial overview, driver balances, and employee audit activity"
          : "Centralized driver ledgers, running balances, and quick trip entry"
      }
      actions={
        <Link
          href="/drivers"
          className="btn-outlined inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium"
        >
          <span>All drivers</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      }
    >
      <div className="space-y-5">
        {/* Date filter bar (no duplicate entry buttons here) */}
        <div className="panel-card px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Filter className="w-4 h-4 text-[var(--color-text-muted)]" />
            <span className="font-semibold text-[var(--color-text)]">Date filter:</span>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="input-control px-2.5 py-1.5 text-xs"
            />
            <span className="text-[var(--color-text-muted)]">to</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="input-control px-2.5 py-1.5 text-xs"
            />
            {(fromDate || toDate) && (
              <button
                onClick={() => {
                  setFromDate("");
                  setToDate("");
                }}
                className="btn-outlined px-2.5 py-1.5 text-xs font-medium"
              >
                Clear
              </button>
            )}
          </div>
          <span className="text-xs text-[var(--color-text-muted)]">
            {fromDate || toDate ? "Filtered range active" : "Showing all-time totals"}
          </span>
        </div>

        {loading || !m ? (
          <div className="panel-card p-8 text-center text-sm text-[var(--color-text-muted)]">
            Loading dashboard metrics...
          </div>
        ) : (
          <>
            {/* Slim single row for driver & trip counts */}
            <div className="panel-card px-5 py-3 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <span className="text-xs text-[var(--color-text-muted)]">Total drivers</span>
                <span className="text-sm font-bold tabular-nums text-[var(--color-text)]">
                  {m.totalDrivers}
                </span>
              </div>
              <div className="h-4 w-px bg-[var(--color-border)] hidden sm:block" />
              <div className="flex items-center gap-2">
                <span className="text-xs text-[var(--color-text-muted)]">Active drivers</span>
                <span className="text-sm font-bold tabular-nums text-[var(--color-money-positive)]">
                  {m.activeDrivers}
                </span>
              </div>
              {isAdmin && (
                <>
                  <div className="h-4 w-px bg-[var(--color-border)] hidden sm:block" />
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-[var(--color-text-muted)]">BPO employees</span>
                    <span className="text-sm font-bold tabular-nums text-[var(--color-text)]">
                      {m.totalBpoEmployees}
                    </span>
                  </div>
                </>
              )}
              <div className="h-4 w-px bg-[var(--color-border)] hidden sm:block" />
              <div className="flex items-center gap-2">
                <span className="text-xs text-[var(--color-text-muted)]">Total trip entries</span>
                <span className="text-sm font-bold tabular-nums text-[var(--color-text)]">
                  {m.totalTripEntries}
                </span>
              </div>
              {!isAdmin && (
                <Link
                  href="/quick-entry"
                  className="btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium ml-auto"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  <span>Add trip entry</span>
                </Link>
              )}
            </div>

            {/* Admin financial summary: Plum Overall Net Balance panel + compact money figures */}
            {isAdmin && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-4 rounded-[var(--radius-panel)] bg-[var(--color-sidebar)] border border-[var(--color-sidebar)] border-t-4 border-t-[var(--color-accent)] p-5 text-white flex flex-col justify-between">
                  <div>
                    <div className="text-xs font-medium text-[var(--color-sidebar-text)]">
                      Overall net balance
                    </div>
                    <div className="mt-2 text-3xl font-bold tabular-nums text-white tracking-tight">
                      {formatCurrency(m.overallNetDriverBalance)}
                    </div>
                  </div>
                  {netBalanceInfo && (
                    <div className="mt-4 flex items-center gap-2">
                      <span
                        className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold text-white"
                        style={{
                          backgroundColor:
                            netBalanceInfo.tone === "receivable"
                              ? "var(--color-money-positive)"
                              : netBalanceInfo.tone === "payable"
                                ? "var(--color-money-negative)"
                                : "var(--color-primary)",
                        }}
                      >
                        {netBalanceInfo.label}
                      </span>
                    </div>
                  )}
                </div>

                <div className="lg:col-span-8 panel-card p-5">
                  <div className="text-xs font-semibold text-[var(--color-text-muted)] mb-3">
                    Trip financial totals
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-6 gap-y-4">
                    {[
                      { label: "Office advances", value: m.totalOfficeAdvances },
                      { label: "Customer advances", value: m.totalCustomerAdvances },
                      { label: "Fuel", value: m.totalFuelExpenses },
                      { label: "Toll / parking", value: m.totalTollParking },
                      { label: "Other", value: m.totalOtherExpenses },
                      { label: "DA", value: m.totalDa },
                      { label: "Cash jama", value: m.totalCashJama },
                    ].map((item) => (
                      <div key={item.label}>
                        <div className="text-xs text-[var(--color-text-muted)]">{item.label}</div>
                        <div className="mt-0.5 text-base font-semibold tabular-nums text-[var(--color-text)]">
                          {formatCurrency(item.value)}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Driver running balances */}
              <div className="panel-card overflow-hidden">
                <div className="px-4 py-3 border-b border-[var(--color-border)] flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-[var(--color-text)]">
                    Driver-wise running balances
                  </h2>
                  <Link
                    href="/summary"
                    className="text-xs font-medium text-[var(--color-primary)] hover:underline"
                  >
                    Full summary
                  </Link>
                </div>
                <div className="max-h-96 overflow-y-auto">
                  <table className="w-full text-xs table-light">
                    <thead>
                      <tr>
                        <th className="px-3 py-2.5 text-left">Driver</th>
                        <th className="px-3 py-2.5 text-center">Trips</th>
                        <th className="px-3 py-2.5 text-right">Net balance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--color-border)]">
                      {data.driverBalances.length === 0 ? (
                        <tr>
                          <td
                            colSpan={3}
                            className="px-3 py-6 text-center text-[var(--color-text-muted)]"
                          >
                            No driver balances available.
                          </td>
                        </tr>
                      ) : (
                        data.driverBalances.map((d) => (
                          <tr key={d.driverId}>
                            <td className="px-3 py-2.5 font-medium">
                              <Link
                                href={`/drivers/${d.driverId}`}
                                className="text-[var(--color-primary)] hover:underline"
                              >
                                {d.driverName}
                              </Link>
                              <span className="ml-1.5 text-[10px] text-[var(--color-text-muted)]">
                                {d.driverCode}
                              </span>
                            </td>
                            <td className="px-3 py-2.5 text-center tabular-nums text-[var(--color-text)]">
                              {d.tripCount}
                            </td>
                            <td className="px-3 py-2.5 text-right">
                              <MoneyCell value={d.netBalance} highlightSign showCurrency />
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Recent trip entries */}
              <div className="panel-card overflow-hidden">
                <div className="px-4 py-3 border-b border-[var(--color-border)] flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-[var(--color-text)]">
                    Recent trip entries
                  </h2>
                  <Link
                    href="/master-entries"
                    className="text-xs font-medium text-[var(--color-primary)] hover:underline"
                  >
                    Master entries
                  </Link>
                </div>
                <div className="max-h-96 overflow-y-auto">
                  <table className="w-full text-xs table-light">
                    <thead>
                      <tr>
                        <th className="px-3 py-2.5 text-left">Date</th>
                        <th className="px-3 py-2.5 text-left">Driver</th>
                        <th className="px-3 py-2.5 text-left">Car</th>
                        <th className="px-3 py-2.5 text-right">Trip balance</th>
                        <th className="px-3 py-2.5 text-left">By</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--color-border)]">
                      {data.recentEntries.length === 0 ? (
                        <tr>
                          <td
                            colSpan={5}
                            className="px-3 py-6 text-center text-[var(--color-text-muted)]"
                          >
                            No trip entries recorded yet.
                          </td>
                        </tr>
                      ) : (
                        data.recentEntries.map((e) => (
                          <tr key={e.id}>
                            <td className="px-3 py-2.5 whitespace-nowrap text-[var(--color-text)]">
                              {e.date}
                            </td>
                            <td className="px-3 py-2.5 font-medium">
                              <Link
                                href={`/drivers/${e.driver.id}`}
                                className="text-[var(--color-primary)] hover:underline"
                              >
                                {e.driver.name}
                              </Link>
                            </td>
                            <td className="px-3 py-2.5 whitespace-nowrap text-[var(--color-text)]">
                              {e.vehicle.registrationNumber}
                            </td>
                            <td className="px-3 py-2.5 text-right">
                              <MoneyCell value={e.tripBalance} highlightSign showCurrency />
                            </td>
                            <td className="px-3 py-2.5 text-[var(--color-text-muted)]">
                              {e.createdBy.name}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Admin recent activities */}
            {isAdmin && (
              <div className="panel-card overflow-hidden">
                <div className="px-4 py-3 border-b border-[var(--color-border)] flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-[var(--color-text)]">
                    Recent audit &amp; employee activities
                  </h2>
                  <Link
                    href="/audit"
                    className="text-xs font-medium text-[var(--color-primary)] hover:underline"
                  >
                    View all audit logs
                  </Link>
                </div>
                <div className="max-h-96 overflow-y-auto">
                  <table className="w-full text-xs table-light">
                    <thead>
                      <tr>
                        <th className="px-3 py-2.5 text-left">Timestamp</th>
                        <th className="px-3 py-2.5 text-left">User</th>
                        <th className="px-3 py-2.5 text-left">Role</th>
                        <th className="px-3 py-2.5 text-left">Action</th>
                        <th className="px-3 py-2.5 text-left">Entity</th>
                        <th className="px-3 py-2.5 text-left">Reason / notes</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--color-border)]">
                      {data.recentActivities.length === 0 ? (
                        <tr>
                          <td
                            colSpan={6}
                            className="px-3 py-6 text-center text-[var(--color-text-muted)]"
                          >
                            No audit activities recorded yet.
                          </td>
                        </tr>
                      ) : (
                        data.recentActivities.map((a) => (
                          <tr key={a.id}>
                            <td className="px-3 py-2.5 whitespace-nowrap text-[var(--color-text-muted)]">
                              {new Date(a.createdAt).toLocaleString()}
                            </td>
                            <td className="px-3 py-2.5 font-medium text-[var(--color-text)]">
                              {a.userName}
                            </td>
                            <td className="px-3 py-2.5 text-[var(--color-text-muted)]">
                              {a.userRole}
                            </td>
                            <td className="px-3 py-2.5 font-semibold text-[var(--color-primary)]">
                              {a.action}
                            </td>
                            <td className="px-3 py-2.5 text-[var(--color-text)]">
                              {a.entityType}
                            </td>
                            <td className="px-3 py-2.5 text-[var(--color-text-muted)]">
                              {a.reason || "—"}
                            </td>
                          </tr>
                        ))
                      )}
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
