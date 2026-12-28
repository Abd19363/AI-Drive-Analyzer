"use client";

import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  FolderOpen,
  HardDrive,
  KeyRound,
  LogOut,
  Shield,
  ShieldCheck,
  Sparkles,
  User,
  Zap,
} from "lucide-react";

function NavigationButton({ icon: Icon, children, onClick, active = false }) {
  const className = `flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-xs font-semibold transition-colors ${
    active
      ? "bg-white text-slate-800 shadow-sm"
      : "text-slate-600 hover:bg-white/70 hover:text-slate-900"
  }`;
  const content = (
    <>
      <Icon size={15} className={active ? "text-[#bd1e1e]" : "text-slate-500"} />
      {children}
    </>
  );

  return onClick ? (
    <button type="button" onClick={onClick} className={className}>
      {content}
    </button>
  ) : (
    <div aria-current={active ? "page" : undefined} className={className}>
      {content}
    </div>
  );
}

function FeatureCard({ icon: Icon, badge, title, description, features, action, onClick, tone }) {
  const isDrive = tone === "drive";
  return (
    <article className="flex flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div
          className={`flex h-11 w-11 items-center justify-center rounded-xl ${
            isDrive ? "bg-rose-100 text-[#bd1e1e]" : "bg-slate-100 text-slate-700"
          }`}
        >
          <Icon size={19} />
        </div>
        <span
          className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${
            isDrive ? "bg-rose-100 text-rose-800" : "bg-slate-100 text-slate-700"
          }`}
        >
          {badge}
        </span>
      </div>

      <h2 className="mb-2 font-heading text-base font-bold text-slate-900">{title}</h2>
      <p className="mb-4 text-xs leading-relaxed text-slate-600">{description}</p>

      <ul className="mb-5 space-y-2 border-t border-slate-100 pt-4 text-xs text-slate-700">
        {features.map((feature) => (
          <li key={feature} className="flex items-start gap-2">
            <CheckCircle2 size={13} className="mt-0.5 shrink-0 text-emerald-600" />
            <span>{feature}</span>
          </li>
        ))}
      </ul>

      <button
        type="button"
        onClick={onClick}
        className={`mt-auto inline-flex w-full items-center justify-center gap-2 rounded-full px-4 py-3 text-xs font-bold text-white transition-colors ${
          isDrive
            ? "bg-[#bd1e1e] hover:bg-[#a71919]"
            : "bg-slate-700 hover:bg-slate-800"
        }`}
      >
        {action}
        <ArrowRight size={14} />
      </button>
    </article>
  );
}

export default function UserPortalDashboard({
  fullName,
  email,
  isConnected,
  isConnecting,
  activeView = "dashboard",
  settingsContent = null,
  onOpenDashboard,
  onConnectDrive,
  onQueryDrive,
  onStartGeneralChat,
  onOpenSettingsAnalytics,
  onOpenAudit,
  onOpenAiSettings,
  onBackToLanding,
  onSignOut,
}) {
  const greetingName = fullName || email?.split("@")[0] || "there";

  return (
    <div className="flex min-h-screen flex-col bg-[#f7f7f6] text-slate-800 lg:flex-row">
      <aside className="flex w-full shrink-0 flex-col border-b border-slate-200 bg-[#f1f2f3] px-4 py-4 lg:min-h-screen lg:w-[190px] lg:border-b-0 lg:border-r lg:px-3.5 lg:py-4">
        <div className="mb-5 flex items-center justify-between gap-2 px-1 lg:mb-6 lg:justify-start">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#bd1e1e] text-white">
              <HardDrive size={15} />
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-bold text-slate-900">AI Drive</p>
              <p className="truncate text-[10px] text-slate-500">Assistant</p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-1 text-[9px] font-bold uppercase tracking-wide text-emerald-800">
            <ShieldCheck size={10} />
            Secure
          </span>
        </div>

        <nav className="grid grid-cols-2 gap-1 lg:flex lg:flex-col" aria-label="Main navigation">
          <NavigationButton active={activeView === "dashboard"} icon={User} onClick={onOpenDashboard}>
            User Portal
          </NavigationButton>
          <NavigationButton active={activeView === "settings"} icon={Shield} onClick={onOpenSettingsAnalytics}>
            Settings &amp; Analytics
          </NavigationButton>
          <NavigationButton icon={ShieldCheck} onClick={onOpenAudit}>
            Security Audit
          </NavigationButton>
          <NavigationButton icon={KeyRound} onClick={onOpenAiSettings}>
            AI Provider Settings
          </NavigationButton>
        </nav>

        <div className="mt-3 border-t border-slate-200 pt-3 lg:mt-4">
          <NavigationButton
            icon={ArrowLeft}
            onClick={activeView === "settings" ? onOpenDashboard : onBackToLanding}
          >
            {activeView === "settings" ? "Back to User Portal" : "Back to Main Page"}
          </NavigationButton>
        </div>

        <div className="mt-auto hidden border-t border-slate-200 pt-4 lg:block">
          <div className="mb-3 flex items-center gap-2.5 px-1">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-700 text-[9px] font-bold text-white">
              {greetingName
                .split(/\s+/)
                .filter(Boolean)
                .slice(0, 2)
                .map((part) => part[0])
                .join("")
                .toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="truncate text-[10px] font-semibold text-slate-800">{greetingName}</p>
              <p className="truncate text-[9px] text-slate-500">{email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-white px-3 py-2.5 text-xs font-semibold text-[#bd1e1e] transition-colors hover:bg-rose-50"
          >
            <LogOut size={13} />
            Sign Out
          </button>
        </div>
      </aside>

      <main className="min-w-0 flex-1 px-4 py-6 sm:px-7 lg:px-9 lg:py-7">
        <div className="mx-auto max-w-[1100px]">
          {activeView === "settings" && settingsContent ? (
            settingsContent
          ) : (
            <>
          <header className="mb-5">
            <div className="mb-3 flex flex-wrap items-center gap-2 text-[10px] text-slate-500">
              <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-1 font-semibold text-[#bd1e1e]">
                <Sparkles size={11} />
                Choose Your Inquiry Mode
              </span>
              <span>Welcome back, {greetingName}</span>
            </div>
            <h1 className="font-heading text-2xl font-extrabold leading-tight tracking-tight text-slate-900 sm:text-[28px]">
              How would you like to assist you today?
            </h1>
            <p className="mt-2 max-w-[610px] text-xs leading-relaxed text-slate-600">
              Select an inquiry mode below to begin. You can switch between your Google Drive files
              and general questions at any time.
            </p>
          </header>

          <section
            aria-label="Google Drive connection status"
            className="mb-5 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5"
          >
            <div>
              <span
                className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-semibold ${
                  isConnected ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
                }`}
              >
                {isConnected ? "Drive Connected" : "Drive Disconnected"}
              </span>
              <p className="mt-2 text-xs text-slate-600">
                {isConnected
                  ? "Your Google Drive is ready for private document search and source citations."
                  : "Connect your Google Drive once to unlock zero-knowledge document search and source citations."}
              </p>
            </div>
            <button
              type="button"
              onClick={onConnectDrive}
              disabled={isConnecting || isConnected}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-[#f1f1ef] px-4 py-2.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-200 disabled:cursor-default disabled:opacity-70"
            >
              <HardDrive size={13} className="text-[#bd1e1e]" />
              {isConnecting ? "Connecting..." : isConnected ? "Drive Connected" : "Connect Drive"}
            </button>
          </section>

          <section className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-5" aria-label="Inquiry modes">
            <FeatureCard
              icon={FolderOpen}
              tone="drive"
              badge="Document Grounded"
              title="Query Google Drive Documents"
              description="Search through your private Drive files, analyze complex spreadsheets, and retrieve cited answers with built-in zero-knowledge privacy."
              features={[
                "Instant PDF, Sheet & Doc catalog navigation",
                "Exact page & table source citations",
                "Multi-layer zero-knowledge privacy filter",
              ]}
              action={isConnected ? "Open Drive & Query" : "Connect Google Drive & Query"}
              onClick={onQueryDrive}
            />
            <FeatureCard
              icon={Zap}
              tone="general"
              badge="Zero Setup Required"
              title="Ask General Questions"
              description="Get immediate answers for programming guidance, document drafting, mathematics, research, and general problem-solving without connecting Google Drive."
              features={[
                "Instant reasoning powered by Gemini 2.5 Flash",
                "No Google Drive connection required",
                "Interactive multi-session chat with auto-titling",
              ]}
              action="Start General Chat"
              onClick={onStartGeneralChat}
            />
          </section>
            </>
          )}
        </div>

        <div className="mt-5 flex items-center justify-between border-t border-slate-200 pt-4 lg:hidden">
          <span className="truncate text-[10px] text-slate-500">
            {greetingName} {email ? `· ${email}` : ""}
          </span>
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white px-3 py-2 text-[10px] font-semibold text-[#bd1e1e]"
          >
            <LogOut size={12} />
            Sign Out
          </button>
        </div>
      </main>
    </div>
  );
}
