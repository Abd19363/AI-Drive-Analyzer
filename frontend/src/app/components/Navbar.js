import { RefreshCw, Shield, ShieldCheck, User, LogOut, ArrowLeft, KeyRound } from "lucide-react";

export default function Navbar({
  isConnected,
  portalEmail,
  googleEmail,
  userEmail,
  onRefresh,
  isRefreshing,
  onOpenAudit,
  onOpenAiSettings,
  currentPortal = "user",
  onSelectPortal,
  isUserAuthenticated = false,
  onUserLogout,
  onGoToLanding,
}) {
  const isGuest = !isUserAuthenticated;

  return (
    <header className={`sticky top-0 z-50 flex flex-wrap items-center justify-between border-b border-slate-200/80 bg-white/95 backdrop-blur-md ${
      isGuest ? "min-h-12 gap-3 px-4 py-2 sm:px-6 lg:px-10" : "gap-3 px-4 py-2 sm:px-8 sm:py-3.5"
    }`}>
      {/* Logo & Brand */}
      <div 
        className={`flex shrink-0 items-center cursor-pointer group ${isGuest ? "gap-2" : "gap-3"}`}
        onClick={onGoToLanding}
        title="View AI Drive Assistant Landing Page"
      >
        <div className={`rounded-lg bg-[#bd1e1e] group-hover:bg-[#a71919] flex items-center justify-center text-white shadow-sm flex-shrink-0 transition-colors ${
          isGuest ? "h-6 w-6" : "h-8 w-8"
        }`}>
          <ShieldCheck size={isGuest ? 14 : 18} />
        </div>
        <div className={`flex items-center ${isGuest ? "gap-2" : "gap-2.5"}`}>
          <span className={`font-heading font-bold text-slate-900 tracking-tight group-hover:text-[#bd1e1e] transition-colors ${
            isGuest ? "text-[11px] sm:text-xs" : "text-base"
          }`}>
            AI Drive Assistant
          </span>
          <span className="inline-flex items-center gap-1 text-[8px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200/80">
            <ShieldCheck size={9} className="stroke-[2.5]" />
            SECURE
          </span>
        </div>
      </div>

      {/* Portal Switcher (Overview vs User Portal vs Admin Portal) */}
      <div className={isGuest
        ? "absolute left-1/2 flex -translate-x-1/2 items-center gap-0 rounded-full border border-slate-200/80 bg-[#f1f1ef] p-0.5 shadow-2xs max-sm:static max-sm:translate-x-0 sm:gap-0.5"
        : "order-3 flex w-full items-center justify-center rounded-full border border-slate-200/80 bg-slate-100/90 p-1 shadow-2xs sm:w-auto lg:order-none lg:rounded-xl"
      }>
        {onGoToLanding && (
          <button
            type="button"
            onClick={onGoToLanding}
            aria-label="Return to Main Page"
            className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-[9px] font-semibold text-slate-600 hover:text-slate-900 transition-all cursor-pointer group sm:px-3 ${
              isGuest ? "" : "gap-1.5 py-1.5 text-xs font-bold rounded-lg"
            }`}
            title="Return to Main Page"
          >
            <ArrowLeft size={isGuest ? 11 : 13} className="text-slate-400 group-hover:text-[#bd1e1e] group-hover:-translate-x-0.5 transition-all" />
            <span className="max-sm:hidden"><span className="hidden sm:inline">Back to </span>Main Page</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => onSelectPortal && onSelectPortal("user")}
          aria-label="Open User Portal"
          className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-[9px] font-semibold transition-all sm:px-3 ${
            currentPortal === "user"
              ? "bg-white text-[#bd1e1e] shadow-xs border border-slate-200/60"
              : "text-slate-500 hover:text-slate-800"
          } ${isGuest ? "" : "gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold"}`}
        >
          <User size={isGuest ? 11 : 13} />
          <span className="max-sm:hidden">User Portal</span>
        </button>
        <button
          type="button"
          onClick={() => onSelectPortal && onSelectPortal("admin")}
          aria-label="Open Admin Portal"
          className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-[9px] font-semibold transition-all sm:px-3 ${
            currentPortal === "admin"
              ? "bg-slate-700 text-white shadow-xs border border-slate-700"
              : "text-slate-500 hover:text-slate-800"
          } ${isGuest ? "" : "gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold"}`}
        >
          <Shield size={isGuest ? 11 : 13} className={currentPortal === "admin" ? "text-white" : "text-slate-600"} />
          <span className="max-sm:hidden">Admin Portal</span>
        </button>
      </div>

      {/* Right Actions */}
      <div className={`flex shrink-0 flex-wrap items-center justify-end ${isGuest ? "gap-1.5" : "gap-2 sm:gap-3"}`}>
        {isUserAuthenticated ? (
          <>
            {portalEmail && (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-lg text-slate-700 bg-slate-100/90 border border-slate-200">
                <User size={12} className="text-slate-500" />
                <span className="truncate max-w-[150px]" title={portalEmail}>{portalEmail}</span>
              </span>
            )}

            {isConnected && (googleEmail || userEmail) ? (
              <>
                <span className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  Drive: {googleEmail || userEmail}
                </span>
                <span className="text-slate-300">|</span>
                <button
                  onClick={onRefresh}
                  disabled={isRefreshing}
                  className="text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors flex items-center gap-1.5 disabled:opacity-50"
                  title="Re-load Google Drive files"
                >
                  <RefreshCw size={13} className={isRefreshing ? "animate-spin text-blue-600" : ""} />
                  {isRefreshing ? "Reloading..." : "Re-load files"}
                </button>
              </>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200/80">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                Drive Disconnected
              </span>
            )}

            <span className="text-slate-300">|</span>
            <button
              onClick={onOpenAiSettings}
              className="text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors flex items-center gap-1"
            >
              <KeyRound size={13} className="text-rose-500" />
              AI Provider
            </button>

            <span className="text-slate-300">|</span>
            <button
              onClick={onOpenAudit}
              className="text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors flex items-center gap-1"
            >
              <Shield size={13} className="text-rose-500" />
              Security Audit
            </button>

            <span className="text-slate-300">|</span>
            <button
              onClick={onUserLogout}
              className="text-xs font-semibold text-rose-600 hover:text-rose-700 transition-all flex items-center gap-1 px-2.5 py-1 rounded-lg hover:bg-rose-50 border border-transparent hover:border-rose-200"
              title={isConnected ? "Please disconnect Google Drive before signing out" : "Sign out of User Portal"}
            >
              <LogOut size={13} />
              Sign Out
            </button>
          </>
        ) : (
          <span className={`inline-flex items-center gap-1 rounded-full bg-[#f1f1ef] text-slate-600 ${
            isGuest ? "px-2.5 py-1 text-[9px] sm:px-3 sm:text-[10px]" : "px-3 py-1 text-xs"
          }`}>
            <User size={10} className="text-slate-500" />
            <span className="hidden sm:inline">Guest Session</span>
            <span className="sm:hidden">Guest</span>
          </span>
        )}
      </div>
    </header>
  );
}

