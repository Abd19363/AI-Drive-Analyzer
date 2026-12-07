"use client";

import { HardDrive, ArrowRight, ShieldCheck, Sparkles, CheckCircle2, LogOut, Loader2, RefreshCw, FolderPlus } from "lucide-react";

export default function DriveConnector({
  isConnected,
  portalEmail,
  googleEmail,
  userEmail,
  onConnect,
  onDisconnect,
  onReloadFiles,
  onOpenGooglePicker,
  isLoading,
  isDisconnecting,
  isReloading,
  isPickingFiles,
}) {
  /* ── CONNECTED STATE ── */
  if (isConnected) {
    return (
      <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-xs flex items-center justify-between gap-4 animate-fade-in flex-wrap">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600 flex-shrink-0">
            <CheckCircle2 size={20} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <p className="text-sm font-bold text-slate-900 leading-tight">Google Drive Connected</p>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                Active (drive.file)
              </span>
            </div>
            {(googleEmail || userEmail) && (
              <p className="text-xs text-slate-600 truncate mt-0.5">
                Connected Drive: <span className="font-semibold text-slate-900">{googleEmail || userEmail}</span>
              </p>
            )}
            {portalEmail && (
              <p className="text-[11px] text-slate-400 truncate">
                User Portal Account: {portalEmail}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0 flex-wrap">
          {onOpenGooglePicker && (
            <button
              onClick={onOpenGooglePicker}
              disabled={isPickingFiles || isReloading || isDisconnecting}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 active:scale-[0.98] transition-all disabled:opacity-50 shadow-xs cursor-pointer"
              title="Select files from Google Drive using Google Picker"
            >
              {isPickingFiles ? (
                <Loader2 size={13} className="animate-spin text-white" />
              ) : (
                <FolderPlus size={13} />
              )}
              {isPickingFiles ? "Opening Picker..." : "Select Files from Drive"}
            </button>
          )}

          <button
            onClick={onReloadFiles}
            disabled={isReloading || isDisconnecting || isPickingFiles}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-slate-50 border border-slate-200 hover:bg-slate-100 hover:border-slate-300 active:scale-[0.98] transition-all disabled:opacity-50 shadow-2xs"
            title="Re-load Google Drive files"
          >
            <RefreshCw
              size={13}
              className={isReloading ? "animate-spin text-blue-600" : "text-slate-500"}
            />
            {isReloading ? "Reloading..." : "Re-load files"}
          </button>

          <button
            onClick={onDisconnect}
            disabled={isDisconnecting || isReloading || isPickingFiles}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium text-rose-600 bg-rose-50 border border-rose-200 hover:bg-rose-100 active:scale-[0.98] transition-all disabled:opacity-50 flex-shrink-0"
          >
            {isDisconnecting ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              <LogOut size={14} />
            )}
            {isDisconnecting ? "Disconnecting…" : "Disconnect Google Drive"}
          </button>
        </div>
      </div>
    );
  }

  /* ── NOT CONNECTED STATE (Exact match to screenshot banner) ── */
  return (
    <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4 animate-fade-in">
      {/* Left Icon & Text */}
      <div className="flex items-start md:items-center gap-3.5 min-w-0">
        <div className="w-11 h-11 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 flex-shrink-0 shadow-xs">
          <HardDrive size={20} />
        </div>
        <div className="min-w-0">
          <h2 className="font-heading text-sm font-bold text-slate-900">
            Connect Your Google Drive
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 leading-relaxed max-w-2xl">
            Choose any Google Drive account of your choice to link with this session.{" "}
            <strong className="text-slate-800 font-semibold">Your files remain strictly private</strong>
            {" "}— using Google&apos;s secure <code className="text-slate-800 font-mono text-[11px] bg-slate-100 px-1 py-0.5 rounded">drive.file</code> scope with Google Picker. Only the specific documents you choose are analyzed, governed by our{" "}
            <a
              href="/privacy-policy"
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-600 hover:underline font-medium inline-flex items-center gap-0.5"
            >
              <span>Privacy Policy</span>
            </a>.
          </p>
          {portalEmail && (
            <p className="text-[11px] text-slate-400 mt-1">
              Portal Login: <span className="font-medium text-slate-600">{portalEmail}</span> (You can connect any Google email address of your choice).
            </p>
          )}
        </div>
      </div>

      {/* Right Badges & Action Button */}
      <div className="flex items-center gap-3 flex-shrink-0 flex-wrap">
        {/* Privacy Protected Badge */}
        <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-emerald-50/70 border border-emerald-200/60">
          <ShieldCheck size={16} className="text-emerald-600 flex-shrink-0" />
          <div className="text-left">
            <div className="text-[11px] font-bold text-slate-800 leading-tight">Privacy Protected</div>
            <div className="text-[10px] text-slate-500 leading-tight">drive.file scoped access</div>
          </div>
        </div>

        {/* Smart Analysis Badge */}
        <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-purple-50/70 border border-purple-200/60">
          <Sparkles size={16} className="text-purple-600 flex-shrink-0" />
          <div className="text-left">
            <div className="text-[11px] font-bold text-slate-800 leading-tight">Google Picker API</div>
            <div className="text-[10px] text-slate-500 leading-tight">Per-file user authorization</div>
          </div>
        </div>

        {/* Connect Button */}
        <button
          onClick={onConnect}
          disabled={isLoading}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white font-medium text-xs shadow-sm shadow-blue-500/20 transition-all flex-shrink-0"
        >
          <HardDrive size={14} />
          {isLoading ? "Connecting to Google..." : "Connect Google Drive"}
          <ArrowRight size={14} />
        </button>
      </div>
    </div>
  );
}

