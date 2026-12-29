"use client";

import React, { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { CheckCircle2 } from "lucide-react";

export default function SettingsPage() {
  const [companyName, setCompanyName] = useState("");
  const [currencySymbol, setCurrencySymbol] = useState("₹");
  const [sessionTtlHours, setSessionTtlHours] = useState("12");
  const [defaultPageSize, setDefaultPageSize] = useState("25");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    fetch("/api/settings")
      .then((r) => r.json())
      .then((json) => {
        const s = json.settings || {};
        if (s.companyName) setCompanyName(s.companyName);
        if (s.currencySymbol) setCurrencySymbol(s.currencySymbol);
        if (s.sessionTtlHours) setSessionTtlHours(s.sessionTtlHours);
        if (s.defaultPageSize) setDefaultPageSize(s.defaultPageSize);
      });
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyName,
          currencySymbol,
          sessionTtlHours: Number(sessionTtlHours),
          defaultPageSize: Number(defaultPageSize),
        }),
      });
      if (res.ok) setSaved(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell
      title="Application Settings"
      subtitle="Admin-only system configuration"
    >
      <form
        onSubmit={handleSave}
        className="max-w-xl panel-card p-6 space-y-4 text-xs"
      >
        {saved && (
          <div className="p-3 rounded-[var(--radius-control)] border border-[var(--color-money-positive)]/30 bg-[var(--color-page)] text-[var(--color-money-positive)] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            <span>Settings saved successfully.</span>
          </div>
        )}
        <div>
          <label className="block font-semibold mb-1 text-[var(--color-text)]">Agency / company name</label>
          <input
            type="text"
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            required
            className="input-control w-full px-3 py-2"
          />
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="block font-semibold mb-1 text-[var(--color-text)]">Currency symbol</label>
            <input
              type="text"
              value={currencySymbol}
              onChange={(e) => setCurrencySymbol(e.target.value)}
              required
              className="input-control w-full px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1 text-[var(--color-text)]">Session TTL (hours)</label>
            <input
              type="number"
              min={1}
              max={72}
              value={sessionTtlHours}
              onChange={(e) => setSessionTtlHours(e.target.value)}
              required
              className="input-control w-full px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1 text-[var(--color-text)]">Default page size</label>
            <input
              type="number"
              min={10}
              max={200}
              value={defaultPageSize}
              onChange={(e) => setDefaultPageSize(e.target.value)}
              required
              className="input-control w-full px-3 py-2"
            />
          </div>
        </div>
        <div className="pt-2">
          <button
            type="submit"
            disabled={saving}
            className="btn-primary px-4 py-2 font-semibold disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save settings"}
          </button>
        </div>
      </form>
    </AppShell>
  );
}
