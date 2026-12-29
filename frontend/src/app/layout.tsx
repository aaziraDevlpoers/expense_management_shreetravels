import type { Metadata } from "next";
import { IBM_Plex_Sans } from "next/font/google";
import "../styles/globals.css";

const ibmPlexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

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
      <body className={`${ibmPlexSans.className} min-h-screen antialiased`}>
        {children}
      </body>
    </html>
  );
}
