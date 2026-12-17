import type { Metadata } from "next";
import "../styles/globals.css";

export const metadata: Metadata = {
  title: "Driver Hisob — Expense Tracking & Audit Management",
  description:
    "Centralized web-based Driver Expense Tracking, Ledger & Audit Management System for travel agencies.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
