"use client";

import React, { useState } from "react";
import { Database, Lock, ShieldCheck, UserPlus, LogIn } from "lucide-react";
import { SessionUser, loginLocalAccount, registerLocalAccount } from "@/lib/auth";

interface AuthScreenProps {
  defaultMode: "login" | "register";
  onAuthenticated: (user: SessionUser) => void;
}

export default function AuthScreen({ defaultMode, onAuthenticated }: AuthScreenProps) {
  const [mode, setMode] = useState<"login" | "register">(defaultMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (mode === "register") {
        if (password !== confirmPassword) {
          throw new Error("Passwords do not match.");
        }
        const user = await registerLocalAccount(name, email, password);
        onAuthenticated(user);
      } else {
        const user = await loginLocalAccount(email, password);
        onAuthenticated(user);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-slate-100 px-4 py-8">
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-xl sm:p-8">
        {/* Brand */}
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-600 text-lg font-black text-white shadow-sm">
            T
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <h1 className="text-xl font-extrabold tracking-tight text-slate-900">TempoFlow</h1>
              <span className="rounded-md bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-indigo-700">
                SQL
              </span>
            </div>
            <p className="text-xs text-slate-500">Offline Freelancer Workspace</p>
          </div>
        </div>

        {/* Toggle */}
        <div className="mb-5 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => {
              setMode("login");
              setError(null);
            }}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition ${
              mode === "login" ? "bg-white text-indigo-700 shadow-sm" : "text-slate-600"
            }`}
          >
            <LogIn className="h-3.5 w-3.5" />
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("register");
              setError(null);
            }}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition ${
              mode === "register" ? "bg-white text-indigo-700 shadow-sm" : "text-slate-600"
            }`}
          >
            <UserPlus className="h-3.5 w-3.5" />
            Create Account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === "register" && (
            <div>
              <label className="text-[11px] font-semibold uppercase text-slate-500">Full Name</label>
              <input
                required
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Alex Rivera"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
            </div>
          )}

          <div>
            <label className="text-[11px] font-semibold uppercase text-slate-500">
              Email or Username
            </label>
            <input
              required
              type="text"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          <div>
            <label className="text-[11px] font-semibold uppercase text-slate-500">Password</label>
            <input
              required
              type="password"
              autoComplete={mode === "register" ? "new-password" : "current-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          {mode === "register" && (
            <div>
              <label className="text-[11px] font-semibold uppercase text-slate-500">
                Confirm Password
              </label>
              <input
                required
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repeat password"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 py-3 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
          >
            <Lock className="h-4 w-4" />
            {busy
              ? "Please wait..."
              : mode === "register"
              ? "Create Empty Local Workspace"
              : "Unlock Workspace"}
          </button>
        </form>

        <div className="mt-5 space-y-1.5 rounded-xl border border-slate-100 bg-slate-50 p-3 text-[11px] text-slate-600">
          <p className="flex items-center gap-1.5 font-semibold text-slate-700">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
            100% Local &amp; Offline Authentication
          </p>
          <p className="flex items-start gap-1.5">
            <Database className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-500" />
            <span>
              Passwords are salted &amp; hashed (PBKDF2) locally. Each account gets its own isolated
              empty SQLite database stored only on this device.
            </span>
          </p>
        </div>
      </div>
    </div>
  );
}
