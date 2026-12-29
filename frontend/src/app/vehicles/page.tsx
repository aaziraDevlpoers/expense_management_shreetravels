"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { Plus, Edit2, Search, Trash2 } from "lucide-react";

interface VehicleRow {
  id: string;
  vehicleCode: string;
  registrationNumber: string;
  vehicleType: string;
  status: "ACTIVE" | "INACTIVE";
  details: string | null;
  _count: { tripEntries: number };
}

export default function VehiclesPage() {
  const [vehicles, setVehicles] = useState<VehicleRow[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<VehicleRow | null>(null);
  const [form, setForm] = useState({
    registrationNumber: "",
    vehicleType: "Sedan",
    status: "ACTIVE" as "ACTIVE" | "INACTIVE",
    details: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const loadVehicles = useCallback(async () => {
    setLoading(true);
    try {
      const qs = search ? `?search=${encodeURIComponent(search)}` : "";
      const res = await fetch(`/api/vehicles${qs}`);
      if (res.ok) setVehicles((await res.json()).vehicles || []);
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    loadVehicles();
  }, [loadVehicles]);

  function openCreate() {
    setEditing(null);
    setForm({ registrationNumber: "", vehicleType: "Sedan", status: "ACTIVE", details: "" });
    setError(null);
    setModalOpen(true);
  }

  function openEdit(v: VehicleRow) {
    setEditing(v);
    setForm({
      registrationNumber: v.registrationNumber,
      vehicleType: v.vehicleType,
      status: v.status,
      details: v.details || "",
    });
    setError(null);
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const url = editing ? `/api/vehicles/${editing.id}` : "/api/vehicles";
      const method = editing ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to save vehicle");
        return;
      }
      setModalOpen(false);
      await loadVehicles();
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(v: VehicleRow) {
    if (!window.confirm(`Delete vehicle "${v.registrationNumber}" (${v.vehicleCode})?`)) return;
    setActionError(null);
    const res = await fetch(`/api/vehicles/${v.id}`, { method: "DELETE" });
    const json = await res.json();
    if (!res.ok) {
      setActionError(json.error || "Failed to delete vehicle");
      return;
    }
    await loadVehicles();
  }

  return (
    <AppShell
      title="Vehicle Management"
      subtitle="Admin-only management of agency vehicles (unique registration numbers)"
      actions={
        <button
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Vehicle</span>
        </button>
      }
    >
      <div className="space-y-4">
        {actionError && (
          <div className="p-3 rounded-md bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center justify-between">
            <span>{actionError}</span>
            <button onClick={() => setActionError(null)} className="font-bold ml-3">✕</button>
          </div>
        )}
        <div className="bg-white p-3.5 rounded-lg border border-slate-200">
          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search registration number, vehicle code, type..."
              className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-300 rounded"
            />
          </div>
        </div>

        <div className="bg-white rounded-lg border border-slate-200 overflow-hidden shadow-sm">
          <table className="w-full text-xs">
            <thead className="bg-[var(--color-sidebar)] text-white">
              <tr>
                <th className="px-3 py-2.5 text-left">Vehicle ID</th>
                <th className="px-3 py-2.5 text-left">Registration No.</th>
                <th className="px-3 py-2.5 text-left">Vehicle Type</th>
                <th className="px-3 py-2.5 text-center">Trips</th>
                <th className="px-3 py-2.5 text-center">Status</th>
                <th className="px-3 py-2.5 text-left">Details</th>
                <th className="px-3 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    Loading vehicles...
                  </td>
                </tr>
              ) : vehicles.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    No vehicles found.
                  </td>
                </tr>
              ) : (
                vehicles.map((v) => (
                  <tr key={v.id} className="hover:bg-slate-50">
                    <td className="px-3 py-2.5 font-mono text-slate-600">{v.vehicleCode}</td>
                    <td className="px-3 py-2.5 font-semibold text-slate-900">
                      {v.registrationNumber}
                    </td>
                    <td className="px-3 py-2.5">{v.vehicleType}</td>
                    <td className="px-3 py-2.5 text-center tabular-nums">{v._count.tripEntries}</td>
                    <td className="px-3 py-2.5 text-center">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                          v.status === "ACTIVE"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-slate-200 text-slate-700"
                        }`}
                      >
                        {v.status}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-slate-600">{v.details || "—"}</td>
                    <td className="px-3 py-2.5 text-right space-x-2 whitespace-nowrap">
                      <button
                        onClick={() => openEdit(v)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 text-slate-700 hover:bg-slate-100"
                      >
                        <Edit2 className="w-3 h-3" />
                        <span>Edit</span>
                      </button>
                      <button
                        onClick={() => handleDelete(v)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-rose-300 text-rose-700 hover:bg-rose-50"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Delete</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full overflow-hidden">
            <div className="bg-[var(--color-sidebar)] text-white px-5 py-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold">
                {editing ? `Edit Vehicle — ${editing.vehicleCode}` : "Add New Vehicle"}
              </h3>
              <button onClick={() => setModalOpen(false)}>✕</button>
            </div>
            <form onSubmit={handleSave} className="p-5 space-y-3 text-xs">
              {error && (
                <div className="p-2.5 rounded bg-rose-50 border border-rose-200 text-rose-800">
                  {error}
                </div>
              )}
              <div>
                <label className="block font-semibold mb-1">Registration Number *</label>
                <input
                  type="text"
                  value={form.registrationNumber}
                  onChange={(e) => setForm({ ...form, registrationNumber: e.target.value })}
                  required
                  placeholder="e.g. MH12AB9197 or 9197"
                  className="w-full px-3 py-2 border border-slate-300 rounded"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Vehicle Type *</label>
                  <input
                    type="text"
                    value={form.vehicleType}
                    onChange={(e) => setForm({ ...form, vehicleType: e.target.value })}
                    required
                    placeholder="Sedan / SUV / Innova"
                    className="w-full px-3 py-2 border border-slate-300 rounded"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Status</label>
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
              <div>
                <label className="block font-semibold mb-1">Additional Details</label>
                <input
                  type="text"
                  value={form.details}
                  onChange={(e) => setForm({ ...form, details: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-3 py-1.5 rounded bg-slate-100 text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-1.5 rounded bg-[var(--color-sidebar)] text-white font-semibold disabled:opacity-50"
                >
                  {saving ? "Saving..." : "Save Vehicle"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
