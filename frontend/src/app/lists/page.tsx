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
        <div className="panel-card p-8 text-center text-sm text-[var(--color-text-muted)]">
          Loading master lists...
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Drivers List */}
          <div className="panel-card overflow-hidden">
            <div className="bg-[var(--color-page)] border-b border-[var(--color-border)] px-4 py-2.5 flex items-center justify-between">
              <span className="text-xs font-semibold text-[var(--color-text)]">Drivers ({drivers.length})</span>
              <Link href="/drivers" className="text-[11px] font-medium text-[var(--color-primary)] hover:underline">
                Manage
              </Link>
            </div>
            <ul className="divide-y divide-[var(--color-border)] max-h-[500px] overflow-y-auto text-xs">
              {drivers.map((d) => (
                <li key={d.id} className="px-4 py-2.5 flex items-center justify-between">
                  <div>
                    <Link href={`/drivers/${d.id}`} className="font-semibold text-[var(--color-primary)] hover:underline">
                      {d.name}
                    </Link>
                    <div className="text-[10px] text-[var(--color-text-muted)]">{d.driverCode}</div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                      d.status === "ACTIVE"
                        ? "border-[var(--color-money-positive)]/30 text-[var(--color-money-positive)] bg-[var(--color-page)]"
                        : "border-[var(--color-border)] text-[var(--color-text-muted)] bg-[var(--color-page)]"
                    }`}
                  >
                    {d.status}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {/* Vehicles List */}
          <div className="panel-card overflow-hidden">
            <div className="bg-[var(--color-page)] border-b border-[var(--color-border)] px-4 py-2.5 flex items-center justify-between">
              <span className="text-xs font-semibold text-[var(--color-text)]">Vehicles / cars ({vehicles.length})</span>
            </div>
            <ul className="divide-y divide-[var(--color-border)] max-h-[500px] overflow-y-auto text-xs">
              {vehicles.map((v) => (
                <li key={v.id} className="px-4 py-2.5 flex items-center justify-between">
                  <div>
                    <div className="font-semibold text-[var(--color-text)]">{v.registrationNumber}</div>
                    <div className="text-[10px] text-[var(--color-text-muted)]">
                      {v.vehicleCode} • {v.vehicleType}
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                      v.status === "ACTIVE"
                        ? "border-[var(--color-money-positive)]/30 text-[var(--color-money-positive)] bg-[var(--color-page)]"
                        : "border-[var(--color-border)] text-[var(--color-text-muted)] bg-[var(--color-page)]"
                    }`}
                  >
                    {v.status}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {/* BPO & Admin Staff List */}
          <div className="panel-card overflow-hidden">
            <div className="bg-[var(--color-page)] border-b border-[var(--color-border)] px-4 py-2.5">
              <span className="text-xs font-semibold text-[var(--color-text)]">Staff accounts ({users.length})</span>
            </div>
            <ul className="divide-y divide-[var(--color-border)] max-h-[500px] overflow-y-auto text-xs">
              {users.map((u) => (
                <li key={u.id} className="px-4 py-2.5 flex items-center justify-between">
                  <div>
                    <div className="font-semibold text-[var(--color-text)]">{u.name}</div>
                    <div className="text-[10px] text-[var(--color-text-muted)]">
                      @{u.username} • {u.role}
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                      u.isActive
                        ? "border-[var(--color-money-positive)]/30 text-[var(--color-money-positive)] bg-[var(--color-page)]"
                        : "border-[var(--color-border)] text-[var(--color-text-muted)] bg-[var(--color-page)]"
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
