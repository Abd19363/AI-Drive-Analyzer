"use client";

import { useState, useEffect } from "react";
import {
  Shield,
  ShieldCheck,
  ShieldAlert,
  Cpu,
  Activity,
  Zap,
  CheckCircle2,
  AlertCircle,
  X,
  LogOut,
  Check,
  RefreshCw,
  Clock,
  Database,
  FileText,
  Lock,
  User,
  UserPlus,
  Users,
  ArrowRight,
  ArrowLeft,
  Loader2,
  Search,
  Sparkles,
  KeyRound,
  Mail,
  Coins,
  DollarSign,
  Trash2,
} from "lucide-react";
import { BACKEND_URL } from "../utils/backendUrl";

export default function AdminPortal({ onBackToUserPortal, userId, userEmail, onGoToLanding }) {
  const [adminToken, setAdminToken] = useState(null);
  const [twoFaToken, setTwoFaToken] = useState(null);
  const [requires2FA, setRequires2FA] = useState(false);
  const [twoFaCode, setTwoFaCode] = useState("");
  const [twoFaLoading, setTwoFaLoading] = useState(false);
  const [adminProfile, setAdminProfile] = useState(null);
  const [selectedRole, setSelectedRole] = useState(userId ? "USER_ADMIN" : "LEAD_ADMIN"); // "LEAD_ADMIN" | "USER_ADMIN"
  const [authMode, setAuthMode] = useState("login"); // "login" | "register" | "forgot"
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState(null);
  const [authSuccess, setAuthSuccess] = useState(null);

  // Setup status
  const [setupStatus, setSetupStatus] = useState(null);

  // Form states
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [regFullName, setRegFullName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regNote, setRegNote] = useState("");

  // Forgot password states
  const [forgotPhase, setForgotPhase] = useState("email"); // "email" | "verify"
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotCode, setForgotCode] = useState("");
  const [forgotNewPassword, setForgotNewPassword] = useState("");
  const [forgotConfirmPassword, setForgotConfirmPassword] = useState("");

  // Lead Admin view states
  const [superAdminTab, setSuperAdminTab] = useState("metrics"); // "metrics" or "tokens"
  const [metricsData, setMetricsData] = useState(null);
  const [isLoadingMetrics, setIsLoadingMetrics] = useState(false);
  const [pendingRequests, setPendingRequests] = useState([]);
  const [isLoadingRequests, setIsLoadingRequests] = useState(false);
  const [approvalLoadingId, setApprovalLoadingId] = useState(null);

  // User Admin view states
  const [userAudits, setUserAudits] = useState([]);
  const [isLoadingAudits, setIsLoadingAudits] = useState(false);
  const [auditSearch, setAuditSearch] = useState("");
  const [tokenStats, setTokenStats] = useState(null);
  const [lastAuditSyncAt, setLastAuditSyncAt] = useState(null);

  // User Token Allocation states (Lead Admin)
  const [userTokenList, setUserTokenList] = useState([]);
  const [systemSummary, setSystemSummary] = useState(null);
  const [isLoadingUserTokens, setIsLoadingUserTokens] = useState(false);
  const [tokenAssignInputs, setTokenAssignInputs] = useState({});
  const [tokenAssignDurations, setTokenAssignDurations] = useState({});
  const [expandedAllocateUsers, setExpandedAllocateUsers] = useState({});
  const [assigningUserId, setAssigningUserId] = useState(null);
  const [deletingUserId, setDeletingUserId] = useState(null);
  const [deletingTelemetryId, setDeletingTelemetryId] = useState(null);
  const [userTokenSearch, setUserTokenSearch] = useState("");

  // Authenticate Super Admin exclusively via the signed-in owner's User Portal Bearer token
  useEffect(() => {
    const userToken =
      typeof window !== "undefined"
        ? sessionStorage.getItem("ai_drive_user_token")
        : null;
    const saved2FA =
      typeof window !== "undefined"
        ? sessionStorage.getItem(`ai_drive_super_admin_2fa_${userId || "owner"}`)
        : null;
    if (saved2FA) {
      setTwoFaToken(saved2FA);
    }
    if (userToken) {
      setAdminToken(userToken);
      fetchAdminProfile(userToken, saved2FA);
    } else {
      setAdminToken(null);
      setAdminProfile(null);
      setAuthError("Owner authentication required. Please sign in to the User Portal first.");
    }
  }, [userId, userEmail]);

  const getAdminHeaders = (token, override2FA = null, extra = {}) => {
    const headers = {
      Authorization: `Bearer ${token || adminToken}`,
      ...extra,
    };
    const active2FA = override2FA ?? twoFaToken;
    if (active2FA) {
      headers["X-Admin-2FA-Token"] = active2FA;
    }
    return headers;
  };

  const checkSetupStatus = async () => {
    try {
      const res = await fetch(`${BACKEND_URL}/api/admin/setup-status`);
      if (res.ok) {
        const data = await res.json();
        setSetupStatus(data);
        if (!data.has_super_admin) {
          setSelectedRole("LEAD_ADMIN");
          setAuthMode("register");
        }
      }
    } catch (err) {
      console.error("Failed to check setup status:", err);
    }
  };

  const authenticateUserAdmin = async (uid) => {
    setIsLoadingAudits(true);
    setAuthError(null);
    try {
      const res = await fetch(`${BACKEND_URL}/api/admin/user-admin-session`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user_id: uid }),
      });
      if (res.ok) {
        const data = await res.json();
        setAdminToken(data.token);
        setAdminProfile({
          email: data.email,
          full_name: data.full_name,
          role: data.role,
        });
        setSelectedRole(data.role === "SUPER_ADMIN" ? "LEAD_ADMIN" : "USER_ADMIN");
        if (data.role === "SUPER_ADMIN") {
          loadMetrics(data.token);
          loadPendingRequests(data.token);
          loadUserTokens(data.token);
        } else {
          loadUserAudits(data.token);
        }
      } else {
        setSelectedRole("USER_ADMIN");
      }
    } catch (err) {
      console.error("Failed to authenticate User Admin session:", err);
      setSelectedRole("USER_ADMIN");
    } finally {
      setIsLoadingAudits(false);
    }
  };

  const fetchAdminProfile = async (token, override2FA = null) => {
    try {
      const res = await fetch(`${BACKEND_URL}/api/admin/me`, {
        headers: getAdminHeaders(token, override2FA),
      });
      if (res.ok) {
        const data = await res.json();
        setRequires2FA(false);
        setAuthError(null);
        setAdminProfile(data);
        if (data.role === "SUPER_ADMIN") {
          loadMetrics(token, override2FA);
          loadPendingRequests(token, override2FA);
          loadUserTokens(token, override2FA);
        } else {
          loadUserAudits(token);
        }
      } else {
        const errData = await res.json().catch(() => ({}));
        if (res.status === 403 && (errData.detail || "").includes("2FA")) {
          setRequires2FA(true);
          setAdminProfile(null);
          setAuthError(null);
          return;
        }
        // Token expired or invalid
        handleLogout();
      }
    } catch (err) {
      console.error("Failed to fetch admin profile:", err);
    }
  };

  const handleVerify2FA = async (e) => {
    e.preventDefault();
    if (!adminToken) return;
    setTwoFaLoading(true);
    setAuthError(null);
    try {
      const res = await fetch(`${BACKEND_URL}/api/admin/verify-2fa`, {
        method: "POST",
        headers: getAdminHeaders(adminToken, null, {
          "Content-Type": "application/json",
        }),
        body: JSON.stringify({ code: twoFaCode.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.detail || "Invalid 2FA code.");
      }
      if (data.two_fa_token) {
        sessionStorage.setItem(`ai_drive_super_admin_2fa_${userId || "owner"}`, data.two_fa_token);
        setTwoFaToken(data.two_fa_token);
        setRequires2FA(false);
        setTwoFaCode("");
        await fetchAdminProfile(adminToken, data.two_fa_token);
      }
    } catch (err) {
      setAuthError(err.message || "2FA verification failed.");
    } finally {
      setTwoFaLoading(false);
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError(null);
    setAuthSuccess(null);

    try {
      const res = await fetch(`${BACKEND_URL}/api/admin/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: loginEmail.trim(),
          password: loginPassword.trim(),
          role_type: selectedRole,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || "Authentication failed.");
      }

      if (userId && selectedRole === "USER_ADMIN") {
        sessionStorage.setItem(`ai_drive_user_admin_token_${userId}`, data.token);
      } else {
        localStorage.setItem("ai_drive_admin_token", data.token);
      }
      setAdminToken(data.token);
      setAdminProfile({
        email: data.email,
        full_name: data.full_name,
        role: data.role,
      });

      if (data.role === "SUPER_ADMIN") {
        loadMetrics(data.token);
        loadPendingRequests(data.token);
        loadUserTokens(data.token);
      } else {
        loadUserAudits(data.token);
      }
    } catch (err) {
      setAuthError(err.message);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError(null);
    setAuthSuccess(null);

    try {
      const isLead = selectedRole === "LEAD_ADMIN";
      const res = await fetch(`${BACKEND_URL}/api/admin/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: regEmail.trim(),
          password: regPassword.trim(),
          full_name: regFullName.trim(),
          request_note: isLead
            ? "Primary Lead Admin (Initial Setup)"
            : regNote.trim(),
          role_type: selectedRole,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || "Registration request failed.");
      }

      setAuthSuccess(data.message);
      setRegEmail("");
      setRegPassword("");
      setRegFullName("");
      setRegNote("");
      checkSetupStatus();
      if (isLead) {
        setAuthMode("login");
      }
    } catch (err) {
      setAuthError(err.message);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleAdminForgotPassword = async (e) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError(null);
    setAuthSuccess(null);

    try {
      const res = await fetch(`${BACKEND_URL}/api/admin/forgot-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: forgotEmail.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || "Failed to send reset code.");
      }
      setAuthSuccess(`A 6-digit verification code has been dispatched to ${forgotEmail.trim()}.`);
      setForgotPhase("verify");
    } catch (err) {
      setAuthError(err.message || "Failed to request code.");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleAdminResetPassword = async (e) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError(null);
    setAuthSuccess(null);

    if (forgotNewPassword !== forgotConfirmPassword) {
      setAuthError("New passwords do not match.");
      setAuthLoading(false);
      return;
    }
    if (forgotNewPassword.length < 6) {
      setAuthError("Password must be at least 6 characters long.");
      setAuthLoading(false);
      return;
    }

    try {
      const res = await fetch(`${BACKEND_URL}/api/admin/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: forgotEmail.trim(),
          verification_code: forgotCode.trim(),
          new_password: forgotNewPassword.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || "Failed to reset password.");
      }
      setAuthSuccess("Password successfully updated! Please sign in with your new password.");
      setAuthMode("login");
      setForgotPhase("email");
      setLoginEmail(forgotEmail);
      setForgotCode("");
      setForgotNewPassword("");
      setForgotConfirmPassword("");
    } catch (err) {
      setAuthError(err.message || "Failed to update password.");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = () => {
    if (userId) {
      sessionStorage.removeItem(`ai_drive_user_admin_token_${userId}`);
    }
    localStorage.removeItem("ai_drive_admin_token");
    setAdminToken(null);
    setAdminProfile(null);
    setMetricsData(null);
    setPendingRequests([]);
    setUserAudits([]);
    setSelectedRole(userId ? "USER_ADMIN" : "LEAD_ADMIN");
    setAuthMode("login");
    if (userEmail) {
      setLoginEmail(userEmail);
    }
  };

  const loadMetrics = async (token = adminToken) => {
    if (!token) return;
    setIsLoadingMetrics(true);
    try {
      const res = await fetch(`${BACKEND_URL}/api/admin/metrics`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setMetricsData(data);
      }
    } catch (err) {
      console.error("Error loading metrics:", err);
    } finally {
      setIsLoadingMetrics(false);
    }
  };

  const loadPendingRequests = async (token = adminToken) => {
    if (!token) return;
    setIsLoadingRequests(true);
    try {
      const res = await fetch(`${BACKEND_URL}/api/admin/pending-requests`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setPendingRequests(data.requests || []);
      }
    } catch (err) {
      console.error("Error loading pending requests:", err);
    } finally {
      setIsLoadingRequests(false);
    }
  };

  const handleApproveOrReject = async (adminId, action) => {
    setApprovalLoadingId(adminId);
    try {
      const res = await fetch(`${BACKEND_URL}/api/admin/handle-request`, {
        method: "POST",
        headers: getAdminHeaders(adminToken, null, {
          "Content-Type": "application/json",
        }),
        body: JSON.stringify({
          admin_id: adminId,
          action,
        }),
      });
      if (res.ok) {
        await loadPendingRequests();
      }
    } catch (err) {
      console.error("Failed to handle approval:", err);
    } finally {
      setApprovalLoadingId(null);
    }
  };

  const loadUserAudits = async (token = adminToken) => {
    if (!token) return;
    setIsLoadingAudits(true);
    try {
      const res = await fetch(`${BACKEND_URL}/api/admin/user-audit`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setUserAudits(data.audits || []);
        setTokenStats(data.token_stats || null);
        setLastAuditSyncAt(Date.now());
      }
    } catch (err) {
      console.error("Error loading audits:", err);
    } finally {
      setIsLoadingAudits(false);
    }
  };

  const loadUserTokens = async (token = adminToken) => {
    if (!token) return;
    setIsLoadingUserTokens(true);
    try {
      const res = await fetch(`${BACKEND_URL}/api/admin/users-token-usage`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        const users = data.users || [];
        setUserTokenList(users);
        setSystemSummary(data.system_summary || null);
        const inputs = {};
        const durations = {};
        users.forEach((u) => {
          inputs[u.user_id] = u.assigned_tokens;
          durations[u.user_id] = u.subscription_duration || "1_month";
        });
        setTokenAssignInputs(inputs);
        setTokenAssignDurations(durations);
      }
    } catch (err) {
      console.error("Error loading user token usage:", err);
    } finally {
      setIsLoadingUserTokens(false);
    }
  };

  const handleAssignTokens = async (targetUserId) => {
    const rawVal = tokenAssignInputs[targetUserId];
    const amount = parseInt(rawVal, 10);
    if (isNaN(amount) || amount < 0) {
      setAuthError("Please enter a valid non-negative token quota.");
      return;
    }
    const chosenDuration = tokenAssignDurations[targetUserId] || "1_month";
    setAssigningUserId(targetUserId);
    setAuthError(null);
    setAuthSuccess(null);
    try {
      const res = await fetch(`${BACKEND_URL}/api/admin/users/${targetUserId}/assign-tokens`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${adminToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          assigned_tokens: amount,
          duration: chosenDuration,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setAuthSuccess(data.message || "Tokens updated successfully!");
        loadUserTokens();
      } else {
        setAuthError(data.detail || "Failed to update tokens.");
      }
    } catch (err) {
      setAuthError("Network error while updating tokens: " + err.message);
    } finally {
      setAssigningUserId(null);
    }
  };

  const handleDeleteUser = async (targetUser) => {
    if (!targetUser?.user_id) return;
    const confirmed = window.confirm(
      `Are you sure you want to permanently delete user "${targetUser.email}"?\n\nThis will remove their account, indexed Google Drive files, chat sessions, queries, and token allocations.\n\nThis action cannot be undone.`
    );
    if (!confirmed) return;

    setDeletingUserId(targetUser.user_id);
    setAuthError(null);
    setAuthSuccess(null);
    try {
      const res = await fetch(`${BACKEND_URL}/api/admin/users/${targetUser.user_id}`, {
        method: "DELETE",
        headers: getAdminHeaders(adminToken),
      });
      const data = await res.json();
      if (res.ok) {
        setAuthSuccess(data.message || `User ${targetUser.email} deleted successfully.`);
        loadUserTokens();
      } else {
        setAuthError(data.detail || "Failed to delete user account.");
      }
    } catch (err) {
      setAuthError("Network error while deleting user: " + err.message);
    } finally {
      setDeletingUserId(null);
    }
  };

  const handleDeleteTelemetry = async (telemetryId) => {
    if (!telemetryId) return;
    const confirmed = window.confirm(
      `Are you sure you want to permanently delete this telemetry log? This action cannot be undone.`
    );
    if (!confirmed) return;

    setDeletingTelemetryId(telemetryId);
    try {
      const res = await fetch(`${BACKEND_URL}/api/admin/telemetry/${telemetryId}`, {
        method: "DELETE",
        headers: getAdminHeaders(adminToken),
      });
      const data = await res.json();
      if (res.ok) {
        setMetricsData((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            telemetry_logs: (prev.telemetry_logs || []).filter((log) => log.id !== telemetryId),
          };
        });
      } else {
        alert(data.detail || "Failed to delete telemetry log.");
      }
    } catch (err) {
      console.error("Error deleting telemetry log:", err);
      alert("Network error while deleting telemetry log: " + err.message);
    } finally {
      setDeletingTelemetryId(null);
    }
  };

  const renderAdminTopBar = (badgeText = "ADMIN PORTAL") => {
    const isUserAdminDashboard = badgeText === "USER ADMIN AUDITOR";
    const isLeadAdminDashboard = badgeText === "LEAD ADMIN CONSOLE";

    return (
    <header className="sticky top-0 z-50 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 bg-white/95 px-4 py-2 backdrop-blur-md sm:px-6 lg:px-8">
      <div 
        className="flex items-center gap-3 cursor-pointer group"
        onClick={onGoToLanding}
        title="View AI Drive Assistant Landing Page"
      >
        <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-[#bd1e1e] text-white shadow-sm transition-colors group-hover:bg-[#a71919]">
          <Shield size={18} />
        </div>
        <div className="flex items-center gap-2.5">
          <span className="font-heading text-base font-bold tracking-tight text-slate-900 transition-colors group-hover:text-[#bd1e1e]">
            AI Drive Assistant
          </span>
          <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200">
            <ShieldCheck size={11} className="stroke-[2.5]" />
            {badgeText}
          </span>
        </div>
      </div>

      {/* Portal Switcher Tabs in Admin Header */}
      {isLeadAdminDashboard && (
        <div className="order-3 flex w-full items-center justify-center rounded-full border border-slate-200/80 bg-slate-100/90 p-0.5 shadow-2xs sm:w-auto lg:order-none lg:rounded-xl lg:p-1">
          <button
            type="button"
            onClick={() => setSuperAdminTab("metrics")}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[10px] font-bold transition-all ${superAdminTab === "metrics" ? "border border-rose-200 bg-white text-[#bd1e1e] shadow-xs" : "text-slate-500 hover:text-slate-800"}`}
          >
            <Activity size={11} />
            Technical Metrics &amp; Telemetry
          </button>
          <button
            type="button"
            onClick={() => {
              setSuperAdminTab("tokens");
              loadUserTokens();
            }}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[10px] font-bold transition-all ${superAdminTab === "tokens" ? "border border-rose-200 bg-white text-[#bd1e1e] shadow-xs" : "text-slate-500 hover:text-slate-800"}`}
          >
            <Coins size={11} />
            User Token Allocation &amp; Usage
          </button>
        </div>
      )}

      {!isUserAdminDashboard && !isLeadAdminDashboard && <div className="order-3 flex w-full items-center justify-center rounded-full border border-slate-200/80 bg-slate-100/90 p-0.5 shadow-2xs sm:w-auto lg:order-none lg:rounded-xl lg:p-1">
        {onGoToLanding && (
          <button
            type="button"
            onClick={onGoToLanding}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-slate-500 hover:text-slate-900 transition-all cursor-pointer group"
            title="Return to Main Page"
          >
            <ArrowLeft size={13} className="text-slate-400 transition-all group-hover:-translate-x-0.5 group-hover:text-[#bd1e1e]" />
            <span><span className="hidden sm:inline">Back to </span>Main Page</span>
          </button>
        )}
        <button
          type="button"
          onClick={onBackToUserPortal}
          className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold text-slate-500 hover:text-slate-800 transition-all"
          title="Switch to User Portal"
        >
          <User size={13} />
          User Portal
        </button>
        <button
          type="button"
          className="flex items-center gap-1.5 rounded-lg border border-[#a71919] bg-[#bd1e1e] px-3.5 py-1.5 text-xs font-bold text-white shadow-xs transition-all"
          title="Currently active in Admin Portal"
        >
          <Shield size={13} className="text-white" />
          Admin Portal
        </button>
      </div>}

      <div className="flex flex-wrap items-center justify-end gap-2.5">
        {!isLeadAdminDashboard && onBackToUserPortal && (
          <button
            type="button"
            onClick={onBackToUserPortal}
            className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-1.5 text-xs font-bold text-slate-700 shadow-2xs transition-all hover:bg-slate-200 active:scale-[0.98]"
            title="Return to User Portal"
          >
            <ArrowLeft size={13} />
            Back to User Portal
          </button>
        )}
        {adminProfile && !isUserAdminDashboard && !isLeadAdminDashboard && (
          <button
            onClick={handleLogout}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold text-rose-600 bg-rose-50 border border-rose-200 hover:bg-rose-100 transition-all"
            title="Sign out of Admin Portal"
          >
            <LogOut size={12} />
            Sign Out
          </button>
        )}
      </div>
    </header>
    );
  };

  // ─────────────────────────────────────────────────────────────
  // RENDER: 2FA Verification Gate (Authenticator App)
  // ─────────────────────────────────────────────────────────────
  if (!adminProfile && requires2FA) {
    return (
      <div className="min-h-screen bg-[#f7f7f6] flex flex-col font-sans">
        {renderAdminTopBar("OWNER 2FA REQUIRED")}
        <div className="max-w-[1440px] w-full mx-auto px-6 py-10 flex flex-col items-center justify-center flex-1">
          <div className="w-full max-w-md bg-white border border-slate-200/90 rounded-3xl p-8 shadow-xl">
            <div className="flex flex-col items-center text-center mb-6">
              <div className="w-14 h-14 rounded-2xl bg-[#bd1e1e] flex items-center justify-center text-white shadow-lg mb-3.5">
                <KeyRound size={26} />
              </div>
              <h2 className="font-heading text-lg font-bold text-slate-900">
                Authenticator App Verification
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Enter the 6-digit code from Google Authenticator or Authy to unlock the Super Admin Console.
              </p>
            </div>

            {authError && (
              <div className="mb-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
                <AlertCircle size={14} className="flex-shrink-0" />
                <span>{authError}</span>
              </div>
            )}

            <form onSubmit={handleVerify2FA} className="space-y-4">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1.5">
                  6-Digit Authenticator Code
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={twoFaCode}
                  onChange={(e) => setTwoFaCode(e.target.value.replace(/\D/g, ""))}
                  placeholder="123456"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-center text-base font-bold tracking-[0.35em] text-slate-900 outline-none focus:border-[#bd1e1e] focus:bg-white"
                />
              </div>
              <button
                type="submit"
                disabled={twoFaLoading || twoFaCode.length !== 6}
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#bd1e1e] py-2.5 text-xs font-bold text-white hover:bg-[#a71919] disabled:opacity-50"
              >
                {twoFaLoading ? <Loader2 size={14} className="animate-spin" /> : <ShieldCheck size={14} />}
                {twoFaLoading ? "Verifying..." : "Verify & Unlock Super Admin"}
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  // ─────────────────────────────────────────────────────────────
  // RENDER: Not Logged In (Admin Gateway Sign-In / Register)
  // ─────────────────────────────────────────────────────────────
  if (!adminProfile) {
    const isLeadRole = selectedRole === "LEAD_ADMIN";
    const hasSuperAdmin = setupStatus?.has_super_admin;
    const isLeadSetupPending = isLeadRole && !hasSuperAdmin;

    return (
      <div className="min-h-screen bg-[#f7f7f6] flex flex-col font-sans">
        {renderAdminTopBar("ADMIN GATEWAY")}
        <div className="max-w-[1440px] w-full mx-auto px-6 py-10 flex flex-col items-center justify-center flex-1">
          <div className="w-full max-w-lg bg-white border border-slate-200/90 rounded-3xl p-8 shadow-xl shadow-slate-200/50 relative overflow-hidden animate-fade-in">
            {/* Top Decorative Header */}
            <div className="flex flex-col items-center text-center mb-6">
              <div
                className={`mb-3.5 flex h-14 w-14 items-center justify-center rounded-2xl text-white shadow-lg ${
                  isLeadRole ? "bg-[#bd1e1e] shadow-rose-900/20" : "bg-slate-700 shadow-slate-700/20"
                }`}
              >
                {isLeadRole ? <Shield size={26} className="stroke-[2.2]" /> : <Users size={26} className="stroke-[2.2]" />}
              </div>
              <h2 className="font-heading text-lg font-bold text-slate-900 tracking-tight">
                {isLeadRole ? "Lead Admin Portal" : "User Admin Portal"}
              </h2>
              <p className="text-xs text-slate-500 mt-1 max-w-[340px]">
                {isLeadRole
                  ? "Exclusive console for the primary Lead Admin. Zero-knowledge telemetry, KPIs, and User Admin approvals."
                  : "Auditor workspace for User Admins. Log in directly using your User Portal credentials to view your query history and token usage."}
              </p>
            </div>

            {/* Primary Role Selector: Lead Admin vs User Admin */}
            <div className="grid grid-cols-2 p-1.5 bg-slate-100 rounded-2xl mb-5 border border-slate-200/80 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setSelectedRole("LEAD_ADMIN");
                  setAuthError(null);
                  setAuthSuccess(null);
                  if (!hasSuperAdmin) {
                    setAuthMode("register");
                  } else {
                    setAuthMode("login");
                  }
                }}
                className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-bold transition-all ${isLeadRole
                  ? "bg-white text-[#bd1e1e] shadow-xs border border-rose-100"
                  : "text-slate-500 hover:text-slate-800"
                  }`}
              >
                <Shield size={14} className={isLeadRole ? "text-[#bd1e1e]" : "text-slate-400"} />
                Lead Admin
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedRole("USER_ADMIN");
                  setAuthError(null);
                  setAuthSuccess(null);
                  setAuthMode("login");
                }}
                className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-bold transition-all ${!isLeadRole
                  ? "bg-white text-[#bd1e1e] shadow-xs border border-rose-100"
                  : "text-slate-500 hover:text-slate-800"
                  }`}
              >
                <Users size={14} className={!isLeadRole ? "text-[#bd1e1e]" : "text-slate-400"} />
                User Admin
              </button>
            </div>

            {/* Setup Notice for Lead Admin */}
            {isLeadSetupPending && (
              <div className="mb-5 p-3 rounded-xl bg-indigo-50/90 border border-indigo-200 text-xs text-indigo-900 flex items-start gap-2 animate-fade-in">
                <Sparkles size={16} className="text-indigo-600 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">Initial Lead Admin Registration</p>
                  <p className="text-[11px] text-indigo-700 mt-0.5 leading-relaxed">
                    No Lead Admin exists yet. Registering below permanently activates the primary Lead Admin account with immediate full access.
                  </p>
                </div>
              </div>
            )}

            {/* Feedback Banners */}
            {authError && (
              <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-start gap-2 animate-fade-in">
                <AlertCircle size={15} className="flex-shrink-0 mt-0.5 text-rose-600" />
                <span>{authError}</span>
              </div>
            )}

            {authSuccess && (
              <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-start gap-2 animate-fade-in">
                <CheckCircle2 size={15} className="flex-shrink-0 mt-0.5 text-emerald-600" />
                <span>{authSuccess}</span>
              </div>
            )}

            {/* ──────────────── FORM 1: LEAD ADMIN REGISTRATION ──────────────── */}
            {isLeadRole && isLeadSetupPending && authMode !== "forgot" && (
              <form onSubmit={handleRegister} className="flex flex-col gap-3.5">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Lead Admin Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={regFullName}
                    onChange={(e) => setRegFullName(e.target.value)}
                    placeholder="e.g. Lead Administrator"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-900 placeholder-slate-400 focus:bg-white focus:border-indigo-600 focus:ring-1 focus:ring-indigo-100 outline-none transition-all"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Lead Admin Work Email
                  </label>
                  <input
                    type="email"
                    required
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="lead.admin@company.com"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-900 placeholder-slate-400 focus:bg-white focus:border-indigo-600 focus:ring-1 focus:ring-indigo-100 outline-none transition-all"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Choose a Secure Password <span className="text-slate-400 font-normal">(min 6 characters)</span>
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-900 placeholder-slate-400 focus:bg-white focus:border-indigo-600 focus:ring-1 focus:ring-indigo-100 outline-none transition-all"
                  />
                </div>

                <button
                  type="submit"
                  disabled={authLoading}
                  className="mt-2 w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 active:scale-[0.99] transition-all disabled:opacity-50 shadow-md shadow-indigo-500/20"
                >
                  {authLoading ? <Loader2 size={14} className="animate-spin" /> : <Shield size={14} />}
                  {authLoading ? "Registering Lead Admin..." : "Register & Activate Lead Admin"}
                </button>
              </form>
            )}

            {/* ──────────────── FORM 2: LEAD ADMIN SIGN IN ──────────────── */}
            {isLeadRole && !isLeadSetupPending && authMode === "login" && (
              <form onSubmit={handleLogin} className="flex flex-col gap-3.5">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Lead Admin Email
                  </label>
                  <input
                    type="email"
                    required
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="lead.admin@company.com"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-900 placeholder-slate-400 focus:bg-white focus:border-indigo-600 focus:ring-1 focus:ring-indigo-100 outline-none transition-all"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] font-semibold text-slate-700">
                      Lead Admin Password
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode("forgot");
                        setForgotPhase("email");
                        setForgotEmail(loginEmail);
                        setAuthError(null);
                        setAuthSuccess(null);
                      }}
                      className="text-[11px] font-medium text-indigo-600 hover:text-indigo-800 transition-colors"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <input
                    type="password"
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-900 placeholder-slate-400 focus:bg-white focus:border-indigo-600 focus:ring-1 focus:ring-indigo-100 outline-none transition-all"
                  />
                </div>

                <button
                  type="submit"
                  disabled={authLoading}
                  className="mt-2 w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 active:scale-[0.99] transition-all disabled:opacity-50 shadow-md shadow-indigo-500/20"
                >
                  {authLoading ? <Loader2 size={14} className="animate-spin" /> : <Lock size={13} />}
                  {authLoading ? "Authenticating Lead Admin..." : "Sign In as Lead Admin"}
                </button>
              </form>
            )}

            {/* ──────────────── FORM 3: USER ADMIN SIGN IN ──────────────── */}
            {!isLeadRole && authMode === "login" && (
              <form onSubmit={handleLogin} className="flex flex-col gap-3.5">
                <div className="p-3 rounded-xl bg-blue-50/80 border border-blue-200/80 text-[11px] text-blue-900 leading-relaxed">
                  ℹ️ <strong>User Portal Credentials:</strong> Enter the same email and password you use to log in to the <strong>User Portal</strong>.

                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    User Portal Email
                  </label>
                  <input
                    type="email"
                    required
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="user@example.com"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-900 placeholder-slate-400 focus:bg-white focus:border-blue-600 focus:ring-1 focus:ring-blue-100 outline-none transition-all"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] font-semibold text-slate-700">
                      User Portal Password
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode("forgot");
                        setForgotPhase("email");
                        setForgotEmail(loginEmail);
                        setAuthError(null);
                        setAuthSuccess(null);
                      }}
                      className="text-[11px] font-medium text-blue-600 hover:text-blue-800 transition-colors"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <input
                    type="password"
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-900 placeholder-slate-400 focus:bg-white focus:border-blue-600 focus:ring-1 focus:ring-blue-100 outline-none transition-all"
                  />
                </div>

                <button
                  type="submit"
                  disabled={authLoading}
                  className="mt-2 w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 active:scale-[0.99] transition-all disabled:opacity-50 shadow-md shadow-blue-500/20"
                >
                  {authLoading ? <Loader2 size={14} className="animate-spin" /> : <Lock size={13} />}
                  {authLoading ? "Verifying Credentials..." : "Sign In as User Admin"}
                </button>
              </form>
            )}

            {/* ──────────────── FORM 4: USER ADMIN REGISTRATION (NO APPROVAL REQUIRED) ──────────────── */}
            {!isLeadRole && authMode === "register" && (
              <form onSubmit={handleRegister} className="flex flex-col gap-3.5">
                <div className="p-3 rounded-xl bg-blue-50/90 border border-blue-200 text-[11px] text-blue-900 leading-relaxed">
                  ℹ️ <strong>Instant Activation:</strong> Enter your User Portal account details. Your User Admin account will be activated immediately without requiring approval from the Lead Admin.
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={regFullName}
                    onChange={(e) => setRegFullName(e.target.value)}
                    placeholder="e.g. John Doe"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-900 placeholder-slate-400 focus:bg-white focus:border-blue-600 focus:ring-1 focus:ring-blue-100 outline-none transition-all"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    User Portal Email
                  </label>
                  <input
                    type="email"
                    required
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="user@example.com"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-900 placeholder-slate-400 focus:bg-white focus:border-blue-600 focus:ring-1 focus:ring-blue-100 outline-none transition-all"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    User Portal Password <span className="text-slate-400 font-normal">(min 6 characters)</span>
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-900 placeholder-slate-400 focus:bg-white focus:border-blue-600 focus:ring-1 focus:ring-blue-100 outline-none transition-all"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Reason for Admin Access <span className="text-rose-500">*</span>
                  </label>
                  <textarea
                    rows={2}
                    required
                    value={regNote}
                    onChange={(e) => setRegNote(e.target.value)}
                    placeholder="e.g., Compliance auditor reviewing Drive queries and source files"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-900 placeholder-slate-400 focus:bg-white focus:border-blue-600 focus:ring-1 focus:ring-blue-100 outline-none transition-all resize-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={authLoading}
                  className="mt-1 w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 active:scale-[0.99] transition-all disabled:opacity-50 shadow-md shadow-blue-500/20"
                >
                  {authLoading ? <Loader2 size={14} className="animate-spin" /> : <UserPlus size={14} />}
                  {authLoading ? "Submitting Request..." : "Submit User Admin Request"}
                </button>

                <div className="mt-3 pt-3 border-t border-slate-100 text-center">
                  <p className="text-[11px] text-slate-400">
                    Already submitted or approved?{" "}
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode("login");
                        setAuthError(null);
                        setAuthSuccess(null);
                      }}
                      className="text-blue-600 font-semibold hover:underline"
                    >
                      Sign In as User Admin
                    </button>
                  </p>
                </div>
              </form>
            )}

            {/* ──────────────── FORM 5: FORGOT PASSWORD ──────────────── */}
            {authMode === "forgot" && (
              <div className="flex flex-col gap-3.5">
                <div className="flex items-center gap-2 pb-1 border-b border-slate-100">
                  <KeyRound size={15} className={isLeadRole ? "text-indigo-600" : "text-blue-600"} />
                  <h3 className="text-xs font-bold text-slate-900">
                    {forgotPhase === "email" ? "Admin Password Reset" : "Verify Reset Code"}
                  </h3>
                </div>

                {forgotPhase === "email" ? (
                  <form onSubmit={handleAdminForgotPassword} className="flex flex-col gap-3">
                    <p className="text-[11px] text-slate-500">
                      Enter your registered email address. A 6-digit verification code will be dispatched to verify your identity.
                    </p>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        {isLeadRole ? "Lead Admin Email" : "User Portal Email"}
                      </label>
                      <div className="relative">
                        <input
                          type="email"
                          required
                          value={forgotEmail}
                          onChange={(e) => setForgotEmail(e.target.value)}
                          placeholder="admin@example.com"
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3.5 py-2 text-xs text-slate-900 placeholder-slate-400 focus:bg-white focus:border-indigo-600 outline-none transition-all"
                        />
                        <Mail size={14} className="absolute left-3 top-2.5 text-slate-400" />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={authLoading}
                      className="mt-1 w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 transition-all disabled:opacity-50 shadow-md shadow-indigo-500/20"
                    >
                      {authLoading ? <Loader2 size={14} className="animate-spin" /> : <KeyRound size={14} />}
                      {authLoading ? "Sending Code..." : "Send Verification Code"}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode("login");
                        setAuthError(null);
                        setAuthSuccess(null);
                      }}
                      className="text-[11px] text-slate-500 hover:text-slate-800 text-center mt-1"
                    >
                      Back to Sign In
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleAdminResetPassword} className="flex flex-col gap-3">
                    <p className="text-[11px] text-slate-500">
                      Enter the 6-digit verification code sent to <strong className="text-slate-800">{forgotEmail}</strong> and your new password.
                    </p>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        6-Digit Verification Code
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={6}
                        value={forgotCode}
                        onChange={(e) => setForgotCode(e.target.value)}
                        placeholder="123456"
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-center text-sm font-mono tracking-widest font-bold text-indigo-900 placeholder-slate-400 focus:bg-white focus:border-indigo-600 outline-none transition-all"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        New Password
                      </label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={forgotNewPassword}
                        onChange={(e) => setForgotNewPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-900 placeholder-slate-400 focus:bg-white focus:border-indigo-600 outline-none transition-all"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        Confirm New Password
                      </label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={forgotConfirmPassword}
                        onChange={(e) => setForgotConfirmPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-900 placeholder-slate-400 focus:bg-white focus:border-indigo-600 outline-none transition-all"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={authLoading}
                      className="mt-1 w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 transition-all disabled:opacity-50 shadow-md shadow-emerald-600/20"
                    >
                      {authLoading ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
                      {authLoading ? "Updating..." : "Update Password & Sign In"}
                    </button>

                    <div className="flex items-center justify-between text-[11px] mt-1 text-slate-500">
                      <button
                        type="button"
                        onClick={() => setForgotPhase("email")}
                        className="hover:underline"
                      >
                        Resend Code
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAuthMode("login");
                          setAuthError(null);
                          setAuthSuccess(null);
                        }}
                        className="hover:underline text-indigo-600 font-medium"
                      >
                        Back to Sign In
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ─────────────────────────────────────────────────────────────
  // RENDER: LEAD ADMIN DASHBOARD
  // ─────────────────────────────────────────────────────────────
  if (adminProfile.role === "SUPER_ADMIN") {
    const kpis = metricsData?.kpis || {};

    return (
      <div className="min-h-screen bg-[#f7f7f6] flex flex-col font-sans sm:h-dvh sm:min-h-0 sm:overflow-hidden">
        {renderAdminTopBar("LEAD ADMIN CONSOLE")}
        <div className="mx-auto grid w-full max-w-[1440px] flex-1 grid-cols-1 gap-3 p-3 animate-fade-in sm:min-h-0 sm:grid-cols-[160px_minmax(0,1fr)] sm:p-4 md:grid-cols-[210px_minmax(0,1fr)]">
          <aside className="flex flex-col gap-3 rounded-2xl bg-gradient-to-b from-violet-100/80 via-rose-50/70 to-slate-50 p-2 sm:min-h-0 sm:overflow-y-auto">
            <section className="flex flex-[1.25] flex-col rounded-2xl border border-violet-200/80 bg-white/90 p-3 shadow-sm">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2 className="text-xs font-bold text-slate-900">Console Scope</h2>
                <span className="rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[8px] font-bold tracking-wide text-[#9f1919]">
                  LEAD ADMIN
                </span>
              </div>
              <div className="mb-3 rounded-xl bg-slate-100/80 p-2">
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <span className="text-[9px] font-medium text-slate-600">Privacy Guardrail</span>
                  <span className="rounded-full bg-emerald-100 px-1.5 py-0.5 text-[8px] font-bold tracking-wide text-emerald-700">
                    ACTIVE
                  </span>
                </div>
                <p className="text-[9px] leading-relaxed text-slate-500">Queries &amp; answers redacted</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  loadMetrics();
                  loadUserTokens();
                }}
                disabled={isLoadingMetrics || isLoadingUserTokens}
                className="mt-auto flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#bd1e1e] px-2 py-1.5 text-[10px] font-semibold text-white transition-colors hover:bg-[#a71919] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <RefreshCw size={11} className={isLoadingMetrics || isLoadingUserTokens ? "animate-spin" : ""} />
                Refresh Telemetry
              </button>
            </section>

            <nav className="flex flex-[1.15] flex-col justify-between rounded-2xl border border-violet-200/80 bg-white/90 p-3 shadow-sm" aria-label="Portals">
              <h2 className="text-xs font-semibold text-slate-900">Portals</h2>
              <button
                type="button"
                onClick={onBackToUserPortal}
                className="flex w-full items-start gap-2 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-slate-50"
              >
                <User size={11} className="mt-0.5 flex-shrink-0 text-slate-600" />
                <span>
                  <span className="block text-[10px] font-medium text-slate-700">User Portal</span>
                  <span className="block text-[9px] text-slate-500">Drive &amp; AI chat</span>
                </span>
              </button>
              <div className="flex w-full items-start gap-2 rounded-lg bg-rose-50 px-2 py-1.5" aria-current="page">
                <Shield size={11} className="mt-0.5 flex-shrink-0 text-[#9f1919]" />
                <span>
                  <span className="block text-[10px] font-semibold text-[#9f1919]">Admin Portal</span>
                  <span className="block text-[9px] text-slate-500">Audit &amp; quotas</span>
                </span>
              </div>
              <button
                type="button"
                onClick={onGoToLanding}
                className="flex w-full items-start gap-2 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-slate-50"
              >
                <ArrowLeft size={11} className="mt-0.5 flex-shrink-0 text-slate-600" />
                <span>
                  <span className="block text-[10px] font-medium text-slate-700">Main Page</span>
                  <span className="block text-[9px] text-slate-500">Product overview</span>
                </span>
              </button>
            </nav>

            <section className="flex flex-1 flex-col rounded-2xl border border-violet-200/80 bg-white/90 p-3 shadow-sm">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-slate-700 text-[9px] font-semibold text-white">
                  {(adminProfile.full_name || adminProfile.email || "U").slice(0, 2).toUpperCase()}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[10px] font-semibold text-slate-900">
                    {adminProfile.full_name || adminProfile.email}
                  </p>
                  <p className="truncate text-[9px] text-slate-500">{adminProfile.email}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="mt-auto flex w-full items-center justify-center gap-1 rounded-lg bg-slate-100 px-2 py-1.5 text-[10px] font-semibold text-[#bd1e1e] transition-colors hover:bg-rose-50"
                title="Sign out of Admin Portal"
              >
                <LogOut size={11} />
                Sign Out
              </button>
            </section>
          </aside>

          <main className="flex min-w-0 flex-col gap-3 sm:min-h-0 sm:overflow-y-auto">
          {/* Top Header Card */}
          <div className="bg-white border border-slate-200/80 rounded-2xl p-3 shadow-xs flex flex-col md:flex-row md:items-center gap-3">
            <div className="flex items-center gap-3.5">
              <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-[#bd1e1e] text-white shadow-sm shadow-rose-900/15">
                <Cpu size={17} className="stroke-[2.2]" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="font-heading text-sm font-bold text-slate-900">
                    Lead Admin Control & Telemetry Console
                  </h1>
                </div>
                <p className="text-[10px] text-slate-500 mt-0.5">
                  Technical metrics: latency, token usage, cache hit/miss, and user token budget allocations.
                </p>
              </div>
            </div>
          </div>

          {/* Tab 1: Technical Metrics */}
          {superAdminTab === "metrics" && (
            <div className="flex flex-col gap-3">
              {/* Zero-Knowledge Privacy Notice */}
              <div className="flex items-center gap-2.5 rounded-xl border border-indigo-200/80 bg-indigo-50/70 p-3 text-[10px] text-indigo-900">
                <ShieldCheck size={16} className="flex-shrink-0 text-indigo-600" />
                <span>
                  <strong>Zero-Knowledge Lead Admin Privacy Guardrail:</strong> In compliance with security policy, query text and answer content of users are strictly redacted and never visible in the Lead Admin dashboard. Only technical telemetry is collected.
                </span>
              </div>

              {/* 5 KPI Metrics Cards */}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 min-[700px]:grid-cols-5">
                {/* Metric 1: Latency */}
                <div className="rounded-2xl border border-slate-200/80 bg-white p-3 shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-semibold text-slate-500">Average Latency</span>
                    <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                      <Clock size={14} />
                    </div>
                  </div>
                  <div className="mt-1.5 flex items-baseline gap-1.5">
                    <span className="text-lg font-extrabold text-slate-900">
                      {kpis.avg_latency_ms || 0}
                    </span>
                    <span className="text-[10px] font-semibold text-slate-400">ms</span>
                  </div>
                  <p className="mt-1 text-[9px] text-slate-400">End-to-end response time</p>
                </div>

                {/* Metric 2: Tokens Used */}
                <div className="rounded-2xl border border-slate-200/80 bg-white p-3 shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-semibold text-slate-500">Tokens Consumed</span>
                    <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-purple-50 text-purple-600">
                      <Zap size={14} />
                    </div>
                  </div>
                  <div className="mt-1.5 flex items-baseline gap-1.5">
                    <span className="text-lg font-extrabold text-slate-900">
                      {Number(kpis.total_tokens || 0).toLocaleString()}
                    </span>
                    <span className="text-[10px] font-semibold text-slate-400">tokens</span>
                  </div>
                  <p className="mt-1 text-[9px] text-slate-400">
                    P: {Number(kpis.prompt_tokens || 0).toLocaleString()} | C:{" "}
                    {Number(kpis.completion_tokens || 0).toLocaleString()}
                  </p>
                </div>

                {/* Metric 3: Estimated Gemini API Cost */}
                <div className="rounded-2xl border border-slate-200/80 bg-white p-3 shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-semibold text-slate-500">Application API Cost</span>
                    <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                      <DollarSign size={14} />
                    </div>
                  </div>
                  <div className="mt-1.5 flex items-baseline gap-1.5">
                    <span className="font-mono text-lg font-extrabold text-emerald-600">
                      {kpis.formatted_total_cost || `$${Number(kpis.total_cost_usd || 0).toFixed(4)}`}
                    </span>
                    <span className="text-[10px] font-semibold text-slate-400">USD</span>
                  </div>
                  <p className="mt-1 text-[9px] text-slate-400">
                    Gemini API standard rates
                  </p>
                </div>

                {/* Metric 4: Cache Hit Ratio */}
                <div className="rounded-2xl border border-slate-200/80 bg-white p-3 shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-semibold text-slate-500">Cache Hit Ratio</span>
                    <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                      <Database size={14} />
                    </div>
                  </div>
                  <div className="mt-1.5 flex items-baseline gap-1.5">
                    <span className="text-lg font-extrabold text-slate-900">
                      {kpis.cache_hit_ratio || 0}%
                    </span>
                    <span className="text-[9px] font-semibold text-emerald-600">
                      {kpis.cache_hits || 0} hits
                    </span>
                  </div>
                  <p className="mt-1 text-[9px] text-slate-400">
                    {kpis.cache_misses || 0} misses out of {kpis.total_queries || 0} queries
                  </p>
                </div>

                {/* Metric 5: API Calls vs Cache */}
                <div className="rounded-2xl border border-slate-200/80 bg-white p-3 shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-semibold text-slate-500">LLM API Calls</span>
                    <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
                      <Sparkles size={14} />
                    </div>
                  </div>
                  <div className="mt-1.5 flex items-baseline gap-1.5">
                    <span className="text-lg font-extrabold text-slate-900">
                      {kpis.api_calls || 0}
                    </span>
                    <span className="text-[9px] font-semibold text-slate-400">Gemini calls</span>
                  </div>
                  <p className="mt-1 text-[9px] text-slate-400">
                    {kpis.cache_served || 0} served free from cache
                  </p>
                </div>
              </div>

              {/* Logged-In Users & Session Breakdown */}
              <div className="flex flex-col gap-2 rounded-2xl border border-slate-200/80 bg-white p-3 shadow-xs">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-heading text-sm font-bold text-slate-900">
                      Registered & Logged-In Users
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      User emails connected through Google Drive and their query counts.
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-full border border-slate-200/60">
                    {metricsData?.logged_in_users?.length || 0} Users
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200/70 text-slate-400 font-semibold text-[11px]">
                        <th className="py-2.5 px-3">User Email</th>
                        <th className="py-2.5 px-3">First Joined</th>
                        <th className="py-2.5 px-3">Queries Executed</th>
                        <th className="py-2.5 px-3">Last Active</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-700">
                      {metricsData?.logged_in_users?.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="py-6 text-center text-slate-400 text-xs">
                            No user sessions recorded yet.
                          </td>
                        </tr>
                      ) : (
                        metricsData?.logged_in_users?.map((u, i) => (
                          <tr key={i} className="hover:bg-slate-50/60">
                            <td className="py-2.5 px-3 font-semibold text-slate-900 flex items-center gap-2">
                              <span className="w-2 h-2 rounded-full bg-emerald-500" />
                              {u.email}
                            </td>
                            <td className="py-2.5 px-3 text-slate-500">{u.first_joined}</td>
                            <td className="py-2.5 px-3 font-medium text-slate-800">
                              {u.queries_executed}
                            </td>
                            <td className="py-2.5 px-3 text-slate-500">{u.last_active}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Technical Telemetry Event Log */}
              <div className="flex flex-col gap-2 rounded-2xl border border-slate-200/80 bg-white p-3 shadow-xs">
                <div>
                  <h3 className="font-heading text-sm font-bold text-slate-900">
                    Real-Time Technical Telemetry Logs
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Detailed performance breakdowns: execution latency, token counts, cache hit status, and API execution.
                  </p>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200/70 text-slate-400 font-semibold text-[11px]">
                        <th className="py-2.5 px-3">Timestamp</th>
                        <th className="py-2.5 px-3">User Email</th>
                        <th className="py-2.5 px-3">Latency</th>
                        <th className="py-2.5 px-3">Tokens (P / C / Tot)</th>
                        <th className="py-2.5 px-3">Cost</th>
                        <th className="py-2.5 px-3">Cache Status</th>
                        <th className="py-2.5 px-3">AI Provider</th>
                        <th className="py-2.5 px-3">Intent</th>
                        <th className="py-2.5 px-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-700">
                      {metricsData?.telemetry_logs?.length === 0 ? (
                        <tr>
                          <td colSpan={9} className="py-8 text-center text-slate-400 text-xs">
                            No query telemetry logged yet. Execute queries in the User Portal to view live telemetry.
                          </td>
                        </tr>
                      ) : (
                        metricsData?.telemetry_logs?.map((log) => (
                          <tr key={log.id} className="hover:bg-slate-50/60 font-mono text-[11px]">
                            <td className="py-2.5 px-3 text-slate-500 font-sans">{log.timestamp}</td>
                            <td className="py-2.5 px-3 text-slate-900 font-sans font-medium">
                              {log.user_email}
                            </td>
                            <td className="py-2.5 px-3">
                              <span
                                className={`px-1.5 py-0.5 rounded font-semibold ${log.latency_ms < 1000
                                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                  : log.latency_ms < 5000
                                    ? "bg-blue-50 text-blue-700 border border-blue-200"
                                    : "bg-amber-50 text-amber-700 border border-amber-200"
                                  }`}
                              >
                                {log.latency_ms} ms
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-slate-600">
                              {log.prompt_tokens} / {log.completion_tokens} /{" "}
                              <strong>{log.total_tokens}</strong>
                            </td>
                            <td className="py-2.5 px-3">
                              <span
                                className={`font-mono text-[11px] font-semibold ${(log.cost_usd || 0) > 0 ? "text-emerald-700" : "text-slate-400"
                                  }`}
                              >
                                {log.cost_formatted || `$${Number(log.cost_usd || 0).toFixed(5)}`}
                              </span>
                            </td>
                            <td className="py-2.5 px-3">
                              {log.cache_hit ? (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                  CACHE HIT
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                                  MISS
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-3">
                              {log.api_called ? (
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                  log.billing_source === "user"
                                    ? "bg-indigo-50 text-indigo-800 border-indigo-200"
                                    : "bg-amber-50 text-amber-800 border-amber-200"
                                }`}>
                                  {log.billing_source === "user"
                                    ? `${log.provider || "BYOK"} · ${log.model || ""}`
                                    : log.provider || "Platform"}
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-50 text-slate-500 border border-slate-200">
                                  SKIPPED
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-3 font-sans text-slate-600">{log.intent}</td>
                            <td className="py-2.5 px-3 text-right">
                              <button
                                type="button"
                                onClick={() => handleDeleteTelemetry(log.id)}
                                disabled={deletingTelemetryId === log.id}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-rose-600 bg-rose-50 border border-rose-200 hover:bg-rose-100 hover:text-rose-700 transition-all disabled:opacity-50"
                                title={`Permanently delete telemetry log #${log.id}`}
                              >
                                {deletingTelemetryId === log.id ? (
                                  <Loader2 size={11} className="animate-spin text-rose-600" />
                                ) : (
                                  <Trash2 size={11} className="text-rose-500" />
                                )}
                                <span>Delete</span>
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* Tab 2: User Token Allocation & Usage */}
          {superAdminTab === "tokens" && (
            <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-xs flex flex-col gap-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="font-heading text-sm font-bold text-slate-900 flex items-center gap-2">
                    <Coins size={16} className="text-indigo-600" />
                    User Token Allocation & Consumption Monitor
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    View real-time tokens consumed by each user and allocate or update token allowances.
                  </p>
                </div>
                <div className="flex items-center gap-2.5">
                  <div className="relative">
                    <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Search user email or name..."
                      value={userTokenSearch}
                      onChange={(e) => setUserTokenSearch(e.target.value)}
                      className="w-56 bg-slate-50 border border-slate-200 rounded-xl pl-8 pr-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 outline-none focus:border-indigo-500"
                    />
                  </div>
                  <button
                    onClick={() => loadUserTokens()}
                    disabled={isLoadingUserTokens}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-700 bg-slate-50 border border-slate-200 hover:bg-slate-100 transition-all"
                  >
                    <RefreshCw size={12} className={isLoadingUserTokens ? "animate-spin text-indigo-600" : ""} />
                    Refresh
                  </button>
                </div>
              </div>

              {/* System Cost & Consumption Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-500">Application API Cost</span>
                    <div className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center">
                      <DollarSign size={14} />
                    </div>
                  </div>
                  <div className="mt-2 flex items-baseline gap-1.5">
                    <span className="text-xl font-bold font-mono text-emerald-700">
                      {systemSummary?.cost_formatted || `$${Number(systemSummary?.total_cost_usd || 0).toFixed(4)}`}
                    </span>
                    <span className="text-[11px] text-slate-400">USD</span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">Platform-billed usage only</p>
                </div>

                <div className="p-4 rounded-xl bg-indigo-50/70 border border-indigo-100">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-indigo-800">User-key usage</span>
                    <div className="w-7 h-7 rounded-lg bg-white text-indigo-700 flex items-center justify-center">
                      <KeyRound size={14} />
                    </div>
                  </div>
                  <div className="mt-2 flex items-baseline gap-1.5">
                    <span className="text-xl font-bold font-mono text-indigo-900">
                      {(systemSummary?.byok_tokens || 0).toLocaleString()}
                    </span>
                    <span className="text-[11px] text-indigo-500">tokens</span>
                  </div>
                  <p className="text-[11px] text-indigo-600 mt-0.5">
                    Known provider-reported/estimated cost: {systemSummary?.byok_cost_formatted || "$0.0000"}
                    {systemSummary?.byok_cost_unavailable_queries > 0
                      ? ` · ${systemSummary.byok_cost_unavailable_queries} unavailable`
                      : ""}
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-500">Total Tokens Consumed</span>
                    <div className="w-7 h-7 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center">
                      <Zap size={14} />
                    </div>
                  </div>
                  <div className="mt-2 flex items-baseline gap-1.5">
                    <span className="text-xl font-bold font-mono text-slate-900">
                      {(systemSummary?.total_tokens_consumed || 0).toLocaleString()}
                    </span>
                    <span className="text-[11px] text-slate-400">tokens</span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">Application-billed tokens only</p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-500">Monitored User Accounts</span>
                    <div className="w-7 h-7 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center">
                      <Users size={14} />
                    </div>
                  </div>
                  <div className="mt-2 flex items-baseline gap-1.5">
                    <span className="text-xl font-bold font-mono text-slate-900">
                      {userTokenList.length}
                    </span>
                    <span className="text-[11px] text-slate-400">active users</span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">All accounts with token allowances</p>
                </div>
              </div>

              {authSuccess && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 flex items-center gap-2">
                  <CheckCircle2 size={14} className="text-emerald-600 flex-shrink-0" />
                  <span>{authSuccess}</span>
                </div>
              )}
              {authError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-center gap-2">
                  <AlertCircle size={14} className="text-rose-600 flex-shrink-0" />
                  <span>{authError}</span>
                </div>
              )}

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-400 font-semibold text-[11px]">
                      <th className="py-3 px-3">User</th>
                      <th className="py-3 px-3">Queries</th>
                      <th className="py-3 px-3">Tokens Consumed</th>
                      <th className="py-3 px-3">Platform Cost (USD)</th>
                      <th className="py-3 px-3">Tokens Remaining</th>
                      <th className="py-3 px-3">Duration & Expiry</th>
                      <th className="py-3 px-3">Current Allowance</th>
                      <th className="py-3 px-3 min-w-[340px]">Update Allowance & Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {userTokenList.filter((u) => {
                      const q = userTokenSearch.toLowerCase().trim();
                      if (!q) return true;
                      return (
                        (u.email || "").toLowerCase().includes(q) ||
                        (u.full_name || "").toLowerCase().includes(q)
                      );
                    }).length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-10 text-center text-slate-400 text-xs">
                          {userTokenSearch
                            ? `No users match "${userTokenSearch}".`
                            : "No users found in database."}
                        </td>
                      </tr>
                    ) : (
                      userTokenList
                        .filter((u) => {
                          const q = userTokenSearch.toLowerCase().trim();
                          if (!q) return true;
                          return (
                            (u.email || "").toLowerCase().includes(q) ||
                            (u.full_name || "").toLowerCase().includes(q)
                          );
                        })
                        .map((u) => {
                          const isAssigning = assigningUserId === u.user_id;
                          const isLow = u.tokens_left <= 5000;
                          const isExpired = !!u.is_expired;
                          const startDateStr = u.tokens_assigned_at
                            ? new Date(u.tokens_assigned_at).toLocaleDateString(undefined, {
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                            })
                            : (u.created_at
                              ? new Date(u.created_at).toLocaleDateString(undefined, {
                                month: "short",
                                day: "numeric",
                                year: "numeric",
                              })
                              : "N/A");
                          const expiryDateStr = u.token_expires_at
                            ? new Date(u.token_expires_at).toLocaleDateString(undefined, {
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                            })
                            : "No expiry";

                          const savedTokensStr = String(u.assigned_tokens ?? 0);
                          const currentTokensStr = tokenAssignInputs[u.user_id] !== undefined
                            ? String(tokenAssignInputs[u.user_id]).trim()
                            : savedTokensStr;
                          const savedDurationStr = String(u.subscription_duration || "1_month");
                          const currentDurationStr = String(tokenAssignDurations[u.user_id] || savedDurationStr);

                          const isChanged = currentTokensStr !== savedTokensStr || currentDurationStr !== savedDurationStr;
                          return (
                            <tr key={u.user_id} className="hover:bg-slate-50/70">
                              <td className="py-3 px-3">
                                <p className="font-semibold text-slate-900">{u.full_name || "User"}</p>
                                <p className="text-[11px] text-slate-500 font-mono">{u.email}</p>
                              </td>
                              <td className="py-3 px-3 font-semibold text-slate-800">
                                {u.query_count?.toLocaleString() || 0}
                              </td>
                              <td className="py-3 px-3">
                                <span className="font-mono font-bold text-slate-900">
                                  {u.tokens_consumed?.toLocaleString() || 0}
                                </span>
                              </td>
                              <td className="py-3 px-3">
                                <span className="font-mono font-bold text-emerald-700">
                                  {u.cost_formatted || `$${Number(u.estimated_cost_usd || 0).toFixed(4)}`}
                                </span>
                                <p className="mt-1 whitespace-nowrap text-[9px] text-indigo-600">
                                  BYOK: {(u.byok_tokens || 0).toLocaleString()} tokens ·{" "}
                                  {u.byok_cost_unavailable_queries > 0
                                    ? "some costs unavailable"
                                    : `$${Number(u.byok_estimated_cost_usd || 0).toFixed(4)}`}
                                </p>
                              </td>
                              <td className="py-3 px-3">
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[11px] font-mono font-bold ${isExpired
                                    ? "bg-rose-100 text-rose-800 border border-rose-300"
                                    : isLow
                                      ? "bg-amber-50 text-amber-700 border border-amber-200"
                                      : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                    }`}
                                >
                                  {isExpired ? "0 (Expired)" : (u.tokens_left?.toLocaleString() || 0)}
                                </span>
                              </td>
                              <td className="py-3 px-3">
                                <div className="flex flex-col gap-0.5 whitespace-nowrap">
                                  <span className="text-[11px] font-semibold text-slate-800 capitalize">
                                    {(u.subscription_duration || "1_month").replace("_", " ")}
                                  </span>
                                  <span className="text-[10px] font-mono text-slate-500">
                                    Start: {startDateStr}
                                  </span>
                                  <span className={`text-[10px] font-mono font-medium ${isExpired ? "text-rose-600 font-bold" : "text-slate-400"}`}>
                                    {isExpired ? "Expired" : `Exp: ${expiryDateStr}`}
                                  </span>
                                </div>
                              </td>
                              <td className="py-3 px-3 font-mono text-slate-700">
                                {u.assigned_tokens > 0 ? u.assigned_tokens.toLocaleString() : "Not allocated"}
                              </td>
                              <td className="py-3 px-3">
                                {!u.assigned_tokens && !expandedAllocateUsers[u.user_id] ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setExpandedAllocateUsers((prev) => ({
                                        ...prev,
                                        [u.user_id]: true,
                                      }))
                                    }
                                    className="h-8 inline-flex items-center gap-1.5 px-3 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white transition-all shadow-xs"
                                  >
                                    <Coins size={13} />
                                    <span>Allocate Tokens</span>
                                  </button>
                                ) : (
                                  <div className="flex items-center gap-2 flex-nowrap whitespace-nowrap">
                                    <input
                                      type="number"
                                      min="0"
                                      step="1000"
                                      value={tokenAssignInputs[u.user_id] ?? (u.assigned_tokens || "")}
                                      onChange={(e) =>
                                        setTokenAssignInputs((prev) => ({
                                          ...prev,
                                          [u.user_id]: e.target.value,
                                        }))
                                      }
                                      className="w-24 h-8 bg-white border border-slate-200 rounded-lg px-2.5 text-xs font-mono text-slate-800 outline-none focus:border-indigo-500 transition-colors"
                                      placeholder="Tokens"
                                    />
                                    <select
                                      value={tokenAssignDurations[u.user_id] ?? u.subscription_duration ?? "1_month"}
                                      onChange={(e) =>
                                        setTokenAssignDurations((prev) => ({
                                          ...prev,
                                          [u.user_id]: e.target.value,
                                        }))
                                      }
                                      className="h-8 bg-white border border-slate-200 rounded-lg px-2 text-xs text-slate-700 outline-none focus:border-indigo-500 transition-colors"
                                    >
                                      <option value="1_week">1 Week</option>
                                      <option value="3_weeks">3 Weeks</option>
                                      <option value="1_month">1 Month</option>
                                      <option value="6_months">6 Months</option>
                                      <option value="1_year">1 Year</option>
                                    </select>
                                    <button
                                      type="button"
                                      onClick={() => handleAssignTokens(u.user_id)}
                                      disabled={isAssigning}
                                      className="h-8 inline-flex items-center gap-1.5 px-3 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white transition-all shadow-xs disabled:opacity-50"
                                    >
                                      {isAssigning ? (
                                        <Loader2 size={13} className="animate-spin" />
                                      ) : (
                                        <Check size={13} />
                                      )}
                                      <span>{isAssigning ? "Saving..." : "Save"}</span>
                                    </button>
                                  </div>
                                )}
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteUser(u)}
                                    disabled={deletingUserId === u.user_id}
                                    className="h-8 inline-flex items-center gap-1.5 px-3 rounded-lg text-xs font-semibold text-rose-600 bg-rose-50 border border-rose-200 hover:bg-rose-100 hover:text-rose-700 transition-all disabled:opacity-50"
                                    title={`Permanently delete user ${u.email}`}
                                  >
                                    {deletingUserId === u.user_id ? (
                                      <Loader2 size={12} className="animate-spin text-rose-600" />
                                    ) : (
                                      <Trash2 size={12} className="text-rose-500" />
                                    )}
                                    <span>Delete</span>
                                  </button>
                              </td>
                            </tr>
                          );
                        })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
          </main>
      </div>
      </div>
    );
  }

  // ─────────────────────────────────────────────────────────────
  // RENDER: USER ADMIN AUDIT DASHBOARD
  // ─────────────────────────────────────────────────────────────
  const assignedTokens = tokenStats?.assigned_tokens ?? 0;
  const consumedTokens = tokenStats?.tokens_consumed ?? 0;
  const isExpired = Boolean(tokenStats?.is_expired);
  const remainingTokens = isExpired
    ? 0
    : (tokenStats?.tokens_left !== undefined
        ? tokenStats.tokens_left
        : Math.max(0, assignedTokens - consumedTokens));
  const remainingPercent = assignedTokens > 0
    ? Math.min((remainingTokens / assignedTokens) * 100, 100)
    : 0;
  const [planCount, planUnit = "month"] = (tokenStats?.subscription_duration || "1_month").replace(/s$/, "").split("_");
  const subscriptionPlan = `${planCount}-${planUnit.charAt(0).toUpperCase()}${planUnit.slice(1)} Plan`;
  const elapsedSyncMinutes = lastAuditSyncAt === null
    ? null
    : Math.floor((Date.now() - lastAuditSyncAt) / 60000);
  const syncLabel = elapsedSyncMinutes === null
    ? "Waiting for first sync"
    : elapsedSyncMinutes < 1
      ? "Synced just now"
      : elapsedSyncMinutes < 60
        ? `Synced ${elapsedSyncMinutes}m ago`
        : `Synced ${Math.floor(elapsedSyncMinutes / 60)}h ago`;

  const filteredAudits = userAudits.filter((a) => {
    const q = auditSearch.toLowerCase().trim();
    if (!q) return true;
    return (
      (a.query_asked || "").toLowerCase().includes(q) ||
      (a.responding_file_name || "").toLowerCase().includes(q)
    );
  });

  return (
    <div className="min-h-screen bg-[#f7f7f6] flex flex-col font-sans md:h-dvh md:min-h-0 md:overflow-hidden">
      {renderAdminTopBar("USER ADMIN AUDITOR")}
      <div className="mx-auto grid w-full max-w-[1440px] flex-1 grid-cols-1 gap-3 p-3 animate-fade-in sm:p-4 md:min-h-0 md:grid-cols-[210px_minmax(0,1fr)]">
        <aside className="flex flex-col gap-3 rounded-2xl bg-gradient-to-b from-violet-100/80 via-rose-50/70 to-slate-50 p-2 md:min-h-0 md:overflow-y-auto">
          <section className="flex flex-[1.75] flex-col rounded-2xl border border-violet-200/80 bg-white/90 p-3 shadow-sm">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="text-xs font-bold text-slate-900">Audit Scope</h2>
              <span className="rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[8px] font-bold tracking-wide text-[#9f1919]">
                USER ADMIN
              </span>
            </div>
            <div className="mb-2 rounded-xl bg-slate-100/80 p-2">
              <div className="mb-1.5 flex items-center justify-between text-[10px]">
                <span className="font-medium text-slate-600">Quota Remaining</span>
                <span className="font-mono font-bold text-emerald-700">
                  {tokenStats ? `${remainingPercent.toFixed(1)}%` : "..."}
                </span>
              </div>
              <div
                className="mb-1.5 h-2 overflow-hidden rounded-full bg-white"
                role="progressbar"
                aria-label="Quota remaining"
                aria-valuenow={Math.round(remainingPercent)}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div
                  className={`h-full rounded-full transition-all ${isExpired ? "bg-rose-500" : "bg-emerald-500"}`}
                  style={{ width: `${remainingPercent}%` }}
                />
              </div>
              <p className="text-[9px] font-mono text-slate-500">
                {tokenStats ? remainingTokens.toLocaleString() : "..."} / {tokenStats ? assignedTokens.toLocaleString() : "..."}
              </p>
            </div>
            <div className="mb-2 grid grid-cols-2 gap-2">
              <div className="rounded-lg bg-violet-100/70 px-2 py-1.5">
                <p className="text-[9px] text-slate-600">Prompt</p>
                <p className="font-mono text-[10px] font-semibold text-slate-900">
                  {tokenStats?.prompt_tokens?.toLocaleString() ?? "..."}
                </p>
              </div>
              <div className="rounded-lg bg-violet-100/70 px-2 py-1.5">
                <p className="text-[9px] text-slate-600">Completion</p>
                <p className="font-mono text-[10px] font-semibold text-slate-900">
                  {tokenStats?.completion_tokens?.toLocaleString() ?? "..."}
                </p>
              </div>
            </div>
            <div className="mb-2 rounded-lg border border-indigo-100 bg-indigo-50/70 px-2 py-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[9px] font-semibold text-indigo-800">Your AI provider usage</span>
                <span className="font-mono text-[9px] font-semibold text-indigo-900">
                  {(tokenStats?.byok_tokens || 0).toLocaleString()} tokens
                </span>
              </div>
              <p className="mt-0.5 text-[9px] text-indigo-700">
                Known provider-reported/estimated cost: ${Number(tokenStats?.byok_estimated_cost_usd || 0).toFixed(4)}
                {tokenStats?.byok_cost_unavailable_queries > 0
                  ? ` · Cost unavailable for ${tokenStats.byok_cost_unavailable_queries} request(s)`
                  : ""}
              </p>
            </div>
            <div className="mt-auto">
              <button
                type="button"
                onClick={() => loadUserAudits()}
                disabled={isLoadingAudits}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#bd1e1e] px-2 py-1.5 text-[10px] font-semibold text-white transition-colors hover:bg-[#a71919] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <RefreshCw size={11} className={isLoadingAudits ? "animate-spin" : ""} />
                Refresh Audits
              </button>
              <p className="mt-1.5 text-center text-[9px] text-slate-500">{syncLabel}</p>
            </div>
          </section>

          <nav className="flex flex-[1.45] flex-col justify-between rounded-2xl border border-violet-200/80 bg-white/90 p-3 shadow-sm" aria-label="Portals">
            <h2 className="text-xs font-semibold text-slate-900">Portals</h2>
            <button
              type="button"
              onClick={onBackToUserPortal}
              className="flex w-full items-start gap-2 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-slate-50"
            >
              <User size={11} className="mt-0.5 flex-shrink-0 text-slate-600" />
              <span>
                <span className="block text-[10px] font-medium text-slate-700">User Portal</span>
                <span className="block text-[9px] text-slate-500">Drive &amp; AI chat</span>
              </span>
            </button>
            <div className="flex w-full items-start gap-2 rounded-lg bg-rose-50 px-2 py-1.5" aria-current="page">
              <Shield size={11} className="mt-0.5 flex-shrink-0 text-[#9f1919]" />
              <span>
                <span className="block text-[10px] font-semibold text-[#9f1919]">Admin Portal</span>
                <span className="block text-[9px] text-slate-500">Audit &amp; quotas</span>
              </span>
            </div>
            <button
              type="button"
              onClick={onGoToLanding}
              className="flex w-full items-start gap-2 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-slate-50"
            >
              <ArrowLeft size={11} className="mt-0.5 flex-shrink-0 text-slate-600" />
              <span>
                <span className="block text-[10px] font-medium text-slate-700">Main Page</span>
                <span className="block text-[9px] text-slate-500">Product overview</span>
              </span>
            </button>
          </nav>

          <section className="flex flex-1 flex-col rounded-2xl border border-violet-200/80 bg-white/90 p-3 shadow-sm">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-slate-700 text-[9px] font-semibold text-white">
                {(adminProfile.full_name || adminProfile.email || "U").slice(0, 2).toUpperCase()}
              </span>
              <div className="min-w-0">
                <p className="truncate text-[10px] font-semibold text-slate-900">
                  {adminProfile.full_name || adminProfile.email}
                </p>
                <p className="truncate text-[9px] text-slate-500">{adminProfile.email}</p>
              </div>
            </div>
            <div className="my-2 flex items-center justify-between rounded-lg bg-violet-100/70 px-2 py-1.5">
              <span className="text-[9px] font-medium text-slate-600">{subscriptionPlan}</span>
              <span className={`rounded-full px-2 py-0.5 text-[9px] font-semibold ${isExpired ? "bg-rose-100 text-rose-700" : "bg-emerald-100 text-emerald-700"}`}>
                {isExpired ? "Expired" : "Active"}
              </span>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="mt-auto flex w-full items-center justify-center gap-1 rounded-lg bg-slate-100 px-2 py-1.5 text-[10px] font-semibold text-[#bd1e1e] transition-colors hover:bg-rose-50"
              title="Sign out of Admin Portal"
            >
              <LogOut size={11} />
              Sign Out
            </button>
          </section>
        </aside>

        <main className="flex min-w-0 flex-col gap-3 md:min-h-0 md:overflow-y-auto">
          <section className="flex items-start gap-3 rounded-2xl border border-slate-200/80 bg-white p-3 shadow-xs sm:p-4">
            <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-[#bd1e1e] text-white shadow-sm shadow-red-900/15">
              <FileText size={17} />
            </div>
            <div className="min-w-0">
              <h1 className="font-heading text-sm font-bold text-slate-900 sm:text-base">
                User Admin Query Activity &amp; Analysis Audit
              </h1>
              <p className="mt-0.5 text-[10px] leading-relaxed text-slate-500 sm:text-[11px]">
                Review your questions asked, token usage breakdown, analyzed files, and the primary responding document for each query across your connected Google Drive files.
              </p>
              <p className="mt-1 text-[9px] text-slate-400">
                Logged in as: <strong className="font-semibold text-slate-600">{adminProfile.email}</strong>
                {adminProfile.full_name ? ` (${adminProfile.full_name})` : ""}
              </p>
            </div>
          </section>

          <section className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-4">
            <div className="rounded-2xl border border-slate-200/80 bg-white p-3 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-semibold text-slate-500">Tokens Left</span>
                <div className={`flex h-7 w-7 items-center justify-center rounded-lg ${isExpired ? "bg-rose-50 text-rose-600" : "bg-emerald-50 text-emerald-600"}`}>
                  <Coins size={14} />
                </div>
              </div>
              <div className="mt-1.5 flex items-baseline gap-1.5">
                <span className={`font-mono text-lg font-bold ${isExpired ? "text-rose-600" : "text-emerald-600"}`}>
                  {tokenStats ? remainingTokens.toLocaleString() : "..."}
                </span>
                <span className="text-[10px] text-slate-400">available</span>
              </div>
              <p className="mt-0.5 text-[9px] leading-relaxed text-slate-500">Remaining balance (Quota - Consumed)</p>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-white p-3 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-semibold text-slate-500">Tokens Consumed</span>
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
                  <Activity size={14} />
                </div>
              </div>
              <div className="mt-1.5 flex items-baseline gap-1.5">
                <span className="font-mono text-lg font-bold text-slate-900">
                  {tokenStats ? consumedTokens.toLocaleString() : "..."}
                </span>
                <span className="text-[10px] text-slate-400">total used</span>
              </div>
              <p className="mt-0.5 text-[9px] leading-relaxed text-slate-500">Combined prompt (P) &amp; completion (C) tokens</p>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-white p-3 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-semibold text-slate-500">Assigned Quota</span>
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                  <Zap size={14} />
                </div>
              </div>
              <div className="mt-1.5 flex items-baseline gap-1.5">
                <span className="font-mono text-lg font-bold text-slate-900">
                  {tokenStats ? assignedTokens.toLocaleString() : "..."}
                </span>
                <span className="text-[10px] text-slate-400">allocated</span>
              </div>
              <p className="mt-0.5 text-[9px] leading-relaxed text-slate-500">Total quota assigned by Lead Admin</p>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-white p-3 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-semibold text-slate-500">Subscription</span>
                <div className={`flex h-7 w-7 items-center justify-center rounded-lg ${isExpired ? "bg-rose-50 text-rose-600" : "bg-rose-50 text-[#bd1e1e]"}`}>
                  <Clock size={14} />
                </div>
              </div>
              <div className="mt-1.5 flex flex-wrap items-baseline gap-1.5">
                <span className="text-sm font-bold capitalize text-slate-900">
                  {(tokenStats?.subscription_duration || "1_month").replace("_", " ")}
                </span>
                <span className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold ${isExpired ? "bg-rose-100 text-rose-800" : "bg-emerald-100 text-emerald-800"}`}>
                  {isExpired ? "Expired" : "Active"}
                </span>
              </div>
              <p className={`mt-0.5 text-[9px] font-mono ${isExpired ? "font-semibold text-rose-600" : "text-slate-500"}`}>
                {tokenStats?.token_expires_at
                  ? `Exp: ${new Date(tokenStats.token_expires_at).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}`
                  : "No expiry set"}
              </p>
            </div>
          </section>

          <section className="min-w-0 rounded-2xl border border-slate-200/80 bg-white p-3 shadow-xs sm:p-4">
            <div className="mb-2 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="flex items-center gap-2 font-heading text-xs font-bold text-slate-900">
                Document Query Audit Records
                <span className="rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[9px] font-semibold text-slate-500">
                  {filteredAudits.length}
                </span>
              </h2>
              <div className="relative w-full sm:max-w-[220px]">
                <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search queries or files..."
                  value={auditSearch}
                  onChange={(e) => setAuditSearch(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-[10px] text-slate-800 outline-none transition-colors placeholder:text-slate-400 focus:border-[#bd1e1e] focus:bg-white"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] table-fixed border-collapse text-left text-[10px] md:min-w-0">
                <thead>
                  <tr className="border-b border-slate-200 text-[9px] font-semibold text-slate-500">
                    <th className="w-[17%] px-2 py-2">Timestamp</th>
                    <th className="w-[23%] px-2 py-2">Query Asked</th>
                    <th className="w-[13%] px-2 py-2">Tokens</th>
                    <th className="w-[23%] px-2 py-2">Responding File</th>
                    <th className="w-[24%] px-2 py-2">Files Analyzed</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {filteredAudits.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-3 py-10 text-center text-[10px] text-slate-400">
                        {auditSearch
                          ? `No audit records match "${auditSearch}".`
                          : "No query activity recorded for your account yet. Submit questions in the User Portal to populate this audit log."}
                      </td>
                    </tr>
                  ) : (
                    filteredAudits.map((a) => (
                      <tr key={a.id} className="align-top transition-colors hover:bg-slate-50/70">
                        <td className="break-words px-2 py-2.5 font-mono text-[9px] text-slate-500">
                          {a.timestamp}
                        </td>
                        <td className="break-words px-2 py-2.5">
                          <p className="font-semibold text-slate-900">{a.query_asked}</p>
                          {a.answer_snippet && (
                            <p className="mt-1 line-clamp-2 text-[9px] text-slate-500">{a.answer_snippet}</p>
                          )}
                          <span className="mt-1 block text-[9px] text-slate-400">
                            {a.billing_source === "user"
                              ? `BYOK · ${a.provider || "provider"} · ${
                                  a.estimated_cost_usd === null || a.estimated_cost_usd === undefined
                                    ? "cost unavailable"
                                    : `${a.cost_basis === "provider" ? "reported" : "estimated"} $${Number(a.estimated_cost_usd).toFixed(6)}`
                                }`
                              : "Application provider · platform quota"}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-2 py-2.5">
                          <div className="flex flex-col">
                            <span className="font-mono text-[10px] font-semibold text-slate-900">
                              {(a.total_tokens || 0).toLocaleString()}
                            </span>
                            <span
                              className="font-mono text-[9px] text-slate-400"
                              title={`P = Prompt Tokens: ${(a.prompt_tokens || 0).toLocaleString()} | C = Completion Tokens: ${(a.completion_tokens || 0).toLocaleString()}`}
                            >
                              P: {(a.prompt_tokens || 0).toLocaleString()} | C: {(a.completion_tokens || 0).toLocaleString()}
                            </span>
                          </div>
                        </td>
                        <td className="break-words px-2 py-2.5">
                          <span className="inline-flex max-w-full items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-1 text-[9px] font-semibold text-emerald-800">
                            <FileText size={10} className="flex-shrink-0 text-emerald-600" />
                            <span className="truncate">{a.responding_file_name}</span>
                          </span>
                        </td>
                        <td className="px-2 py-2.5">
                          <div className="flex flex-wrap gap-1">
                            {a.files_analyzed && a.files_analyzed.length > 0 ? (
                              a.files_analyzed.map((f, i) => (
                                <span
                                  key={i}
                                  className="max-w-full truncate rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[9px] font-medium text-slate-600"
                                  title={f}
                                >
                                  {f}
                                </span>
                              ))
                            ) : (
                              <span className="text-[9px] text-slate-500">Auto-discovered</span>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
