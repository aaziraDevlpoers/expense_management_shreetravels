"use client";

import React, { useState } from "react";
import { Check, Copy } from "lucide-react";
import { formatMoney } from "./MoneyCell";

export interface CopyableEntry {
  entryCode: string;
  date: string;
  driverName?: string;
  vehicleReg: string;
  tripDetails: string;
  offAdv: string;
  custAdv: string;
  startKm: string;
  fuel: string;
  tollParking: string;
  other: string;
  da: string;
  cashJama: string;
  tripBalance: string;
  runningBalance?: string;
  remark?: string | null;
}

function formatDateDDMMYYYY(isoDate: string): string {
  const parts = isoDate.slice(0, 10).split("-");
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return isoDate;
}

function formatPlainAmount(value: string | number): string {
  const num = typeof value === "number" ? value : Number(value || 0);
  if (!Number.isFinite(num)) return "0";
  const rounded = Math.round(num * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2);
}

export function formatEntryForClipboard(entry: CopyableEntry): string {
  const tripBal = Number(entry.tripBalance || 0);
  const hasRunning = entry.runningBalance !== undefined && entry.runningBalance !== null;
  const runBal = hasRunning ? Number(entry.runningBalance) : tripBal;
  const prevBal = hasRunning ? runBal - tripBal : 0;

  return [
    `DATE      - ${formatDateDDMMYYYY(entry.date)}`,
    `NAME      - ${entry.driverName || "—"}`,
    `PREV BAL  - ${formatPlainAmount(prevBal)}`,
    `OFF ADV   - ${formatPlainAmount(entry.offAdv)}`,
    `CUST ADV  - ${formatPlainAmount(entry.custAdv)}`,
    `FUEL      - ${formatPlainAmount(entry.fuel)}`,
    `TOLL /P   - ${formatPlainAmount(entry.tollParking)}`,
    `DA        - ${formatPlainAmount(entry.da)}`,
    `OTHER     - ${formatPlainAmount(entry.other)}`,
    `CASH JAMA - ${formatPlainAmount(entry.cashJama)}`,
    ``,
    `BALANCE   - ${formatPlainAmount(runBal)}`,
  ].join("\n");
}

export function CopyEntryButton({
  entry,
  showLabel = false,
}: {
  entry: CopyableEntry;
  showLabel?: boolean;
}) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    const text = formatEntryForClipboard(entry);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const el = document.createElement("textarea");
        el.value = text;
        el.style.position = "fixed";
        el.style.opacity = "0";
        document.body.appendChild(el);
        el.select();
        document.execCommand("copy");
        document.body.removeChild(el);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Ignore clipboard permission errors silently
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      title={copied ? "Copied!" : "Copy Entry"}
      aria-label="Copy Entry"
      className={`inline-flex items-center gap-1 p-1 rounded transition-colors ${
        copied
          ? "bg-emerald-100 text-emerald-700"
          : "hover:bg-slate-200 text-slate-700"
      }`}
    >
      {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
      {showLabel && (
        <span className="text-[11px] font-medium">{copied ? "Copied" : "Copy"}</span>
      )}
    </button>
  );
}
