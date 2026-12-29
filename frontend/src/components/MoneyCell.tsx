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

export function formatCurrency(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === "") return "₹0";
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num)) return "₹0";
  const absFormatted = new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: 2,
    minimumFractionDigits: num % 1 === 0 ? 0 : 2,
  }).format(Math.abs(num));
  return num < 0 ? `-₹${absFormatted}` : `₹${absFormatted}`;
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
  showCurrency = false,
  className = "",
}: {
  value: string | number | null | undefined;
  highlightSign?: boolean;
  showLabel?: boolean;
  showCurrency?: boolean;
  className?: string;
}) {
  const num = Number(value ?? 0);
  const formatted = showCurrency ? formatCurrency(num) : formatMoney(num);

  let colorStyle: React.CSSProperties = { color: "var(--color-text)" };
  let weightClass = "";
  if (highlightSign) {
    if (num > 0) {
      colorStyle = { color: "var(--color-money-positive)" };
      weightClass = "font-semibold";
    } else if (num < 0) {
      colorStyle = { color: "var(--color-money-negative)" };
      weightClass = "font-semibold";
    } else {
      colorStyle = { color: "var(--color-text-muted)" };
    }
  } else if (num < 0) {
    colorStyle = { color: "var(--color-money-negative)" };
  }

  const meaning = showLabel ? getBalanceMeaning(num) : null;

  return (
    <span
      style={colorStyle}
      className={`tabular-nums whitespace-nowrap ${weightClass} ${className}`}
    >
      {formatted}
      {meaning && (
        <span className="ml-1.5 text-[10px] font-medium opacity-85">
          ({meaning.label})
        </span>
      )}
    </span>
  );
}
