"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { Search } from "lucide-react";

interface AuditRow {
  id: string;
  userName: string;
  userRole: string;
  action: string;
  entityType: string;
  entityId: string;
  previousValues: Record<string, unknown> | null;
  updatedValues: Record<string, unknown> | null;
  reason: string | null;
  createdAt: string;
}

export default function AuditLogsPage() {
  const [logs, setLogs] = useState<AuditRow[]>([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [search, setSearch] = useState("");
  const [action, setAction] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<AuditRow | null>(null);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ page: String(page), pageSize: "50" });
      if (search) qs.set("search", search);
      if (action) qs.set("action", action);
      const res = await fetch(`/api/audit?${qs.toString()}`);
      if (res.ok) {
        const json = await res.json();
        setLogs(json.logs || []);
        setPagination(json.pagination);
      }
    } finally {
      setLoading(false);
    }
  }, [page, search, action]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  return (
    <AppShell
      title="Audit Logs"
      subtitle="Immutable Admin-only audit trail of all financial entries, corrections, reversals, and user actions"
    >
      <div className="space-y-4">
        <div className="bg-white p-3.5 rounded-lg border border-slate-200 flex flex-wrap items-center gap-3 text-xs">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search user name, reason, entity ID..."
              className="w-full pl-8 pr-3 py-1.5 border border-slate-300 rounded"
            />
          </div>
          <select
            value={action}
            onChange={(e) => {
              setAction(e.target.value);
              setPage(1);
            }}
            className="px-2.5 py-1.5 border border-slate-300 rounded bg-white"
          >
            <option value="">All Actions</option>
            {[
              "CREATE",
              "UPDATE",
              "REVERSE",
              "OPENING_BALANCE_UPDATE",
              "DRIVER_CREATE",
              "DRIVER_UPDATE",
              "VEHICLE_CREATE",
              "VEHICLE_UPDATE",
              "USER_CREATE",
              "USER_UPDATE",
              "IMPORT",
              "SESSION_REVOKE",
              "LOGIN",
              "LOGOUT",
            ].map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </div>

        <div className="bg-white rounded-lg border border-slate-200 overflow-hidden shadow-sm">
          <div className="overflow-hidden">
            <table className="w-full text-xs">
              <thead className="bg-[var(--color-sidebar)] text-white">
                <tr>
                  <th className="px-3 py-2.5 text-left">Timestamp</th>
                  <th className="px-3 py-2.5 text-left">User</th>
                  <th className="px-3 py-2.5 text-left">Role</th>
                  <th className="px-3 py-2.5 text-left">Action</th>
                  <th className="px-3 py-2.5 text-left">Entity</th>
                  <th className="px-3 py-2.5 text-left">Reason</th>
                  <th className="px-3 py-2.5 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                      Loading audit logs...
                    </td>
                  </tr>
                ) : logs.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                      No audit logs found.
                    </td>
                  </tr>
                ) : (
                  logs.map((l) => (
                    <tr key={l.id} className="hover:bg-slate-50">
                      <td className="px-3 py-2 whitespace-nowrap text-slate-500">
                        {new Date(l.createdAt).toLocaleString()}
                      </td>
                      <td className="px-3 py-2 font-semibold">{l.userName}</td>
                      <td className="px-3 py-2">{l.userRole}</td>
                      <td className="px-3 py-2 font-semibold text-[var(--color-primary)]">{l.action}</td>
                      <td className="px-3 py-2 font-mono text-[11px]">
                        {l.entityType} ({l.entityId.slice(0, 10)})
                      </td>
                      <td className="px-3 py-2 text-slate-600">{l.reason || "—"}</td>
                      <td className="px-3 py-2 text-right">
                        <button
                          onClick={() => setSelected(l)}
                          className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700"
                        >
                          Inspect
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {pagination.totalPages > 1 && (
            <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs">
              <span>
                Page {pagination.page} of {pagination.totalPages} ({pagination.total} logs)
              </span>
              <div className="space-x-2">
                <button
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="px-2.5 py-1 border rounded bg-white disabled:opacity-40"
                >
                  Previous
                </button>
                <button
                  disabled={page >= pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="px-2.5 py-1 border rounded bg-white disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full overflow-hidden">
            <div className="bg-[var(--color-sidebar)] text-white px-5 py-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold">
                Audit Detail — {selected.action} ({selected.entityType})
              </h3>
              <button onClick={() => setSelected(null)}>✕</button>
            </div>
            <div className="p-5 space-y-3 text-xs max-h-[75vh] overflow-y-auto">
              <div>
                <strong>User:</strong> {selected.userName} ({selected.userRole})
              </div>
              <div>
                <strong>Timestamp:</strong> {new Date(selected.createdAt).toLocaleString()}
              </div>
              {selected.reason && (
                <div>
                  <strong>Reason:</strong> {selected.reason}
                </div>
              )}
              {selected.previousValues && (
                <div>
                  <strong className="block mb-1">Previous Values:</strong>
                  <pre className="p-2.5 bg-slate-50 border rounded overflow-x-auto text-[11px]">
                    {JSON.stringify(selected.previousValues, null, 2)}
                  </pre>
                </div>
              )}
              {selected.updatedValues && (
                <div>
                  <strong className="block mb-1">Updated Values:</strong>
                  <pre className="p-2.5 bg-slate-50 border rounded overflow-x-auto text-[11px]">
                    {JSON.stringify(selected.updatedValues, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
