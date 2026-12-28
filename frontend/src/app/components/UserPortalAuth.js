"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Lock,
  Mail,
  User,
  ArrowRight,
  KeyRound,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  Loader2,
  Eye,
  EyeOff,
  Sparkles,
  FolderCog,
} from "lucide-react";
import { BACKEND_URL } from "../utils/backendUrl";

async function parseAuthJsonResponse(res, fallbackMessage) {
  const contentType = res.headers.get("content-type") || "";
  const rawText = await res.text();
  if (!contentType.includes("application/json")) {
    throw new Error(
      `Backend returned non-JSON response (HTTP ${res.status}) from ${res.url || BACKEND_URL}. ` +
      `Verify that the backend service is running and NEXT_PUBLIC_BACKEND_URL is set correctly.`
    );
  }
  try {
    const data = JSON.parse(rawText);
    if (!res.ok) {
      throw new Error(data.detail || fallbackMessage);
    }
    return data;
  } catch (err) {
    if (!res.ok || err instanceof SyntaxError) {
      throw new Error(err instanceof SyntaxError ? `${fallbackMessage} (Invalid JSON from server)` : err.message);
    }
    throw err;
  }
}

export default function UserPortalAuth({ onAuthenticated }) {
  const [authMode, setAuthMode] = useState("login"); // "login" | "register" | "forgot"
  const [forgotPhase, setForgotPhase] = useState("email"); // "email" | "verify"
  
  // Form fields
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [verificationCode, setVerificationCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  
  // UI states
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  const handleGoogleLogin = async () => {
    setGoogleLoading(true);
    resetFormState();
    try {
      const res = await fetch(`${BACKEND_URL}/api/auth/google/login-url`);
      const data = await parseAuthJsonResponse(res, "Failed to initiate Google sign-in.");
      if (data.authorization_url) {
        window.location.href = data.authorization_url;
      } else {
        throw new Error("Google authorization URL was not returned.");
      }
    } catch (err) {
      setErrorMsg(err.message || "Failed to start Google sign-in.");
      setGoogleLoading(false);
    }
  };

  const resetFormState = () => {
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  // ─────────────────────────────────────────────────────────────
  // 1. User Sign In
  // ─────────────────────────────────────────────────────────────
  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    resetFormState();

    try {
      const res = await fetch(`${BACKEND_URL}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          password: password.trim(),
        }),
      });

      const data = await parseAuthJsonResponse(
        res,
        "Authentication failed. Please check your credentials."
      );

      // Save user session in sessionStorage
      sessionStorage.setItem("ai_drive_user_id", data.user_id);
      sessionStorage.setItem("ai_drive_user_email", data.email);
      if (data.token) {
        sessionStorage.setItem("ai_drive_user_token", data.token);
      }

      if (onAuthenticated) {
        onAuthenticated(data);
      }
    } catch (err) {
      setErrorMsg(err.message || "Failed to sign in. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  // ─────────────────────────────────────────────────────────────
  // 2. User Registration
  // ─────────────────────────────────────────────────────────────
  const handleRegister = async (e) => {
    e.preventDefault();
    setLoading(true);
    resetFormState();

    if (password.length < 6) {
      setErrorMsg("Password must be at least 6 characters long.");
      setLoading(false);
      return;
    }

    try {
      const res = await fetch(`${BACKEND_URL}/api/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          password: password.trim(),
          full_name: fullName.trim(),
        }),
      });

      const data = await parseAuthJsonResponse(res, "Registration failed.");

      // Save user session in sessionStorage
      sessionStorage.setItem("ai_drive_user_id", data.user_id);
      sessionStorage.setItem("ai_drive_user_email", data.email);
      if (data.token) {
        sessionStorage.setItem("ai_drive_user_token", data.token);
      }

      setSuccessMsg("Account successfully created! Signing you in...");
      setTimeout(() => {
        if (onAuthenticated) {
          onAuthenticated(data);
        }
      }, 500);
    } catch (err) {
      setErrorMsg(err.message || "Registration failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  // ─────────────────────────────────────────────────────────────
  // 3. Forgot Password - Phase 1: Request Code
  // ─────────────────────────────────────────────────────────────
  const handleRequestVerificationCode = async (e) => {
    e.preventDefault();
    setLoading(true);
    resetFormState();

    try {
      const res = await fetch(`${BACKEND_URL}/api/auth/forgot-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });

      await parseAuthJsonResponse(res, "Failed to send reset code.");

      setSuccessMsg(`A 6-digit verification code has been dispatched to ${email.trim()}.`);
      setForgotPhase("verify");
    } catch (err) {
      setErrorMsg(err.message || "Failed to request code. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  // ─────────────────────────────────────────────────────────────
  // 4. Forgot Password - Phase 2: Verify & Reset
  // ─────────────────────────────────────────────────────────────
  const handleResetPassword = async (e) => {
    e.preventDefault();
    setLoading(true);
    resetFormState();

    if (newPassword !== confirmPassword) {
      setErrorMsg("New passwords do not match. Please re-enter.");
      setLoading(false);
      return;
    }

    if (newPassword.length < 6) {
      setErrorMsg("Password must be at least 6 characters long.");
      setLoading(false);
      return;
    }

    try {
      const res = await fetch(`${BACKEND_URL}/api/auth/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          verification_code: verificationCode.trim(),
          new_password: newPassword.trim(),
        }),
      });

      await parseAuthJsonResponse(res, "Password reset failed.");

      setSuccessMsg("Password reset successfully! Please sign in with your new password.");
      setAuthMode("login");
      setForgotPhase("email");
      setPassword("");
      setVerificationCode("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      setErrorMsg(err.message || "Failed to reset password. Please check your verification code.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-48px)] max-w-[1440px] flex-col items-center justify-center bg-[#f7f7f6] px-4 py-8">
      <div className="relative w-full max-w-[300px] overflow-hidden rounded-2xl border border-slate-200/80 bg-white px-5 py-5 shadow-sm animate-fade-in sm:px-[21px]">
        {/* Top Header */}
        <div className="mb-4 flex flex-col items-center text-center">
          <div className="mb-2.5 flex h-[38px] w-[38px] items-center justify-center rounded-xl bg-[#bd1e1e] text-white">
            <FolderCog size={20} className="stroke-[2.2]" />
          </div>
          <h2 className="flex items-center gap-1.5 font-heading text-[13px] font-bold tracking-tight text-slate-900">
            User Portal Gateway
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200/80 bg-emerald-50 px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wider text-emerald-700">
              <ShieldCheck size={9} className="stroke-[2.5]" />
              PROTECTED
            </span>
          </h2>
          <p className="mt-1.5 max-w-[250px] text-[9px] leading-[1.55] text-slate-600">
            Password-protected user access for private Google Drive analysis, AI synthesis, and confidential query isolation.
          </p>
        </div>

        {/* Tab Switcher: Sign In vs Create Account (hidden during forgot-password flow) */}
        {authMode !== "forgot" && (
          <div className="mb-4 flex items-center rounded-full bg-[#f1f1ef] p-1">
            <button
              type="button"
              onClick={() => {
                setAuthMode("login");
                resetFormState();
              }}
              className={`flex-1 rounded-full py-1.5 text-[9px] font-semibold transition-all ${
                authMode === "login"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode("register");
                resetFormState();
              }}
              className={`flex-1 rounded-full py-1.5 text-[9px] font-semibold transition-all ${
                authMode === "register"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              Create Account
            </button>
          </div>
        )}

        {/* Notification Feedback Banners */}
        {errorMsg && (
          <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-start gap-2 animate-fade-in">
            <AlertCircle size={15} className="flex-shrink-0 mt-0.5 text-rose-600" />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-start gap-2 animate-fade-in">
            <CheckCircle2 size={15} className="flex-shrink-0 mt-0.5 text-emerald-600" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* ─────────────────────────────────────────────────────────────
            MODE 1: USER SIGN IN FORM
           ───────────────────────────────────────────────────────────── */}
        {authMode === "login" && (
          <form onSubmit={handleLogin} className="flex flex-col gap-2.5">
            <div>
              <label className="mb-1 block text-[9px] font-semibold text-slate-800">
                Email Address
              </label>
              <div className="relative">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="user@example.com"
                  className="w-full rounded-md border border-slate-200/80 bg-[#f1f1ef] py-[7px] pl-8 pr-3.5 text-[9px] text-slate-900 placeholder-slate-400 outline-none transition-all focus:border-[#bd1e1e] focus:bg-white focus:ring-1 focus:ring-rose-100"
                />
                <Mail size={12} className="absolute left-2.5 top-2 text-slate-500" />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[9px] font-semibold text-slate-800">
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode("forgot");
                    setForgotPhase("email");
                    resetFormState();
                  }}
                  className="text-[9px] font-medium text-[#bd1e1e] transition-colors hover:text-[#991b1b]"
                >
                  Forgot password?
                </button>
              </div>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-md border border-slate-200/80 bg-[#f1f1ef] py-[7px] pl-8 pr-9 text-[9px] text-slate-900 placeholder-slate-400 outline-none transition-all focus:border-[#bd1e1e] focus:bg-white focus:ring-1 focus:ring-rose-100"
                />
                <Lock size={12} className="absolute left-2.5 top-2 text-slate-500" />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-2.5 top-2 text-slate-500 hover:text-slate-700"
                >
                  {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || googleLoading}
              className="mt-1 flex w-full items-center justify-center gap-2 rounded-full bg-[#bd1e1e] py-2 text-[9px] font-bold text-white transition-all hover:bg-[#a71919] active:scale-[0.99] disabled:opacity-50"
            >
              {loading ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <ArrowRight size={12} />
              )}
              {loading ? "Signing in..." : "Sign In to User Portal"}
            </button>

            <div className="relative my-2 flex items-center">
              <div className="flex-grow border-t border-slate-200" />
              <span className="mx-2 shrink text-[8px] font-semibold uppercase tracking-wider text-slate-400">
                Or
              </span>
              <div className="flex-grow border-t border-slate-200" />
            </div>

            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={loading || googleLoading}
              className="flex w-full items-center justify-center gap-2 rounded-full border border-slate-200 bg-white py-2 text-[9px] font-semibold text-slate-700 transition-all hover:bg-slate-50 active:scale-[0.99] disabled:opacity-50"
            >
              {googleLoading ? (
                <Loader2 size={12} className="animate-spin text-slate-600" />
              ) : (
                <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" aria-hidden="true">
                  <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
                  <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
                  <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
                  <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
                </svg>
              )}
              {googleLoading ? "Redirecting to Google..." : "Continue with Google"}
            </button>

            <div className="mt-1.5 border-t border-slate-100 pt-2.5 text-center">
              <p className="text-[9px] text-slate-500">
                New user?{" "}
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode("register");
                    resetFormState();
                  }}
                  className="font-semibold text-[#bd1e1e] hover:underline"
                >
                  Create an account
                </button>
              </p>
            </div>
          </form>
        )}

        {/* ─────────────────────────────────────────────────────────────
            MODE 2: CREATE ACCOUNT FORM
           ───────────────────────────────────────────────────────────── */}
        {authMode === "register" && (
          <form onSubmit={handleRegister} className="flex flex-col gap-3.5">
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                Full Name
              </label>
              <div className="relative">
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Jane Doe"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3.5 py-2 text-xs text-slate-900 placeholder-slate-400 focus:bg-white focus:border-blue-600 focus:ring-1 focus:ring-blue-100 outline-none transition-all"
                />
                <User size={14} className="absolute left-3 top-2.5 text-slate-400" />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                Email Address
              </label>
              <div className="relative">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="user@example.com"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3.5 py-2 text-xs text-slate-900 placeholder-slate-400 focus:bg-white focus:border-blue-600 focus:ring-1 focus:ring-blue-100 outline-none transition-all"
                />
                <Mail size={14} className="absolute left-3 top-2.5 text-slate-400" />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                Password <span className="text-slate-400 font-normal">(min 6 characters)</span>
              </label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-10 py-2 text-xs text-slate-900 placeholder-slate-400 focus:bg-white focus:border-blue-600 focus:ring-1 focus:ring-blue-100 outline-none transition-all"
                />
                <Lock size={14} className="absolute left-3 top-2.5 text-slate-400" />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
                >
                  {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="mt-2 w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 active:scale-[0.99] transition-all disabled:opacity-50 shadow-md shadow-blue-500/20"
            >
              {loading ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Sparkles size={14} />
              )}
              {loading ? "Creating Account..." : "Create Account & Sign In"}
            </button>

            <div className="mt-3 pt-3 border-t border-slate-100 text-center">
              <p className="text-[11px] text-slate-400">
                Already registered?{" "}
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode("login");
                    resetFormState();
                  }}
                  className="text-blue-600 font-semibold hover:underline"
                >
                  Sign in
                </button>
              </p>
            </div>
          </form>
        )}

        {/* ─────────────────────────────────────────────────────────────
            MODE 3: FORGOT PASSWORD FLOW
           ───────────────────────────────────────────────────────────── */}
        {authMode === "forgot" && (
          <div className="flex flex-col gap-3.5">
            <div className="flex items-center gap-2 pb-1 border-b border-slate-100">
              <KeyRound size={15} className="text-blue-600" />
              <h3 className="text-xs font-bold text-slate-900">
                {forgotPhase === "email" ? "Reset Your Password" : "Enter Verification Code"}
              </h3>
            </div>

            {forgotPhase === "email" ? (
              <form onSubmit={handleRequestVerificationCode} className="flex flex-col gap-3">
                <p className="text-[11px] text-slate-500">
                  Enter your registered email address. We will send a secure 6-digit verification code to update your password.
                </p>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Registered Email
                  </label>
                  <div className="relative">
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="user@example.com"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3.5 py-2 text-xs text-slate-900 placeholder-slate-400 focus:bg-white focus:border-blue-600 focus:ring-1 focus:ring-blue-100 outline-none transition-all"
                    />
                    <Mail size={14} className="absolute left-3 top-2.5 text-slate-400" />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="mt-1 w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 transition-all disabled:opacity-50 shadow-md shadow-blue-500/20"
                >
                  {loading ? <Loader2 size={14} className="animate-spin" /> : <KeyRound size={14} />}
                  {loading ? "Sending Code..." : "Send Verification Code"}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setAuthMode("login");
                    resetFormState();
                  }}
                  className="text-[11px] text-slate-500 hover:text-slate-800 text-center mt-1"
                >
                  Back to Sign In
                </button>
              </form>
            ) : (
              <form onSubmit={handleResetPassword} className="flex flex-col gap-3">
                <p className="text-[11px] text-slate-500">
                  Enter the 6-digit verification code sent to <strong className="text-slate-800">{email}</strong> and set your new password.
                </p>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    6-Digit Verification Code
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    value={verificationCode}
                    onChange={(e) => setVerificationCode(e.target.value)}
                    placeholder="123456"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-center text-sm font-mono tracking-widest font-bold text-blue-900 placeholder-slate-400 focus:bg-white focus:border-blue-600 outline-none transition-all"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    New Password
                  </label>
                  <input
                    type="password"
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-900 placeholder-slate-400 focus:bg-white focus:border-blue-600 outline-none transition-all"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Confirm New Password
                  </label>
                  <input
                    type="password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-900 placeholder-slate-400 focus:bg-white focus:border-blue-600 outline-none transition-all"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="mt-1 w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 transition-all disabled:opacity-50 shadow-md shadow-emerald-600/20"
                >
                  {loading ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
                  {loading ? "Updating Password..." : "Update Password & Sign In"}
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
                      resetFormState();
                    }}
                    className="hover:underline text-blue-600 font-medium"
                  >
                    Back to Sign In
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
        <div className="mt-3 border-t border-slate-100 pt-2.5 text-center text-[8px] leading-relaxed text-slate-500">
          By signing in or registering, you agree to our{" "}
          <Link href="/terms-of-service" className="font-medium text-[#bd1e1e] hover:underline">
            Terms of Service
          </Link>{" "}
          and{" "}
          <Link href="/privacy-policy" className="font-medium text-[#bd1e1e] hover:underline">
            Privacy Policy
          </Link>
        </div>
      </div>
    </div>
  );
}
