"use client";

import { useEffect, useState } from "react";
import {
  Activity,
  ArrowLeft,
  BarChart3,
  Clock,
  Coins,
  FileText,
  History,
  KeyRound,
  LogOut,
  RefreshCw,
  Search,
  ShieldCheck,
  User,
  Zap,
} from "lucide-react";
import { BACKEND_URL } from "../utils/backendUrl";

export default function SettingsAnalyticsView({
  email,
  fullName,
  isConnected = false,
  onBack,
  onOpenAudit,
  onOpenAiSettings,
  onBackToLanding,
  onSignOut,
}) {
  const [audits, setAudits] = useState([]);
  const [tokenStats, setTokenStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState("");

  const fetchAnalytics = async () => {
    setLoading(true);
    setError(null);
    try {
      const token =
        typeof window !== "undefined"
          ? sessionStorage.getItem("ai_drive_user_token")
          : null;
      if (!token) {
        throw new Error("Please sign in to view your Settings & Analytics.");
      }
      const res = await fetch(`${BACKEND_URL}/api/admin/user-audit`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.detail || "Failed to load your analytics.");
      }
      setAudits(data.audits || []);
      setTokenStats(data.token_stats || null);
    } catch (err) {
      setError(err.message || "Could not load analytics.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalytics();
  }, []);

  const filteredAudits = audits.filter((a) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      (a.query || "").toLowerCase().includes(q) ||
      (a.responding_file_name || "").toLowerCase().includes(q) ||
      (a.identified_files || []).some((f) => f.toLowerCase().includes(q))
    );
  });

  const assignedTokens = Number(tokenStats?.assigned_tokens || 0);
  const consumedTokens = Number(tokenStats?.tokens_consumed || 0);
  const remainingTokens = Number(tokenStats?.tokens_left || 0);
  const isExpired = Boolean(tokenStats?.is_expired);

  const greetingName = fullName || email?.split("@")[0] || "User";
  const initials = greetingName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  return (
    <div className="flex min-h-screen flex-col bg-[#f6f6f4] text-slate-900">
      {/* Top Header */}
      <header className="sticky top-0 z-40 w-full border-b border-slate-200/80 bg-white/95 px-4 py-2.5 backdrop-blur-md lg:px-6">
        <div className="flex w-full flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#bd1e1e] text-white">
              <ShieldCheck size={17} />
            </div>
            <span className="font-heading text-base font-bold text-slate-900">
              AI Drive Assistant
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 font-mono text-[11px] font-medium text-emerald-800">
              <ShieldCheck size={12} />
              SECURE
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-[11px] font-medium ${
                isConnected
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-amber-100 text-amber-800"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                  isConnected ? "bg-emerald-600" : "bg-amber-600"
                }`}
              />
              {isConnected ? "Drive Connected" : "Drive Disconnected"}
            </span>
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-100"
              >
                <ArrowLeft size={14} />
                <span>Back to User Portal</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Workspace Body */}
      <main className="flex w-full flex-1 flex-col gap-4 px-4 py-4 lg:flex-row lg:gap-5 lg:px-6">
        {/* Unified Full-Height Left Rail */}
        <aside
          aria-label="Settings Navigation and Account"
          className="flex w-full shrink-0 flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs lg:w-64"
        >
          <div className="flex flex-col divide-y divide-slate-200/80">
            <nav aria-label="Settings navigation" className="flex flex-col gap-1.5 p-4">
              <span className="px-2 pb-1 text-[11px] font-semibold text-slate-500">
                Workspace
              </span>
              <button
                type="button"
                onClick={onBack}
                className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
              >
                <User size={15} />
                <span>User Portal</span>
              </button>
              <div
                aria-current="page"
                className="flex items-center gap-2.5 rounded-lg bg-rose-50 px-2.5 py-2 text-xs font-semibold text-[#9f1919]"
              >
                <BarChart3 size={15} />
                <span>Settings &amp; Analytics</span>
              </div>
              {onOpenAudit && (
                <button
                  type="button"
                  onClick={onOpenAudit}
                  className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
                >
                  <ShieldCheck size={15} />
                  <span>Security Audit</span>
                </button>
              )}
              {onOpenAiSettings && (
                <button
                  type="button"
                  onClick={onOpenAiSettings}
                  className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
                >
                  <KeyRound size={15} />
                  <span>AI Provider Settings</span>
                </button>
              )}
            </nav>

            <nav aria-label="Portal navigation" className="flex flex-col gap-1.5 p-4">
              <span className="px-2 pb-1 text-[11px] font-semibold text-slate-500">
                Portals
              </span>
              {onBackToLanding && (
                <button
                  type="button"
                  onClick={onBackToLanding}
                  className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
                >
                  <ArrowLeft size={15} />
                  <span>Main Page</span>
                </button>
              )}
            </nav>
          </div>

          <div className="flex flex-col gap-3 border-t border-slate-200/80 bg-slate-50/50 p-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-700 text-xs font-semibold text-white">
                {initials || "U"}
              </div>
              <div className="flex min-w-0 flex-col">
                <span className="truncate text-xs font-semibold text-slate-900">
                  {greetingName}
                </span>
                <span className="truncate font-mono text-[11px] text-slate-500">
                  {email}
                </span>
              </div>
            </div>
            {onSignOut && (
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-1.5 text-xs font-semibold text-[#bd1e1e] transition-colors hover:bg-rose-50"
              >
                <LogOut size={14} />
                <span>Sign Out</span>
              </button>
            )}
          </div>
        </aside>

        <section aria-label="Settings and Analytics" className="flex flex-1 min-w-0 flex-col gap-5">
      {/* Page Header Card */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs sm:flex-row sm:items-center">
        <div className="flex items-start gap-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#bd1e1e] text-white shadow-xs">
            <BarChart3 size={21} />
          </div>
          <div className="flex flex-col gap-1">
            <h1 className="font-heading text-xl font-bold text-slate-900">
              Settings &amp; Analytics
            </h1>
            <p className="text-sm text-slate-500">
              Personal token usage, quota status, and query audit for {fullName || email}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={fetchAnalytics}
          disabled={loading}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-50"
        >
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
          <span>Refresh</span>
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          {error}
        </div>
      )}

      {/* 4-Column KPI Metrics Row */}
      <div className="grid grid-cols-1 items-stretch gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="flex h-full min-w-0 flex-col justify-between gap-2.5 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-500">Assigned Quota</span>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-[#bd1e1e]">
              <Coins size={15} />
            </span>
          </div>
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span className="font-heading text-xl font-bold tabular-nums text-slate-900">
              {assignedTokens.toLocaleString()}
            </span>
            <span className="text-xs text-slate-500">tokens</span>
          </div>
          <span className="text-xs text-slate-500">Allocated account limit</span>
        </div>

        <div className="flex h-full min-w-0 flex-col justify-between gap-2.5 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-500">Tokens Consumed</span>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
              <Activity size={15} />
            </span>
          </div>
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span className="font-heading text-xl font-bold tabular-nums text-slate-900">
              {consumedTokens.toLocaleString()}
            </span>
            <span className="text-xs text-slate-500">used</span>
          </div>
          <span className="text-xs text-slate-500">Prompt &amp; completion total</span>
        </div>

        <div className="flex h-full min-w-0 flex-col justify-between gap-2.5 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-500">Tokens Remaining</span>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
              <ShieldCheck size={15} />
            </span>
          </div>
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span className="font-heading text-xl font-bold tabular-nums text-emerald-700">
              {remainingTokens.toLocaleString()}
            </span>
            <span className="text-xs text-slate-500">available</span>
          </div>
          <span className="text-xs text-slate-500">Available for queries</span>
        </div>

        <div className="flex h-full min-w-0 flex-col justify-between gap-2.5 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-500">Subscription Status</span>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
              <Clock size={15} />
            </span>
          </div>
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <span className="font-heading text-xl font-bold text-slate-900">
              {isExpired ? "Expired" : "Active"}
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-medium ${
                isExpired
                  ? "bg-rose-50 text-rose-700"
                  : "bg-emerald-50 text-emerald-700"
              }`}
            >
              {isExpired ? "Renewal Needed" : "Verified"}
            </span>
          </div>
          <span className="text-xs text-slate-500">Standard Google Workspace</span>
        </div>
      </div>

      {/* Query & Document Audit Card */}
      <div className="flex flex-1 flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <h2 className="font-heading text-base font-bold text-slate-900">
              Your Query &amp; Document Audit
            </h2>
            <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 font-mono text-xs font-medium tabular-nums text-slate-600">
              {filteredAudits.length}
            </span>
          </div>

          <div className="relative w-full sm:w-72">
            <Search
              size={14}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter your queries or files..."
              className="w-full rounded-full border border-slate-200 bg-slate-50 py-1.5 pl-9 pr-4 text-xs text-slate-800 placeholder:text-slate-400 outline-none focus:border-[#bd1e1e] focus:bg-white focus:ring-1 focus:ring-rose-100"
            />
          </div>
        </div>

        {loading ? (
          <div className="flex flex-1 items-center justify-center px-6 py-8 text-xs text-slate-500">
            Loading your analytics...
          </div>
        ) : filteredAudits.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 py-6 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-500">
              <History size={22} />
            </div>
            <div className="flex max-w-sm flex-col gap-1">
              <span className="font-heading text-base font-bold text-slate-900">
                No queries recorded for your account yet.
              </span>
              <p className="text-xs leading-relaxed text-slate-500">
                Ask a question in Drive Knowledge Base or General Questions to see your token usage and document audit trail here.
              </p>
            </div>
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#bd1e1e] px-5 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90"
              >
                <Zap size={14} />
                <span>Go to User Portal</span>
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-2.5 p-5">
            {filteredAudits.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold text-slate-900">{item.query}</p>
                  <span className="font-mono text-[10px] text-slate-400">{item.timestamp || item.created_at}</span>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-slate-600">
                  {item.responding_file_name && (
                    <span className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-2 py-0.5 font-medium text-blue-700">
                      <FileText size={10} />
                      {item.responding_file_name}
                    </span>
                  )}
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-medium text-slate-600">
                    {Number(item.total_tokens || 0).toLocaleString()} tokens
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
        </section>
      </main>
    </div>
  );
}
