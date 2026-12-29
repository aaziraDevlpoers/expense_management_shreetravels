"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AppShell, AuthUser } from "@/components/AppShell";
import { MoneyCell } from "@/components/MoneyCell";
import { Plus, Search, Edit2, ExternalLink, Trash2 } from "lucide-react";

interface DriverRow {
  id: string;
  driverCode: string;
  name: string;
  contactNumber: string;
  address: string | null;
  joiningDate: string;
  openingBalance: string;
  status: "ACTIVE" | "INACTIVE";
  remarks: string | null;
  tripCount: number;
  netBalance: string;
}

export default function DriversPage() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [drivers, setDrivers] = useState<DriverRow[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<DriverRow | null>(null);
  const [form, setForm] = useState({
    name: "",
    contactNumber: "",
    address: "",
    joiningDate: new Date().toISOString().slice(0, 10),
    openingBalance: "0",
    openingBalanceReason: "",
    status: "ACTIVE" as "ACTIVE" | "INACTIVE",
    remarks: "",
  });
  const [formError, setFormError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const loadDrivers = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search) params.set("search", search);
      if (statusFilter) params.set("status", statusFilter);
      const [meRes, dRes] = await Promise.all([
        fetch("/api/auth/me"),
        fetch(`/api/drivers?${params.toString()}`),
      ]);
      if (meRes.ok) setUser((await meRes.json()).user);
      if (dRes.ok) setDrivers((await dRes.json()).drivers || []);
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    loadDrivers();
  }, [loadDrivers]);

  const isAdmin = user?.role === "ADMIN";

  function openCreate() {
    setEditing(null);
    setForm({
      name: "",
      contactNumber: "",
      address: "",
      joiningDate: new Date().toISOString().slice(0, 10),
      openingBalance: "0",
      openingBalanceReason: "",
      status: "ACTIVE",
      remarks: "",
    });
    setFormError(null);
    setModalOpen(true);
  }

  function openEdit(d: DriverRow) {
    setEditing(d);
    setForm({
      name: d.name,
      contactNumber: d.contactNumber,
      address: d.address || "",
      joiningDate: d.joiningDate.slice(0, 10),
      openingBalance: d.openingBalance,
      openingBalanceReason: "",
      status: d.status,
      remarks: d.remarks || "",
    });
    setFormError(null);
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      const url = editing ? `/api/drivers/${editing.id}` : "/api/drivers";
      const method = editing ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error || "Failed to save driver");
        return;
      }
      setModalOpen(false);
      await loadDrivers();
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(d: DriverRow) {
    if (!window.confirm(`Delete driver "${d.name}" (${d.driverCode})?`)) return;
    setActionError(null);
    const res = await fetch(`/api/drivers/${d.id}`, { method: "DELETE" });
    const json = await res.json();
    if (!res.ok) {
      setActionError(json.error || "Failed to delete driver");
      return;
    }
    await loadDrivers();
  }

  return (
    <AppShell
      title="Drivers & Ledgers"
      subtitle="Click any driver to open their profile and individual spreadsheet ledger"
      actions={
        isAdmin ? (
          <button
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Driver</span>
          </button>
        ) : null
      }
    >
      <div className="space-y-4">
        {actionError && (
          <div className="p-3 rounded-md bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center justify-between">
            <span>{actionError}</span>
            <button onClick={() => setActionError(null)} className="font-bold ml-3">✕</button>
          </div>
        )}
        {/* Search & Filter */}
        <div className="bg-white p-3.5 rounded-lg border border-slate-200 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by driver name, ID, or phone..."
              className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-1.5 text-sm border border-slate-300 rounded-md bg-white"
          >
            <option value="">All Statuses</option>
            <option value="ACTIVE">Active Only</option>
            <option value="INACTIVE">Inactive Only</option>
          </select>
        </div>

        {/* Table */}
        <div className="bg-white rounded-lg border border-slate-200 overflow-hidden shadow-sm">
          <div className="overflow-hidden">
            <table className="w-full text-xs">
              <thead className="bg-[var(--color-sidebar)] text-white">
                <tr>
                  <th className="px-3 py-2.5 text-left">Driver ID</th>
                  <th className="px-3 py-2.5 text-left">Driver Name</th>
                  <th className="px-3 py-2 text-left">Contact</th>
                  <th className="px-3 py-2.5 text-left">Joining Date</th>
                  <th className="px-3 py-2.5 text-right">Opening Bal (₹)</th>
                  <th className="px-3 py-2.5 text-center">Trips</th>
                  <th className="px-3 py-2.5 text-right">Net Balance (₹)</th>
                  <th className="px-3 py-2.5 text-center">Status</th>
                  <th className="px-3 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-8 text-center text-slate-500">
                      Loading drivers...
                    </td>
                  </tr>
                ) : drivers.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-8 text-center text-slate-500">
                      No drivers found.
                    </td>
                  </tr>
                ) : (
                  drivers.map((d) => (
                    <tr key={d.id} className="hover:bg-slate-50">
                      <td className="px-3 py-2.5 font-mono text-slate-600">{d.driverCode}</td>
                      <td className="px-3 py-2.5 font-semibold">
                        <Link
                          href={`/drivers/${d.id}`}
                          className="text-[var(--color-primary)] hover:underline inline-flex items-center gap-1"
                        >
                          <span>{d.name}</span>
                          <ExternalLink className="w-3 h-3" />
                        </Link>
                      </td>
                      <td className="px-3 py-2.5">{d.contactNumber}</td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        {d.joiningDate.slice(0, 10)}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <MoneyCell value={d.openingBalance} />
                      </td>
                      <td className="px-3 py-2.5 text-center tabular-nums">{d.tripCount}</td>
                      <td className="px-3 py-2.5 text-right">
                        <MoneyCell value={d.netBalance} highlightSign />
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                            d.status === "ACTIVE"
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-slate-200 text-slate-700"
                          }`}
                        >
                          {d.status}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-right space-x-2 whitespace-nowrap">
                        <Link
                          href={`/drivers/${d.id}`}
                          className="inline-flex items-center px-2 py-1 rounded bg-[#eef2f9] text-[var(--color-primary)] hover:bg-[#dfe7f4] font-medium"
                        >
                          Open Ledger
                        </Link>
                        {isAdmin && (
                          <>
                            <button
                              onClick={() => openEdit(d)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-300 text-slate-700 hover:bg-slate-100"
                            >
                              <Edit2 className="w-3 h-3" />
                              <span>Edit</span>
                            </button>
                            <button
                              onClick={() => handleDelete(d)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-rose-300 text-rose-700 hover:bg-rose-50"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Delete</span>
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Add/Edit Driver Modal (Admin) */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-lg w-full overflow-hidden">
            <div className="bg-[var(--color-sidebar)] text-white px-5 py-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold">
                {editing ? `Edit Driver — ${editing.driverCode}` : "Add New Driver"}
              </h3>
              <button
                onClick={() => setModalOpen(false)}
                className="text-slate-200 hover:text-white text-sm"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleSave} className="p-5 space-y-3 text-xs">
              {formError && (
                <div className="p-2.5 rounded bg-rose-50 border border-rose-200 text-rose-800">
                  {formError}
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Driver Name *</label>
                  <input
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    required
                    className="w-full px-3 py-2 border border-slate-300 rounded"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Contact Number *</label>
                  <input
                    type="text"
                    value={form.contactNumber}
                    onChange={(e) => setForm({ ...form, contactNumber: e.target.value })}
                    required
                    className="w-full px-3 py-2 border border-slate-300 rounded"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Joining Date *</label>
                  <input
                    type="date"
                    value={form.joiningDate}
                    onChange={(e) => setForm({ ...form, joiningDate: e.target.value })}
                    required
                    className="w-full px-3 py-2 border border-slate-300 rounded"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Status</label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm({ ...form, status: e.target.value as "ACTIVE" | "INACTIVE" })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded bg-white"
                  >
                    <option value="ACTIVE">ACTIVE</option>
                    <option value="INACTIVE">INACTIVE</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Opening Balance (₹)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={form.openingBalance}
                    onChange={(e) => setForm({ ...form, openingBalance: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded tabular-nums"
                  />
                </div>
                {editing && (
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Opening Bal Change Reason
                    </label>
                    <input
                      type="text"
                      value={form.openingBalanceReason}
                      onChange={(e) =>
                        setForm({ ...form, openingBalanceReason: e.target.value })
                      }
                      placeholder="Required if changing balance"
                      className="w-full px-3 py-2 border border-slate-300 rounded"
                    />
                  </div>
                )}
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Address</label>
                <input
                  type="text"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Remarks</label>
                <input
                  type="text"
                  value={form.remarks}
                  onChange={(e) => setForm({ ...form, remarks: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-3 py-1.5 rounded bg-slate-100 text-slate-700 font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-1.5 rounded bg-[var(--color-sidebar)] text-white font-semibold disabled:opacity-50"
                >
                  {saving ? "Saving..." : "Save Driver"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
