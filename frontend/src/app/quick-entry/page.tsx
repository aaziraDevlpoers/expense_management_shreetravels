"use client";

import React from "react";
import { AppShell } from "@/components/AppShell";
import { QuickEntryForm } from "@/components/QuickEntryForm";

export default function QuickEntryPage() {
  return (
    <AppShell
      title="Drivers Entry"
      subtitle="Enter driver trip advances, expenses, and cash jama — updates Master Entries, Driver Ledger & Summary automatically"
    >
      <QuickEntryForm />
    </AppShell>
  );
}
