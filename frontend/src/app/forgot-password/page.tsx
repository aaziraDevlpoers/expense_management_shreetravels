"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, User, ArrowLeft } from "lucide-react";

export default function ForgotPasswordPage() {
  const [identifier, setIdentifier] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [devToken, setDevToken] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setDevToken(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Request failed");
        return;
      }
      setMessage(data.message);
      if (data.devResetToken) setDevToken(data.devResetToken);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#1b2e55] via-[#234675] to-[#132240] p-4">
      <div className="w-full max-w-md bg-white rounded-xl shadow-2xl border border-slate-200 overflow-hidden">
        <div className="bg-[#1e325c] px-6 py-5 text-white">
          <h1 className="text-lg font-bold">Forgot Password</h1>
          <p className="text-xs text-slate-300 mt-0.5">
            Request a password reset for your Driver Hisob account
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="flex items-start gap-2 p-3 rounded-md bg-rose-50 border border-rose-200 text-rose-800 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {message && (
            <div className="space-y-2 p-3 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">
              <div className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{message}</span>
              </div>
              {devToken && (
                <div className="mt-2 p-2 bg-white rounded border border-emerald-300 text-[11px] break-all">
                  <div className="font-semibold text-slate-700 mb-1">
                    Development Reset Token (valid 15 mins):
                  </div>
                  <code className="text-slate-900 select-all">{devToken}</code>
                </div>
              )}
              <div className="pt-1">
                <Link
                  href={devToken ? `/reset-password?token=${encodeURIComponent(devToken)}` : "/reset-password"}
                  className="inline-block font-semibold text-[#234675] underline"
                >
                  Proceed to Reset Password →
                </Link>
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Username or Email
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                required
                placeholder="Enter your username or email"
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#234675]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 bg-[#234675] hover:bg-[#1a355a] disabled:opacity-50 text-white text-sm font-semibold rounded-md transition-colors"
          >
            {loading ? "Submitting..." : "Request Password Reset"}
          </button>

          <div className="flex items-center justify-between text-xs pt-2">
            <Link
              href="/login"
              className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-900"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Sign In</span>
            </Link>
            <Link href="/reset-password" className="text-[#234675] hover:underline font-medium">
              Have a reset token?
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}
