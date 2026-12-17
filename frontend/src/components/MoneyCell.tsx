"use client";

import React from "react";

export function formatMoney(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === "") return "0";
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num)) return "0";
  return new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: 2,
    minimumFractionDigits: num % 1 === 0 ? 0 : 2,
  }).format(num);
}

export function getBalanceMeaning(value: string | number | null | undefined): {
  label: string;
  tone: "receivable" | "payable" | "settled";
} {
  const num = Number(value ?? 0);
  if (num > 0) return { label: "Driver owes us", tone: "receivable" };
  if (num < 0) return { label: "We owe driver", tone: "payable" };
  return { label: "Settled", tone: "settled" };
}

export function MoneyCell({
  value,
  highlightSign = false,
  showLabel = false,
  className = "",
}: {
  value: string | number | null | undefined;
  highlightSign?: boolean;
  showLabel?: boolean;
  className?: string;
}) {
  const num = Number(value ?? 0);
  const formatted = formatMoney(num);
  let colorClass = "text-slate-800";
  if (highlightSign) {
    if (num > 0) colorClass = "text-emerald-700 font-semibold";
    else if (num < 0) colorClass = "text-rose-700 font-semibold";
    else colorClass = "text-slate-500";
  } else if (num < 0) {
    colorClass = "text-rose-700";
  }

  const meaning = showLabel ? getBalanceMeaning(num) : null;

  return (
    <span className={`tabular-nums whitespace-nowrap ${colorClass} ${className}`}>
      {formatted}
      {meaning && (
        <span className="ml-1.5 text-[10px] font-medium opacity-80">
          ({meaning.label})
        </span>
      )}
    </span>
  );
}
