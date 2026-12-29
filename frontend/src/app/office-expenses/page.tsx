"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { formatCurrency, MoneyCell } from "@/components/MoneyCell";
import { Edit2, Plus, RotateCcw, Save, Search, Trash2 } from "lucide-react";

type OfficeCategory =
  | "MAINTENANCE"
  | "PAPERS"
  | "RENT_BILLS"
  | "OPERATING_PAY"
  | "SALARY"
  | "LOAN_EMI"
  | "OUTSIDE_CAR_SALE"
  | "OTHER";

const CATEGORY_LABELS: Record<OfficeCategory, string> = {
  MAINTENANCE: "All Cars Maintenance",
  PAPERS: "All Cars Papers & Insurance",
  RENT_BILLS: "Rent & Bills (Office / Light / Mobile / Food)",
  OPERATING_PAY: "Monthly Operating Pay",
  SALARY: "Employee Salary",
  LOAN_EMI: "Loan / EMI",
  OUTSIDE_CAR_SALE: "Outside Car Sale / Commission",
  OTHER: "Other Office Expense",
};

const CAR_LINKED_CATEGORIES: OfficeCategory[] = [
  "MAINTENANCE",
  "PAPERS",
  "OPERATING_PAY",
  "LOAN_EMI",
];

interface VehicleOption {
  id: string;
  registrationNumber: string;
  vehicleType: string;
}

interface OfficeExpenseRow {
  id: string;
  entryCode: string;
  category: OfficeCategory;
  date: string;
  vehicleId: string | null;
  vehicle: { id: string; registrationNumber: string; vehicleType: string } | null;
  title: string;
  details: string;
  paymentMode: string;
  amount: string;
  extraData: Record<string, unknown> | null;
}

export default function OfficeExpensesPage() {
  const today = new Date().toISOString().slice(0, 10);

  const [expenses, setExpenses] = useState<OfficeExpenseRow[]>([]);
  const [totalAmount, setTotalAmount] = useState("0");
  const [vehicles, setVehicles] = useState<VehicleOption[]>([]);
  const [loading, setLoading] = useState(true);

  const [filterCat, setFilterCat] = useState("ALL");
  const [filterMonth, setFilterMonth] = useState("");
  const [search, setSearch] = useState("");

  // Form
  const [editingId, setEditingId] = useState<string | null>(null);
  const [category, setCategory] = useState<OfficeCategory>("RENT_BILLS");
  const [date, setDate] = useState(today);
  const [vehicleId, setVehicleId] = useState("");
  const [title, setTitle] = useState("");
  const [details, setDetails] = useState("");
  const [paymentMode, setPaymentMode] = useState("Online");
  const [amount, setAmount] = useState("0");

  // Extra category-specific fields
  const [expDate, setExpDate] = useState("");
  const [basic, setBasic] = useState("");
  const [da, setDa] = useState("");
  const [workingDays, setWorkingDays] = useState("");
  const [loanAmount, setLoanAmount] = useState("");
  const [balanceLoan, setBalanceLoan] = useState("");
  const [emiDate, setEmiDate] = useState("");

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/vehicles?status=ACTIVE")
      .then((r) => r.json())
      .then((d) => setVehicles(d.vehicles || []))
      .catch(() => {});
  }, []);

  const loadExpenses = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (filterCat !== "ALL") qs.set("category", filterCat);
      if (filterMonth) qs.set("month", filterMonth);
      if (search.trim()) qs.set("search", search.trim());
      const res = await fetch(`/api/office-expenses?${qs.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setExpenses(data.expenses || []);
        setTotalAmount(data.totalAmount || "0");
      }
    } finally {
      setLoading(false);
    }
  }, [filterCat, filterMonth, search]);

  useEffect(() => {
    loadExpenses();
  }, [loadExpenses]);

  function resetForm() {
    setEditingId(null);
    setDate(today);
    setVehicleId("");
    setTitle("");
    setDetails("");
    setPaymentMode("Online");
    setAmount("0");
    setExpDate("");
    setBasic("");
    setDa("");
    setWorkingDays("");
    setLoanAmount("");
    setBalanceLoan("");
    setEmiDate("");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    setError(null);
    setSuccess(null);

    const extraData: Record<string, unknown> = {};
    if (category === "PAPERS" && expDate) extraData.expDate = expDate;
    if (category === "SALARY") {
      if (basic) extraData.basic = Number(basic);
      if (da) extraData.da = Number(da);
      if (workingDays) extraData.workingDays = Number(workingDays);
    }
    if (category === "LOAN_EMI") {
      if (loanAmount) extraData.loanAmount = Number(loanAmount);
      if (balanceLoan) extraData.balanceLoan = Number(balanceLoan);
      if (emiDate) extraData.emiDate = emiDate;
    }

    setSaving(true);
    try {
      const url = editingId ? `/api/office-expenses/${editingId}` : "/api/office-expenses";
      const method = editingId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category,
          date,
          vehicleId: CAR_LINKED_CATEGORIES.includes(category) ? vehicleId || null : null,
          title,
          details,
          paymentMode,
          amount,
          extraData,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to save office expense.");
        return;
      }
      setSuccess(
        editingId
          ? `Updated ${json.expense.entryCode}.`
          : `Saved ${json.expense.entryCode} successfully.`
      );
      resetForm();
      await loadExpenses();
    } finally {
      setSaving(false);
    }
  }

  function startEdit(row: OfficeExpenseRow) {
    setEditingId(row.id);
    setCategory(row.category);
    setDate(row.date);
    setVehicleId(row.vehicleId || "");
    setTitle(row.title);
    setDetails(row.details || "");
    setPaymentMode(row.paymentMode || "Online");
    setAmount(row.amount);
    const ex = row.extraData || {};
    setExpDate(String(ex.expDate || ""));
    setBasic(ex.basic !== undefined ? String(ex.basic) : "");
    setDa(ex.da !== undefined ? String(ex.da) : "");
    setWorkingDays(ex.workingDays !== undefined ? String(ex.workingDays) : "");
    setLoanAmount(ex.loanAmount !== undefined ? String(ex.loanAmount) : "");
    setBalanceLoan(ex.balanceLoan !== undefined ? String(ex.balanceLoan) : "");
    setEmiDate(String(ex.emiDate || ""));
    setError(null);
    setSuccess(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleDelete(row: OfficeExpenseRow) {
    if (!window.confirm(`Delete ${row.entryCode} (${row.title})?`)) return;
    const res = await fetch(`/api/office-expenses/${row.id}`, { method: "DELETE" });
    if (res.ok) {
      if (editingId === row.id) resetForm();
      await loadExpenses();
    }
  }

  const showVehicle = CAR_LINKED_CATEGORIES.includes(category);

  return (
    <AppShell
      title="Office Expenses"
      subtitle="Record Maintenance, Car Papers, Rent & Bills, Operating Pay, Salaries, Loans/EMI & Outside Car Sales"
    >
      <div className="space-y-5">
        <form
          onSubmit={handleSubmit}
          className="panel-card overflow-hidden"
        >
          <div className="px-5 py-3.5 border-b border-[var(--color-border)] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-[var(--radius-control)] bg-[var(--color-primary)] text-white flex items-center justify-center">
                <Plus className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-[var(--color-text)]">
                  {editingId ? "Edit office expense" : "Add office expense / company entry"}
                </h2>
                <p className="text-[11px] text-[var(--color-text-muted)]">
                  All entries automatically populate the 9-section Company Monthly Report &amp; Particular Car Sheet
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={resetForm}
              className="btn-outlined inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{editingId ? "Cancel" : "Reset"}</span>
            </button>
          </div>

          <div className="p-5 space-y-4">
            {error && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs">
                {error}
              </div>
            )}
            {success && (
              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">
                {success}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-4 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Category <span className="text-rose-600">*</span>
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as OfficeCategory)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Date <span className="text-rose-600">*</span>
                </label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              {showVehicle && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Vehicle (Optional)
                  </label>
                  <select
                    value={vehicleId}
                    onChange={(e) => setVehicleId(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="">All / General</option>
                    {vehicles.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.registrationNumber} ({v.vehicleType})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {category === "SALARY"
                    ? "Employee Name *"
                    : category === "LOAN_EMI"
                      ? "Bank / Finance Name *"
                      : "Title / Item Name *"}
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={
                    category === "RENT_BILLS"
                      ? "e.g. Office Rent / Light Bill"
                      : category === "SALARY"
                        ? "e.g. Bharat Mahajan"
                        : category === "LOAN_EMI"
                          ? "e.g. AU Finance"
                          : "e.g. Car Service / Insurance"
                  }
                  required
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Amount / Paid (₹) <span className="text-rose-600">*</span>
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  onFocus={(e) => e.target.select()}
                  required
                  className="w-full px-3 py-2 text-sm tabular-nums border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Payment Mode
                </label>
                <select
                  value={paymentMode}
                  onChange={(e) => setPaymentMode(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="Online">Online / UPI</option>
                  <option value="Cash">Cash</option>
                  <option value="Bank">Bank Transfer</option>
                  <option value="Auto Debit">Auto Debit (EMI)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Work Details / Notes
                </label>
                <input
                  type="text"
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  placeholder="Additional details or notes"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            {/* Category-specific fields */}
            {category === "PAPERS" && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Expiry Date
                  </label>
                  <input
                    type="date"
                    value={expDate}
                    onChange={(e) => setExpDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  />
                </div>
              </div>
            )}

            {category === "SALARY" && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Basic Salary (₹)
                  </label>
                  <input
                    type="number"
                    value={basic}
                    onChange={(e) => setBasic(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    DA (₹)
                  </label>
                  <input
                    type="number"
                    value={da}
                    onChange={(e) => setDa(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Working Days
                  </label>
                  <input
                    type="number"
                    value={workingDays}
                    onChange={(e) => setWorkingDays(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  />
                </div>
              </div>
            )}

            {category === "LOAN_EMI" && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Total Loan Amount (₹)
                  </label>
                  <input
                    type="number"
                    value={loanAmount}
                    onChange={(e) => setLoanAmount(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Balance Loan Amount (₹)
                  </label>
                  <input
                    type="number"
                    value={balanceLoan}
                    onChange={(e) => setBalanceLoan(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    EMI Day of Month
                  </label>
                  <input
                    type="text"
                    value={emiDate}
                    onChange={(e) => setEmiDate(e.target.value)}
                    placeholder="e.g. 9"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  />
                </div>
              </div>
            )}

            <div className="flex justify-end pt-2 border-t border-[var(--color-border)]">
              <button
                type="submit"
                disabled={saving}
                className="btn-primary inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{saving ? "Saving..." : editingId ? "Update expense" : "Save expense"}</span>
              </button>
            </div>
          </div>
        </form>

        {/* Expenses List */}
        <div className="panel-card overflow-clip">
          <div className="px-5 py-3.5 border-b border-[var(--color-border)] flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-[var(--color-text)]">
                Recorded office expenses ({expenses.length})
              </h3>
              <p className="text-[11px] text-[var(--color-text-muted)]">
                Filtered total: <strong className="text-[var(--color-text)] tabular-nums">{formatCurrency(totalAmount)}</strong>
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[var(--color-text-muted)] absolute left-2.5 top-2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search title or details..."
                  className="input-control pl-8 pr-3 py-1.5"
                />
              </div>
              <select
                value={filterCat}
                onChange={(e) => setFilterCat(e.target.value)}
                className="input-control px-2.5 py-1.5"
              >
                <option value="ALL">All categories</option>
                {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
              <input
                type="month"
                value={filterMonth}
                onChange={(e) => setFilterMonth(e.target.value)}
                className="input-control px-2.5 py-1.5"
              />
            </div>
          </div>

          <div>
            <table className="w-full text-[11px] table-light sticky-page-table">
              <thead>
                <tr>
                  <th className="px-2 py-2 text-left">Code</th>
                  <th className="px-2 py-2 text-left">Date</th>
                  <th className="px-2 py-2 text-left">Category</th>
                  <th className="px-2 py-2 text-left">Car</th>
                  <th className="px-2 py-2 text-left">Title / name</th>
                  <th className="px-2 py-2 text-left">Details</th>
                  <th className="px-2 py-2 text-left">Mode</th>
                  <th className="px-2 py-2 text-right">Amount</th>
                  <th className="px-2 py-2 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)]">
                {loading ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-8 text-center text-[var(--color-text-muted)]">
                      Loading office expenses...
                    </td>
                  </tr>
                ) : expenses.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-8 text-center text-[var(--color-text-muted)]">
                      No office expenses recorded for the selected filters.
                    </td>
                  </tr>
                ) : (
                  expenses.map((e) => (
                    <tr key={e.id}>
                      <td className="px-2 py-2 font-mono text-[var(--color-text-muted)]">{e.entryCode}</td>
                      <td className="px-2 py-2 whitespace-nowrap">{e.date}</td>
                      <td className="px-2 py-2">
                        <span className="px-1.5 py-0.5 rounded bg-[var(--color-page)] border border-[var(--color-border)] text-[var(--color-text)] font-medium text-[10px]">
                          {e.category.replace(/_/g, " ")}
                        </span>
                      </td>
                      <td className="px-2 py-2">{e.vehicle?.registrationNumber || "—"}</td>
                      <td className="px-2 py-2 font-semibold text-[var(--color-text)]">{e.title}</td>
                      <td className="px-2 py-2 text-[var(--color-text-muted)] break-words">{e.details || "—"}</td>
                      <td className="px-2 py-2">{e.paymentMode || "—"}</td>
                      <td className="px-2 py-2 text-right font-semibold">
                        <MoneyCell value={e.amount} showCurrency />
                      </td>
                      <td className="px-2 py-2 text-center whitespace-nowrap space-x-1">
                        <button
                          type="button"
                          onClick={() => startEdit(e)}
                          title="Edit"
                          className="p-1 rounded hover:bg-[var(--color-page)] text-[var(--color-text)]"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(e)}
                          title="Delete"
                          className="p-1 rounded hover:bg-[var(--color-page)] text-[var(--color-money-negative)]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
