"use client";

import { useEffect, useState } from "react";
import {
  Activity,
  ArrowLeft,
  Clock,
  Coins,
  FileText,
  RefreshCw,
  Search,
  ShieldCheck,
} from "lucide-react";
import { BACKEND_URL } from "../utils/backendUrl";

export default function SettingsAnalyticsView({ email, fullName, onBack }) {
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

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <ArrowLeft size={14} />
              Back to User Portal
            </button>
          )}
          <div>
            <h1 className="font-heading text-lg font-bold text-slate-900">
              Settings &amp; Analytics
            </h1>
            <p className="text-xs text-slate-500">
              Personal token usage, quota status, and query audit for {fullName || email}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={fetchAnalytics}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          {error}
        </div>
      )}

      {tokenStats && (
        <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
            <div className="flex items-center gap-2 text-[11px] font-semibold text-slate-500">
              <Coins size={13} className="text-blue-600" />
              Assigned Quota
            </div>
            <p className="mt-1.5 text-lg font-bold text-slate-900">
              {Number(tokenStats.assigned_tokens || 0).toLocaleString()}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
            <div className="flex items-center gap-2 text-[11px] font-semibold text-slate-500">
              <Activity size={13} className="text-amber-600" />
              Tokens Consumed
            </div>
            <p className="mt-1.5 text-lg font-bold text-slate-900">
              {Number(tokenStats.tokens_consumed || 0).toLocaleString()}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
            <div className="flex items-center gap-2 text-[11px] font-semibold text-slate-500">
              <ShieldCheck size={13} className="text-emerald-600" />
              Tokens Remaining
            </div>
            <p className="mt-1.5 text-lg font-bold text-emerald-700">
              {Number(tokenStats.tokens_left || 0).toLocaleString()}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
            <div className="flex items-center gap-2 text-[11px] font-semibold text-slate-500">
              <Clock size={13} className="text-slate-500" />
              Subscription Status
            </div>
            <p className="mt-1.5 text-sm font-bold text-slate-900">
              {tokenStats.is_expired ? "Expired" : "Active"}
            </p>
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-heading text-sm font-bold text-slate-900">
            Your Query &amp; Document Audit ({filteredAudits.length})
          </h2>
          <div className="relative w-full sm:w-64">
            <Search size={13} className="absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter your queries or files..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-800 outline-none focus:border-blue-500 focus:bg-white"
            />
          </div>
        </div>

        {loading ? (
          <p className="py-8 text-center text-xs text-slate-500">Loading your analytics...</p>
        ) : filteredAudits.length === 0 ? (
          <p className="py-8 text-center text-xs text-slate-400">
            No queries recorded for your account yet.
          </p>
        ) : (
          <div className="space-y-2.5">
            {filteredAudits.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-slate-100 bg-slate-50/60 p-3.5 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold text-slate-900">{item.query}</p>
                  <span className="text-[10px] text-slate-400">{item.created_at}</span>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-slate-600">
                  {item.responding_file_name && (
                    <span className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-2 py-0.5 font-medium text-blue-700">
                      <FileText size={10} />
                      {item.responding_file_name}
                    </span>
                  )}
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                    {Number(item.total_tokens || 0).toLocaleString()} tokens
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

