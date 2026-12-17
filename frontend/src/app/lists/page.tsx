"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";

export default function ListsPage() {
  const [drivers, setDrivers] = useState<Array<{ id: string; driverCode: string; name: string; status: string }>>([]);
  const [vehicles, setVehicles] = useState<Array<{ id: string; vehicleCode: string; registrationNumber: string; vehicleType: string; status: string }>>([]);
  const [users, setUsers] = useState<Array<{ id: string; username: string; name: string; role: string; isActive: boolean }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch("/api/drivers").then((r) => r.json()),
      fetch("/api/vehicles").then((r) => r.json()),
      fetch("/api/users").then((r) => r.json()),
    ])
      .then(([d, v, u]) => {
        setDrivers(d.drivers || []);
        setVehicles(v.vehicles || []);
        setUsers(u.users || []);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <AppShell
      title="Lists & Master Data"
      subtitle="Centralized lists of Drivers, Vehicles, and BPO Staff retrieved live from PostgreSQL"
    >
      {loading ? (
        <div className="bg-white p-8 rounded-lg border border-slate-200 text-center text-sm text-slate-500">
          Loading master lists...
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Drivers List */}
          <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
            <div className="bg-[#234675] text-white px-4 py-2.5 flex items-center justify-between">
              <span className="text-xs font-semibold">DRIVERS ({drivers.length})</span>
              <Link href="/drivers" className="text-[11px] underline text-slate-200">
                Manage
              </Link>
            </div>
            <ul className="divide-y divide-slate-100 max-h-[500px] overflow-y-auto text-xs">
              {drivers.map((d) => (
                <li key={d.id} className="px-4 py-2.5 flex items-center justify-between">
                  <div>
                    <Link href={`/drivers/${d.id}`} className="font-semibold text-[#234675] hover:underline">
                      {d.name}
                    </Link>
                    <div className="text-[10px] text-slate-400">{d.driverCode}</div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                      d.status === "ACTIVE" ? "bg-emerald-100 text-emerald-800" : "bg-slate-200 text-slate-600"
                    }`}
                  >
                    {d.status}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {/* Vehicles List */}
          <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
            <div className="bg-[#234675] text-white px-4 py-2.5 flex items-center justify-between">
              <span className="text-xs font-semibold">VEHICLES / CARS ({vehicles.length})</span>
            </div>
            <ul className="divide-y divide-slate-100 max-h-[500px] overflow-y-auto text-xs">
              {vehicles.map((v) => (
                <li key={v.id} className="px-4 py-2.5 flex items-center justify-between">
                  <div>
                    <div className="font-semibold text-slate-800">{v.registrationNumber}</div>
                    <div className="text-[10px] text-slate-400">
                      {v.vehicleCode} • {v.vehicleType}
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                      v.status === "ACTIVE" ? "bg-emerald-100 text-emerald-800" : "bg-slate-200 text-slate-600"
                    }`}
                  >
                    {v.status}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {/* BPO & Admin Staff List */}
          <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
            <div className="bg-[#234675] text-white px-4 py-2.5">
              <span className="text-xs font-semibold">STAFF ACCOUNTS ({users.length})</span>
            </div>
            <ul className="divide-y divide-slate-100 max-h-[500px] overflow-y-auto text-xs">
              {users.map((u) => (
                <li key={u.id} className="px-4 py-2.5 flex items-center justify-between">
                  <div>
                    <div className="font-semibold text-slate-800">{u.name}</div>
                    <div className="text-[10px] text-slate-400">
                      @{u.username} • {u.role}
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                      u.isActive ? "bg-emerald-100 text-emerald-800" : "bg-slate-200 text-slate-600"
                    }`}
                  >
                    {u.isActive ? "ACTIVE" : "INACTIVE"}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </AppShell>
  );
}
