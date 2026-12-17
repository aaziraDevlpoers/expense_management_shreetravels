"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  PlusCircle,
  Users,
  FileSpreadsheet,
  Table2,
  ListChecks,
  BarChart3,
  Car,
  UserCog,
  Upload,
  ShieldCheck,
  Settings,
  LogOut,
  Menu,
  X,
  KeyRound,
  Eye,
  EyeOff,
} from "lucide-react";

export interface AuthUser {
  id: string;
  username: string;
  email: string | null;
  name: string;
  role: "ADMIN" | "BPO";
}

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  adminOnly?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/quick-entry", label: "Quick Entry", icon: PlusCircle },
  { href: "/drivers", label: "Drivers & Ledgers", icon: Users },
  { href: "/master-entries", label: "Master Entries", icon: FileSpreadsheet },
  { href: "/summary", label: "Driver Summary", icon: Table2 },
  { href: "/lists", label: "Lists", icon: ListChecks },
  { href: "/reports", label: "Reports", icon: BarChart3 },
  { href: "/vehicles", label: "Vehicles", icon: Car, adminOnly: true },
  { href: "/staff", label: "BPO Staff", icon: UserCog, adminOnly: true },
  { href: "/import", label: "Excel Import", icon: Upload, adminOnly: true },
  { href: "/audit", label: "Audit Logs", icon: ShieldCheck, adminOnly: true },
  { href: "/settings", label: "Settings", icon: Settings, adminOnly: true },
];

let cachedUser: AuthUser | null = null;

export function AppShell({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(cachedUser);
  const [loading, setLoading] = useState(!cachedUser);
  const [mobileOpen, setMobileOpen] = useState(false);

  // Change Password Modal
  const [pwModalOpen, setPwModalOpen] = useState(false);
  const [curPw, setCurPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confPw, setConfPw] = useState("");
  const [showCurPw, setShowCurPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwSuccess, setPwSuccess] = useState<string | null>(null);
  const [pwSaving, setPwSaving] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/me")
      .then(async (res) => {
        if (!res.ok) {
          cachedUser = null;
          router.replace("/login");
          return;
        }
        const data = await res.json();
        cachedUser = data.user;
        if (active) setUser(data.user);
      })
      .catch(() => {
        cachedUser = null;
        router.replace("/login");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [router]);

  async function handleLogout() {
    cachedUser = null;
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwError(null);
    setPwSuccess(null);
    if (newPw !== confPw) {
      setPwError("New passwords do not match.");
      return;
    }
    setPwSaving(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword: curPw, newPassword: newPw }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPwError(data.error || "Failed to update password");
        return;
      }
      setPwSuccess("Password updated successfully.");
      setCurPw("");
      setNewPw("");
      setConfPw("");
      setTimeout(() => setPwModalOpen(false), 1200);
    } finally {
      setPwSaving(false);
    }
  }

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f4f6fa]">
        <div className="text-sm font-medium text-slate-600">Loading workspace...</div>
      </div>
    );
  }

  const visibleNav = NAV_ITEMS.filter((item) => !item.adminOnly || user.role === "ADMIN");

  return (
    <div className="min-h-screen flex bg-[#f4f6fa]">
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-60 bg-[#1e325c] text-slate-100 flex flex-col transition-transform lg:static lg:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="h-14 px-4 flex items-center justify-between border-b border-white/10">
          <Link href="/dashboard" className="flex items-center gap-2">
            <div className="w-8 h-8 rounded bg-white/15 flex items-center justify-center font-bold text-sm">
              DH
            </div>
            <div>
              <div className="text-sm font-semibold leading-tight">Driver Hisob</div>
              <div className="text-[11px] text-slate-300 leading-tight">Expense & Audit</div>
            </div>
          </Link>
          <button
            className="lg:hidden p-1 text-slate-300 hover:text-white"
            onClick={() => setMobileOpen(false)}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto py-3 px-2.5 space-y-0.5">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href ||
              (item.href !== "/dashboard" && pathname.startsWith(item.href + "/"));
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-md text-sm transition-colors ${
                  active
                    ? "bg-white/15 text-white font-medium"
                    : "text-slate-200/85 hover:bg-white/10 hover:text-white"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/10 bg-[#18284a]">
          <div className="flex items-center justify-between mb-2">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-white truncate">{user.name}</div>
              <div className="text-[11px] text-slate-300 truncate">@{user.username}</div>
            </div>
            <span
              className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                user.role === "ADMIN"
                  ? "bg-amber-400/20 text-amber-200 border border-amber-300/30"
                  : "bg-sky-400/20 text-sky-200 border border-sky-300/30"
              }`}
            >
              {user.role}
            </span>
          </div>
          <div className="space-y-1.5">
            {user.role === "ADMIN" && (
              <button
                onClick={() => {
                  setPwError(null);
                  setPwSuccess(null);
                  setPwModalOpen(true);
                }}
                className="w-full flex items-center justify-center gap-2 px-3 py-1.5 rounded bg-white/10 hover:bg-white/20 text-xs font-medium text-white transition-colors"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>Change Password</span>
              </button>
            )}
            <button
              onClick={handleLogout}
              className="w-full flex items-center justify-center gap-2 px-3 py-1.5 rounded bg-white/10 hover:bg-rose-600/80 text-xs font-medium text-white transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-14 bg-white border-b border-slate-200 px-4 lg:px-6 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              className="lg:hidden p-1.5 rounded border border-slate-200 text-slate-700"
              onClick={() => setMobileOpen(true)}
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base font-semibold text-slate-900 truncate">{title}</h1>
              {subtitle && (
                <p className="text-xs text-slate-500 truncate">{subtitle}</p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {actions}
            <Link
              href="/quick-entry"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#234675] hover:bg-[#1b365c] text-white text-xs font-medium transition-colors"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>Quick Entry</span>
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6 max-w-[1600px] w-full mx-auto">
          {children}
        </main>
      </div>

      {pwModalOpen && user.role === "ADMIN" && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full overflow-hidden">
            <div className="bg-[#234675] text-white px-5 py-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold">Reset / Change Password</h3>
              <button onClick={() => setPwModalOpen(false)}>✕</button>
            </div>
            <form onSubmit={handleChangePassword} className="p-5 space-y-3 text-xs">
              {pwError && (
                <div className="p-2.5 rounded bg-rose-50 border border-rose-200 text-rose-800">
                  {pwError}
                </div>
              )}
              {pwSuccess && (
                <div className="p-2.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800">
                  {pwSuccess}
                </div>
              )}
              <div>
                <label className="block font-semibold mb-1">Current Password *</label>
                <div className="relative">
                  <input
                    type={showCurPw ? "text" : "password"}
                    value={curPw}
                    onChange={(e) => setCurPw(e.target.value)}
                    required
                    className="w-full px-3 py-2 pr-9 border border-slate-300 rounded"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurPw((v) => !v)}
                    className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-600"
                  >
                    {showCurPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1">New Password (min 8 chars) *</label>
                <div className="relative">
                  <input
                    type={showNewPw ? "text" : "password"}
                    value={newPw}
                    onChange={(e) => setNewPw(e.target.value)}
                    required
                    minLength={8}
                    className="w-full px-3 py-2 pr-9 border border-slate-300 rounded"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPw((v) => !v)}
                    className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-600"
                  >
                    {showNewPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1">Confirm New Password *</label>
                <input
                  type={showNewPw ? "text" : "password"}
                  value={confPw}
                  onChange={(e) => setConfPw(e.target.value)}
                  required
                  minLength={8}
                  className="w-full px-3 py-2 border border-slate-300 rounded"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setPwModalOpen(false)}
                  className="px-3 py-1.5 rounded bg-slate-100 text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={pwSaving}
                  className="px-4 py-1.5 rounded bg-[#234675] text-white font-semibold disabled:opacity-50"
                >
                  {pwSaving ? "Updating..." : "Update Password"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
