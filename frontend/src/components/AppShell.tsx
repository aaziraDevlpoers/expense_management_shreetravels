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
  Receipt,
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
  { href: "/quick-entry", label: "Drivers Entry", icon: PlusCircle },
  { href: "/car-entry", label: "Car Entry", icon: Car },
  { href: "/office-expenses", label: "Office Expenses", icon: Receipt },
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
let cachedAt = 0;
const AUTH_CACHE_TTL_MS = 30_000;

export function getCachedUser(): AuthUser | null {
  return cachedUser;
}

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
    const now = Date.now();
    if (cachedUser && now - cachedAt < AUTH_CACHE_TTL_MS) {
      setLoading(false);
      return;
    }

    fetch("/api/auth/me")
      .then(async (res) => {
        if (!res.ok) {
          cachedUser = null;
          cachedAt = 0;
          router.replace("/login");
          return;
        }
        const data = await res.json();
        cachedUser = data.user;
        cachedAt = Date.now();
        if (active) setUser(data.user);
      })
      .catch(() => {
        cachedUser = null;
        cachedAt = 0;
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
    cachedAt = 0;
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
      <div className="min-h-screen flex items-center justify-center bg-[var(--color-page)]">
        <div className="text-sm font-medium text-[var(--color-text-muted)]">
          Loading workspace...
        </div>
      </div>
    );
  }

  const visibleNav = NAV_ITEMS.filter((item) => !item.adminOnly || user.role === "ADMIN");

  return (
    <div className="min-h-screen flex bg-[var(--color-page)] text-[var(--color-text)]">
      {/* Sidebar */}
      <aside
        className={`no-print fixed inset-y-0 left-0 z-40 w-60 bg-[var(--color-sidebar)] text-[var(--color-sidebar-text)] flex flex-col transition-transform lg:static lg:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="h-14 px-4 flex items-center justify-between border-b border-white/10">
          <Link href="/dashboard" className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-[var(--radius-control)] bg-[var(--color-sidebar-active-bg)] border border-white/15 flex items-center justify-center font-bold text-sm text-white">
              DH
            </div>
            <div>
              <div className="text-sm font-semibold leading-tight text-white">Driver Hisob</div>
              <div className="text-[11px] text-[var(--color-sidebar-text)] opacity-80 leading-tight">
                Expense &amp; Audit
              </div>
            </div>
          </Link>
          <button
            className="lg:hidden p-1 text-[var(--color-sidebar-text)] hover:text-white"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation menu"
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
                className={`flex items-center gap-2.5 px-3 py-2 rounded-[var(--radius-control)] text-sm transition-colors border-l-[3px] ${
                  active
                    ? "bg-[var(--color-sidebar-active-bg)] border-l-[var(--color-sidebar-active-bar)] text-white font-medium"
                    : "border-l-transparent text-[var(--color-sidebar-text)] hover:bg-[var(--color-sidebar-active-bg)] hover:text-white"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/10 bg-black/15">
          <div className="flex items-center justify-between mb-2">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-white truncate">{user.name}</div>
              <div className="text-[11px] text-[var(--color-sidebar-text)] opacity-80 truncate">
                @{user.username}
              </div>
            </div>
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-[var(--color-sidebar-active-bg)] text-white border border-white/15">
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
                className="w-full flex items-center justify-center gap-2 px-3 py-1.5 rounded-[var(--radius-control)] bg-[var(--color-sidebar-active-bg)] hover:bg-white/15 text-xs font-medium text-white transition-colors"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>Change password</span>
              </button>
            )}
            <button
              onClick={handleLogout}
              className="w-full flex items-center justify-center gap-2 px-3 py-1.5 rounded-[var(--radius-control)] bg-[var(--color-sidebar-active-bg)] hover:bg-[var(--color-money-negative)] text-xs font-medium text-white transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="no-print h-14 bg-[var(--color-card)] border-b border-[var(--color-border)] px-4 lg:px-6 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              className="lg:hidden p-1.5 rounded-[var(--radius-control)] border border-[var(--color-border)] text-[var(--color-text)]"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base font-semibold text-[var(--color-text)] truncate">{title}</h1>
              {subtitle && (
                <p className="text-xs text-[var(--color-text-muted)] truncate">{subtitle}</p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {actions}
            <Link
              href="/quick-entry"
              className="btn-primary hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>Drivers entry</span>
            </Link>
            <Link
              href="/car-entry"
              className="btn-outlined hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium"
            >
              <Car className="w-3.5 h-3.5" />
              <span>Car entry</span>
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6 max-w-[1600px] w-full mx-auto">
          {children}
        </main>
      </div>

      {pwModalOpen && user.role === "ADMIN" && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="panel-card max-w-md w-full overflow-hidden">
            <div className="bg-[var(--color-sidebar)] text-white px-5 py-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold">Reset / Change password</h3>
              <button onClick={() => setPwModalOpen(false)}>✕</button>
            </div>
            <form onSubmit={handleChangePassword} className="p-5 space-y-3 text-xs">
              {pwError && (
                <div className="p-2.5 rounded-[var(--radius-control)] border border-[var(--color-money-negative)]/30 bg-[var(--color-page)] text-[var(--color-money-negative)]">
                  {pwError}
                </div>
              )}
              {pwSuccess && (
                <div className="p-2.5 rounded-[var(--radius-control)] border border-[var(--color-money-positive)]/30 bg-[var(--color-page)] text-[var(--color-money-positive)]">
                  {pwSuccess}
                </div>
              )}
              <div>
                <label className="block font-semibold mb-1">Current password *</label>
                <div className="relative">
                  <input
                    type={showCurPw ? "text" : "password"}
                    value={curPw}
                    onChange={(e) => setCurPw(e.target.value)}
                    required
                    className="input-control w-full px-3 py-2 pr-9"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurPw((v) => !v)}
                    className="absolute right-2.5 top-2 text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
                  >
                    {showCurPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1">New password (min 8 chars) *</label>
                <div className="relative">
                  <input
                    type={showNewPw ? "text" : "password"}
                    value={newPw}
                    onChange={(e) => setNewPw(e.target.value)}
                    required
                    minLength={8}
                    className="input-control w-full px-3 py-2 pr-9"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPw((v) => !v)}
                    className="absolute right-2.5 top-2 text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
                  >
                    {showNewPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1">Confirm new password *</label>
                <input
                  type={showNewPw ? "text" : "password"}
                  value={confPw}
                  onChange={(e) => setConfPw(e.target.value)}
                  required
                  minLength={8}
                  className="input-control w-full px-3 py-2"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-[var(--color-border)]">
                <button
                  type="button"
                  onClick={() => setPwModalOpen(false)}
                  className="btn-outlined px-3 py-1.5"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={pwSaving}
                  className="btn-primary px-4 py-1.5 font-semibold disabled:opacity-50"
                >
                  {pwSaving ? "Updating..." : "Update password"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
