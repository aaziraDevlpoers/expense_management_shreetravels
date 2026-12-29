"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { Plus, Edit2, ShieldOff, Trash2, Eye, EyeOff, KeyRound } from "lucide-react";

interface StaffUser {
  id: string;
  username: string;
  email: string | null;
  name: string;
  role: "ADMIN" | "BPO";
  isActive: boolean;
  createdAt: string;
  sessions?: Array<{ id: string; createdAt: string; expiresAt: string; ipAddress: string | null }>;
}

export default function StaffPage() {
  const [users, setUsers] = useState<StaffUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<StaffUser | null>(null);
  const [form, setForm] = useState({
    username: "",
    name: "",
    email: "",
    password: "",
    adminPassword: "",
    role: "BPO" as "ADMIN" | "BPO",
    isActive: true,
  });
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showAdminPassword, setShowAdminPassword] = useState(false);
  const [saving, setSaving] = useState(false);

  const [pwTarget, setPwTarget] = useState<StaffUser | null>(null);
  const [pwForm, setPwForm] = useState({ adminPassword: "", newPassword: "", confirmPassword: "" });
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwSaving, setPwSaving] = useState(false);
  const [showPwNew, setShowPwNew] = useState(false);
  const [showPwAdmin, setShowPwAdmin] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/users");
      if (res.ok) setUsers((await res.json()).users || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  function openCreate() {
    setEditing(null);
    setForm({
      username: "",
      name: "",
      email: "",
      password: "",
      adminPassword: "",
      role: "BPO",
      isActive: true,
    });
    setError(null);
    setModalOpen(true);
  }

  function openEdit(u: StaffUser) {
    setEditing(u);
    setForm({
      username: u.username,
      name: u.name,
      email: u.email || "",
      password: "",
      adminPassword: "",
      role: u.role,
      isActive: u.isActive,
    });
    setError(null);
    setModalOpen(true);
  }

  function openResetPassword(u: StaffUser) {
    setPwTarget(u);
    setPwForm({ adminPassword: "", newPassword: "", confirmPassword: "" });
    setPwError(null);
    setShowPwNew(false);
    setShowPwAdmin(false);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (editing && form.password && !form.adminPassword) {
      setError("Please enter your Admin password to authorize changing this user's password.");
      return;
    }
    setSaving(true);
    try {
      const url = editing ? `/api/users/${editing.id}` : "/api/users";
      const method = editing ? "PATCH" : "POST";
      const payload = editing
        ? {
            name: form.name,
            email: form.email,
            role: form.role,
            isActive: form.isActive,
            ...(form.password
              ? { password: form.password, adminPassword: form.adminPassword }
              : {}),
          }
        : {
            username: form.username,
            name: form.name,
            email: form.email,
            password: form.password,
            role: form.role,
          };

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to save account");
        return;
      }
      setModalOpen(false);
      await loadUsers();
    } finally {
      setSaving(false);
    }
  }

  async function handleResetUserPassword(e: React.FormEvent) {
    e.preventDefault();
    if (!pwTarget) return;
    setPwError(null);
    if (pwForm.newPassword !== pwForm.confirmPassword) {
      setPwError("New passwords do not match.");
      return;
    }
    setPwSaving(true);
    try {
      const res = await fetch(`/api/users/${pwTarget.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          password: pwForm.newPassword,
          adminPassword: pwForm.adminPassword,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setPwError(json.error || "Failed to change password");
        return;
      }
      setPwTarget(null);
      await loadUsers();
    } finally {
      setPwSaving(false);
    }
  }

  async function revokeSession(userId: string) {
    await fetch(`/api/users/${userId}/revoke-session`, { method: "POST" });
    await loadUsers();
  }

  async function handleDelete(u: StaffUser) {
    if (!window.confirm(`Delete staff account "@${u.username}" (${u.name})?`)) return;
    setActionError(null);
    const res = await fetch(`/api/users/${u.id}`, { method: "DELETE" });
    const json = await res.json();
    if (!res.ok) {
      setActionError(json.error || "Failed to delete account");
      return;
    }
    await loadUsers();
  }

  return (
    <AppShell
      title="BPO Staff & User Accounts"
      subtitle="Admin-only management of BPO & Admin accounts and active single-device sessions"
      actions={
        <button
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Create BPO Account</span>
        </button>
      }
    >
      {actionError && (
        <div className="mb-4 p-3 rounded-md bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center justify-between">
          <span>{actionError}</span>
          <button onClick={() => setActionError(null)} className="font-bold ml-3">✕</button>
        </div>
      )}
      <div className="bg-white rounded-lg border border-slate-200 overflow-hidden shadow-sm">
        <table className="w-full text-xs">
          <thead className="bg-[var(--color-sidebar)] text-white">
            <tr>
              <th className="px-3 py-2.5 text-left">Name</th>
              <th className="px-3 py-2.5 text-left">Username</th>
              <th className="px-3 py-2.5 text-left">Email</th>
              <th className="px-3 py-2.5 text-center">Role</th>
              <th className="px-3 py-2.5 text-center">Account Status</th>
              <th className="px-3 py-2.5 text-center">Active Session</th>
              <th className="px-3 py-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                  Loading accounts...
                </td>
              </tr>
            ) : (
              users.map((u) => {
                const hasSession = (u.sessions?.length ?? 0) > 0;
                return (
                  <tr key={u.id} className="hover:bg-slate-50">
                    <td className="px-3 py-2.5 font-semibold text-slate-900">{u.name}</td>
                    <td className="px-3 py-2.5 font-mono">@{u.username}</td>
                    <td className="px-3 py-2.5 text-slate-600">{u.email || "—"}</td>
                    <td className="px-3 py-2.5 text-center">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          u.role === "ADMIN"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-sky-100 text-sky-800"
                        }`}
                      >
                        {u.role}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                          u.isActive
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-slate-200 text-slate-700"
                        }`}
                      >
                        {u.isActive ? "ACTIVE" : "DEACTIVATED"}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      {hasSession ? (
                        <span className="text-emerald-700 font-semibold">Online (1 device)</span>
                      ) : (
                        <span className="text-slate-400">Offline</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right space-x-2 whitespace-nowrap">
                      {hasSession && (
                        <button
                          onClick={() => revokeSession(u.id)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded border border-rose-300 text-rose-700 hover:bg-rose-50"
                        >
                          <ShieldOff className="w-3 h-3" />
                          <span>Revoke Session</span>
                        </button>
                      )}
                      <button
                        onClick={() => openResetPassword(u)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded border border-amber-300 text-amber-800 hover:bg-amber-50"
                      >
                        <KeyRound className="w-3 h-3" />
                        <span>Password</span>
                      </button>
                      <button
                        onClick={() => openEdit(u)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-300 text-slate-700 hover:bg-slate-100"
                      >
                        <Edit2 className="w-3 h-3" />
                        <span>Edit</span>
                      </button>
                      <button
                        onClick={() => handleDelete(u)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded border border-rose-300 text-rose-700 hover:bg-rose-50"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Delete</span>
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full overflow-hidden">
            <div className="bg-[var(--color-sidebar)] text-white px-5 py-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold">
                {editing ? `Edit Account — @${editing.username}` : "Create Staff Account"}
              </h3>
              <button onClick={() => setModalOpen(false)}>✕</button>
            </div>
            <form onSubmit={handleSave} className="p-5 space-y-3 text-xs">
              {error && (
                <div className="p-2.5 rounded bg-rose-50 border border-rose-200 text-rose-800">
                  {error}
                </div>
              )}
              {!editing && (
                <div>
                  <label className="block font-semibold mb-1">Username *</label>
                  <input
                    type="text"
                    value={form.username}
                    onChange={(e) => setForm({ ...form, username: e.target.value })}
                    required
                    className="w-full px-3 py-2 border border-slate-300 rounded"
                  />
                </div>
              )}
              <div>
                <label className="block font-semibold mb-1">Full Name *</label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                  className="w-full px-3 py-2 border border-slate-300 rounded"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Email</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Role</label>
                  <select
                    value={form.role}
                    onChange={(e) => setForm({ ...form, role: e.target.value as "ADMIN" | "BPO" })}
                    className="w-full px-3 py-2 border border-slate-300 rounded bg-white"
                  >
                    <option value="BPO">BPO Employee</option>
                    <option value="ADMIN">Admin</option>
                  </select>
                </div>
                {editing && (
                  <div>
                    <label className="block font-semibold mb-1">Account Status</label>
                    <select
                      value={form.isActive ? "true" : "false"}
                      onChange={(e) => setForm({ ...form, isActive: e.target.value === "true" })}
                      className="w-full px-3 py-2 border border-slate-300 rounded bg-white"
                    >
                      <option value="true">Active</option>
                      <option value="false">Deactivated</option>
                    </select>
                  </div>
                )}
              </div>
              <div>
                <label className="block font-semibold mb-1">
                  {editing ? "New Password (leave blank to keep)" : "Password (min 8 chars) *"}
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    required={!editing}
                    className="w-full px-3 py-2 pr-9 border border-slate-300 rounded"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-600"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              {editing && form.password.length > 0 && (
                <div className="p-3 rounded bg-amber-50 border border-amber-200 space-y-2">
                  <div className="text-[11px] font-semibold text-amber-900">
                    Admin Verification Required
                  </div>
                  <p className="text-[11px] text-amber-800">
                    Employee&apos;s current password is not needed. Enter your Admin password to confirm.
                  </p>
                  <div className="relative">
                    <input
                      type={showAdminPassword ? "text" : "password"}
                      value={form.adminPassword}
                      onChange={(e) => setForm({ ...form, adminPassword: e.target.value })}
                      required
                      placeholder="Enter your Admin password"
                      className="w-full px-3 py-2 pr-9 bg-white border border-amber-300 rounded"
                    />
                    <button
                      type="button"
                      onClick={() => setShowAdminPassword((v) => !v)}
                      className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-600"
                    >
                      {showAdminPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              )}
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
                  {saving ? "Saving..." : "Save Account"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {pwTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full overflow-hidden">
            <div className="bg-[var(--color-sidebar)] text-white px-5 py-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold">
                Change Password — @{pwTarget.username}
              </h3>
              <button onClick={() => setPwTarget(null)}>✕</button>
            </div>
            <form onSubmit={handleResetUserPassword} className="p-5 space-y-3 text-xs">
              {pwError && (
                <div className="p-2.5 rounded bg-rose-50 border border-rose-200 text-rose-800">
                  {pwError}
                </div>
              )}
              <div className="p-2.5 rounded bg-amber-50 border border-amber-200 text-amber-900 text-[11px]">
                No current employee password is required. Verify your Admin password below to set a new password for <strong>{pwTarget.name}</strong>.
              </div>
              <div>
                <label className="block font-semibold mb-1">Verify Admin Password *</label>
                <div className="relative">
                  <input
                    type={showPwAdmin ? "text" : "password"}
                    value={pwForm.adminPassword}
                    onChange={(e) => setPwForm({ ...pwForm, adminPassword: e.target.value })}
                    required
                    placeholder="Enter your Admin password"
                    className="w-full px-3 py-2 pr-9 border border-slate-300 rounded"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPwAdmin((v) => !v)}
                    className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-600"
                  >
                    {showPwAdmin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1">New Password (min 8 chars) *</label>
                <div className="relative">
                  <input
                    type={showPwNew ? "text" : "password"}
                    value={pwForm.newPassword}
                    onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })}
                    required
                    minLength={8}
                    placeholder="Minimum 8 characters"
                    className="w-full px-3 py-2 pr-9 border border-slate-300 rounded"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPwNew((v) => !v)}
                    className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-600"
                  >
                    {showPwNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1">Confirm New Password *</label>
                <input
                  type={showPwNew ? "text" : "password"}
                  value={pwForm.confirmPassword}
                  onChange={(e) => setPwForm({ ...pwForm, confirmPassword: e.target.value })}
                  required
                  minLength={8}
                  placeholder="Re-enter new password"
                  className="w-full px-3 py-2 border border-slate-300 rounded"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setPwTarget(null)}
                  className="px-3 py-1.5 rounded bg-slate-100 text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={pwSaving}
                  className="px-4 py-1.5 rounded bg-[var(--color-sidebar)] text-white font-semibold disabled:opacity-50"
                >
                  {pwSaving ? "Updating..." : "Update Password"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
