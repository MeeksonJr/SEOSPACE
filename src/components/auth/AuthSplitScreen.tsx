"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  Lock,
  Mail,
  Sparkles,
  User,
  ShieldCheck,
  KeyRound,
} from "lucide-react";
import { SeospaceLogo } from "@/components/ui/SeospaceLogo";
import { SegmentedGauge } from "@/components/ui/SegmentedGauge";
import { usePublicTheme, ThemeToggleButton } from "@/components/ui/PublicChrome";
import { getBrowserSupabaseClient } from "@/lib/supabase/client";
import { saveWorkspaceUser } from "@/lib/storage/workspace-store";

interface AuthSplitScreenProps {
  initialMode?: "login" | "signup" | "verify";
}

export function AuthSplitScreen({
  initialMode = "login",
}: AuthSplitScreenProps) {
  const router = useRouter();
  const { isDark, toggleTheme } = usePublicTheme(false);
  const [mode, setMode] = useState<
    "login" | "signup" | "magic" | "verify" | "forgot" | "reset"
  >(initialMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [evalCode, setEvalCode] = useState("");
  const [showEvalField, setShowEvalField] = useState(false);
  const [verifyCode, setVerifyCode] = useState("");
  const [verifyEvalCode, setVerifyEvalCode] = useState("");
  const [showVerifyEval, setShowVerifyEval] = useState(false);
  const [resetToken, setResetToken] = useState("");
  const [nextPath, setNextPath] = useState("/dashboard");
  const [authError, setAuthError] = useState("");
  const [infoMessage, setInfoMessage] = useState("");
  const [magicLinkSent, setMagicLinkSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [oauthLoading, setOauthLoading] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [slideIndex, setSlideIndex] = useState(0);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const emailParam = params.get("email");
    if (emailParam) setEmail(emailParam);
    const nextParam = params.get("next");
    if (nextParam && nextParam.startsWith("/")) {
      setNextPath(nextParam);
    }
    const errParam = params.get("error");
    if (errParam) {
      setAuthError(
        errParam === "missing_oauth_code" || errParam === "oauth_exchange_failed"
          ? "Single Sign-On could not complete. Please sign in with email and password."
          : errParam
      );
    }
    const rt = params.get("reset_token");
    if (rt) {
      setResetToken(rt);
      setMode("reset");
    }
    const verifyToken = params.get("token");
    if (initialMode === "verify" && verifyToken) {
      setLoading(true);
      fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "verify_email", token: verifyToken }),
      })
        .then((r) => r.json().then((d) => ({ ok: r.ok, d })))
        .then(({ ok, d }) => {
          if (ok && d?.user) {
            saveWorkspaceUser({ ...d.user, authenticated: true });
            router.push(d.redirectTo || "/onboarding");
          } else {
            setAuthError(
              d?.error || "Verification link expired. Enter your 6-digit code or resend."
            );
          }
        })
        .catch(() => setAuthError("Failed to verify email link."))
        .finally(() => setLoading(false));
    }
  }, [initialMode, router]);

  const onboardingSlides = [
    {
      badge: "SEO, CRO & GEO Platform",
      title: "Audit Your Site & Track AI Search Visibility in One Workspace",
      subtitle:
        "Inspect technical SEO, CRO heuristics, Cloudflare DNS security, multi-page XML sitemaps, and AI search citations from one place.",
    },
    {
      badge: "Real-Time Content Studio",
      title: "Write & Grade Search Content Against Live Rubrics",
      subtitle:
        "Check keyword placement, heading depth, meta snippets, and SERP readability in real time before publishing.",
    },
    {
      badge: "Agency Deliverables",
      title: "Export Branded PDF & DOCX Client Reports",
      subtitle:
        "Manage client domains, embed lead-capture widgets, and bring your own LLM key with full usage control.",
    },
  ];

  async function handleGoogleOAuth() {
    setAuthError("");
    const supabase = getBrowserSupabaseClient();
    if (!supabase) {
      setAuthError(
        "Google SSO is not configured in this environment. Please sign in with your email and password."
      );
      return;
    }

    setOauthLoading(true);
    try {
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/`,
        },
      });
      if (error || !data?.url) {
        setAuthError(
          error?.message ||
            "Google OAuth provider is not enabled yet. Please sign up with email and password below."
        );
        setOauthLoading(false);
      }
    } catch {
      setAuthError(
        "Unable to launch Google Sign-In. Please continue with your email and password."
      );
      setOauthLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setAuthError("");

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes("@")) {
      setAuthError("Please enter a valid work email address.");
      return;
    }

    if (mode === "magic") {
      const supabase = getBrowserSupabaseClient();
      if (!supabase) {
        setAuthError(
          "Magic link email requires Supabase Auth SMTP configuration. Please use password sign-in."
        );
        return;
      }
      setLoading(true);
      try {
        const { error } = await supabase.auth.signInWithOtp({
          email: cleanEmail,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback`,
          },
        });
        if (error) {
          setAuthError(error.message);
        } else {
          setMagicLinkSent(true);
        }
      } catch {
        setAuthError("Could not send magic link right now. Try password login.");
      } finally {
        setLoading(false);
      }
      return;
    }

    if (password.length < 8) {
      setAuthError("Password must be at least 8 characters long.");
      return;
    }

    if (mode === "signup" && !acceptedTerms) {
      setAuthError("Please accept the Terms of Service and Privacy Policy to create your account.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: mode,
          email: cleanEmail,
          password,
          name: name.trim(),
          ...(mode === "signup" && evalCode.trim() ? { evalCode: evalCode.trim() } : {}),
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        if (res.status === 403 && data?.requiresVerification) {
          router.push(`/verify-email?email=${encodeURIComponent(cleanEmail)}`);
          return;
        }
        setAuthError(data?.error || "Authentication failed. Please try again.");
        return;
      }

      if (data?.requiresVerification) {
        router.push(data.redirectTo || `/verify-email?email=${encodeURIComponent(cleanEmail)}`);
        return;
      }

      if (data?.user) {
        saveWorkspaceUser({ ...data.user, authenticated: true });
      }

      if (mode === "signup" || !data?.user?.onboardingComplete) {
        router.push("/onboarding");
      } else {
        router.push(nextPath || "/dashboard");
      }
    } catch {
      setAuthError("Network error while authenticating. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyCode(e: React.FormEvent) {
    e.preventDefault();
    setAuthError("");
    setInfoMessage("");
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !verifyCode.trim()) {
      setAuthError("Enter your email address and 6-digit verification code.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "verify_email",
          email: cleanEmail,
          code: verifyCode.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data?.error || "Verification failed.");
        return;
      }
      if (data?.user) {
        saveWorkspaceUser({ ...data.user, authenticated: true });
      }
      router.push(data?.redirectTo || "/onboarding");
    } catch {
      setAuthError("Network error while verifying email.");
    } finally {
      setLoading(false);
    }
  }

  async function handleResendCode() {
    setAuthError("");
    setInfoMessage("");
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      setAuthError("Enter your email address first.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "resend_verification", email: cleanEmail }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data?.error || "Could not resend verification code.");
      } else {
        setInfoMessage(data?.message || "Verification email sent.");
      }
    } catch {
      setAuthError("Failed to resend verification email.");
    } finally {
      setLoading(false);
    }
  }

  async function handleApplyEvalBypass(e: React.FormEvent) {
    e.preventDefault();
    setAuthError("");
    setInfoMessage("");
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !verifyEvalCode.trim()) {
      setAuthError("Enter your email and Flippa evaluation code.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "apply_eval_bypass",
          email: cleanEmail,
          evalCode: verifyEvalCode.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data?.error || "Invalid evaluation code.");
        return;
      }
      if (data?.user) {
        saveWorkspaceUser({ ...data.user, authenticated: true });
      }
      router.push(data?.redirectTo || "/onboarding");
    } catch {
      setAuthError("Network error while applying evaluation code.");
    } finally {
      setLoading(false);
    }
  }

  async function handleForgotPassword(e: React.FormEvent) {
    e.preventDefault();
    setAuthError("");
    setInfoMessage("");
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes("@")) {
      setAuthError("Enter your account email address.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "forgot_password", email: cleanEmail }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data?.error || "Could not send password reset email.");
      } else {
        setInfoMessage(
          data?.message ||
            "If an account exists for that email, a password reset link has been sent."
        );
      }
    } catch {
      setAuthError("Network error while sending reset link.");
    } finally {
      setLoading(false);
    }
  }

  async function handleResetPassword(e: React.FormEvent) {
    e.preventDefault();
    setAuthError("");
    setInfoMessage("");
    if (password.length < 8) {
      setAuthError("Password must be at least 8 characters long.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reset_password",
          token: resetToken,
          password,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data?.error || "Could not reset password.");
      } else {
        setInfoMessage("Password updated! Sign in below with your new password.");
        setPassword("");
        setMode("login");
      }
    } catch {
      setAuthError("Network error while updating password.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="sp-page min-h-screen bg-paper text-ink flex items-center justify-center p-4 sm:p-6 lg:p-10 font-sans">
      <div className="w-full max-w-6xl bg-card rounded-[32px] border border-line sp-card-shadow overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[700px]">
        {/* LEFT COLUMN: Strict Sign-In / Registration Form */}
        <div className="lg:col-span-6 p-6 sm:p-10 lg:p-12 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Link href="/">
                <SeospaceLogo auto size="md" />
              </Link>
              <div className="flex items-center gap-2">
                <ThemeToggleButton isDark={isDark} onToggle={toggleTheme} size="sm" />
                <Link
                  href="/"
                  className="text-xs font-semibold text-mute hover:text-ink transition"
                >
                  ← Back to home
                </Link>
              </div>
            </div>

            <div className="mt-8">
              <span className="text-[11px] font-mono uppercase tracking-wider font-bold text-accent">
                {mode === "login"
                  ? "Workspace Sign-In"
                  : mode === "signup"
                  ? "Create Your Account"
                  : mode === "verify"
                  ? "Email Verification"
                  : mode === "forgot"
                  ? "Account Recovery"
                  : mode === "reset"
                  ? "Set New Password"
                  : "Email Magic Link"}
              </span>
              <h1 className="text-2xl sm:text-3xl font-extrabold font-display tracking-tight text-ink mt-1">
                {mode === "login"
                  ? "Sign in to Seospace"
                  : mode === "signup"
                  ? "Set up your Seospace workspace"
                  : mode === "verify"
                  ? "Confirm your email address"
                  : mode === "forgot"
                  ? "Reset your password"
                  : mode === "reset"
                  ? "Choose a new password"
                  : "Sign in via Magic Link"}
              </h1>
              <p className="mt-2 text-xs sm:text-sm text-mute leading-relaxed">
                {mode === "login"
                  ? "Access your saved domain audits, GEO visibility scans, sitemap crawls, and reports."
                  : mode === "verify"
                  ? "Enter the 6-digit code sent to your inbox — or enter a Flippa Evaluation Code to skip verification during your 7-day trial."
                  : mode === "forgot"
                  ? "Enter your account email and we will send a 30-minute password reset link via Resend."
                  : mode === "reset"
                  ? "Enter a new password (minimum 8 characters) for your Seospace workspace."
                  : "Create an account to start with 3 free audits/month — or redeem a Flippa / Partner Evaluation Code."}
              </p>
            </div>

            {/* Mode Switcher Tabs */}
            <div className="mt-6 grid grid-cols-3 gap-1 p-1 rounded-2xl bg-stage border border-line text-xs font-bold">
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setMagicLinkSent(false);
                  setAuthError("");
                }}
                className={`py-2 rounded-xl transition cursor-pointer ${
                  mode === "login"
                    ? "bg-night text-[#f3f0e8] shadow-xs"
                    : "text-mute hover:text-ink"
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("signup");
                  setMagicLinkSent(false);
                  setAuthError("");
                }}
                className={`py-2 rounded-xl transition cursor-pointer ${
                  mode === "signup"
                    ? "bg-night text-[#f3f0e8] shadow-xs"
                    : "text-mute hover:text-ink"
                }`}
              >
                Create Account
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("magic");
                  setAuthError("");
                }}
                className={`py-2 rounded-xl transition cursor-pointer ${
                  mode === "magic"
                    ? "bg-night text-[#f3f0e8] shadow-xs"
                    : "text-mute hover:text-ink"
                }`}
              >
                Magic Link
              </button>
            </div>

            {/* Google OAuth Button */}
            <div className="mt-5">
              <button
                type="button"
                disabled={oauthLoading}
                onClick={handleGoogleOAuth}
                className="w-full py-3 px-4 rounded-2xl border border-line bg-stage hover:bg-card text-ink font-semibold text-xs sm:text-sm flex items-center justify-center gap-3 transition cursor-pointer disabled:opacity-60"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
                  />
                </svg>
                <span>
                  {oauthLoading ? "Connecting to Google..." : "Continue with Google"}
                </span>
              </button>
            </div>

            <div className="my-5 flex items-center gap-3">
              <div className="h-px bg-line flex-1" />
              <span className="text-[11px] uppercase tracking-wider text-mute font-mono font-semibold">
                or with email
              </span>
              <div className="h-px bg-line flex-1" />
            </div>

            {infoMessage && (
              <div className="mb-4 p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                {infoMessage}
              </div>
            )}

            {authError && (
              <div className="mb-4 p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-xs font-semibold text-rose-600 dark:text-rose-400">
                {authError}
              </div>
            )}

            {mode === "verify" ? (
              <div className="space-y-4">
                <form onSubmit={handleVerifyCode} className="space-y-4">
                  <div>
                    <label
                      htmlFor="verify-email-input"
                      className="block text-xs font-semibold text-ink mb-1.5 font-mono"
                    >
                      Account Email
                    </label>
                    <input
                      id="verify-email-input"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@company.com"
                      className="w-full px-4 py-2.5 rounded-2xl border border-line bg-stage text-ink text-sm focus:outline-none focus:border-accent"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="verify-code-input"
                      className="block text-xs font-semibold text-ink mb-1.5 font-mono"
                    >
                      6-Digit Verification Code
                    </label>
                    <input
                      id="verify-code-input"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      required
                      value={verifyCode}
                      onChange={(e) => setVerifyCode(e.target.value.replace(/\D/g, ""))}
                      placeholder="123456"
                      className="w-full px-4 py-3 rounded-2xl border border-line bg-stage text-ink text-center font-mono text-lg tracking-[0.35em] focus:outline-none focus:border-accent"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="sp-btn sp-btn-primary w-full py-3 text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span>{loading ? "Verifying..." : "Verify Email & Continue"}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </form>

                <div className="flex items-center justify-between text-xs pt-1">
                  <button
                    type="button"
                    onClick={handleResendCode}
                    disabled={loading}
                    className="text-accent font-semibold hover:underline cursor-pointer"
                  >
                    Resend 6-digit code
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowVerifyEval((prev) => !prev)}
                    className="text-ink font-semibold hover:text-accent cursor-pointer"
                  >
                    {showVerifyEval ? "Hide Flippa code" : "Have a Flippa Evaluation Code?"}
                  </button>
                </div>

                {showVerifyEval && (
                  <form
                    onSubmit={handleApplyEvalBypass}
                    className="p-4 rounded-2xl bg-stage border border-line space-y-3"
                  >
                    <div className="text-xs font-bold text-ink">
                      Bypass Verification During 7-Day Flippa Trial
                    </div>
                    <input
                      type="text"
                      value={verifyEvalCode}
                      onChange={(e) => setVerifyEvalCode(e.target.value)}
                      placeholder="Enter Flippa Evaluation Code"
                      className="w-full px-3.5 py-2 rounded-xl border border-line bg-card text-ink text-xs font-mono focus:outline-none focus:border-accent"
                    />
                    <button
                      type="submit"
                      disabled={loading}
                      className="sp-btn sp-btn-dark w-full py-2 text-xs font-bold cursor-pointer"
                    >
                      Apply Trial Code &amp; Enter Workspace
                    </button>
                  </form>
                )}
              </div>
            ) : mode === "forgot" ? (
              <form onSubmit={handleForgotPassword} className="space-y-4">
                <div>
                  <label
                    htmlFor="forgot-email-input"
                    className="block text-xs font-semibold text-ink mb-1.5 font-mono"
                  >
                    Account Email Address
                  </label>
                  <input
                    id="forgot-email-input"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@company.com"
                    className="w-full px-4 py-2.5 rounded-2xl border border-line bg-stage text-ink text-sm focus:outline-none focus:border-accent"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="sp-btn sp-btn-primary w-full py-3 text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>{loading ? "Sending..." : "Send Reset Link"}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthError("");
                    setMode("login");
                  }}
                  className="text-xs font-semibold text-mute hover:text-ink cursor-pointer"
                >
                  ← Back to Sign In
                </button>
              </form>
            ) : mode === "reset" ? (
              <form onSubmit={handleResetPassword} className="space-y-4">
                <div>
                  <label
                    htmlFor="reset-password-input"
                    className="block text-xs font-semibold text-ink mb-1.5 font-mono"
                  >
                    New Password (min. 8 characters)
                  </label>
                  <input
                    id="reset-password-input"
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full px-4 py-2.5 rounded-2xl border border-line bg-stage text-ink text-sm focus:outline-none focus:border-accent"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="sp-btn sp-btn-primary w-full py-3 text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>{loading ? "Updating..." : "Update Password"}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            ) : mode === "magic" && magicLinkSent ? (
              <div className="p-5 rounded-2xl bg-stage border border-line space-y-3">
                <div className="flex items-center gap-2 text-ink font-bold text-sm font-display">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>Magic Sign-In Link Sent</span>
                </div>
                <p className="text-xs text-mute leading-relaxed">
                  Check <strong className="text-ink">{email}</strong> and click the confirmation link from Supabase Auth to launch your workspace.
                </p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                {mode === "signup" && (
                  <div>
                    <label
                      htmlFor="auth-full-name"
                      className="block text-xs font-semibold text-ink mb-1.5 font-mono"
                    >
                      Full Name
                    </label>
                    <div className="relative">
                      <User
                        aria-hidden="true"
                        className="w-4 h-4 text-mute absolute left-3.5 top-1/2 -translate-y-1/2"
                      />
                      <input
                        id="auth-full-name"
                        name="name"
                        type="text"
                        required
                        autoComplete="name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Alex Rivera"
                        className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-line bg-stage text-ink text-sm focus:outline-none focus:border-accent"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="auth-email"
                    className="block text-xs font-semibold text-ink mb-1.5 font-mono"
                  >
                    Work Email Address
                  </label>
                  <div className="relative">
                    <Mail
                      aria-hidden="true"
                      className="w-4 h-4 text-mute absolute left-3.5 top-1/2 -translate-y-1/2"
                    />
                    <input
                      id="auth-email"
                      name="email"
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@company.com"
                      className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-line bg-stage text-ink text-sm focus:outline-none focus:border-accent"
                    />
                  </div>
                </div>

                {mode !== "magic" && (
                  <div>
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <label
                        htmlFor="auth-password"
                        className="font-semibold text-ink font-mono"
                      >
                        Password (min. 8 characters)
                      </label>
                      <div className="flex items-center gap-3">
                        {mode === "login" && (
                          <button
                            type="button"
                            onClick={() => {
                              setAuthError("");
                              setInfoMessage("");
                              setMode("forgot");
                            }}
                            className="text-mute hover:text-ink font-medium cursor-pointer"
                          >
                            Forgot password?
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setMode("magic")}
                          className="text-accent hover:underline font-medium cursor-pointer"
                        >
                          Magic link?
                        </button>
                      </div>
                    </div>
                    <div className="relative">
                      <Lock
                        aria-hidden="true"
                        className="w-4 h-4 text-mute absolute left-3.5 top-1/2 -translate-y-1/2"
                      />
                      <input
                        id="auth-password"
                        name="password"
                        type="password"
                        required
                        minLength={8}
                        autoComplete={
                          mode === "signup" ? "new-password" : "current-password"
                        }
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••••••"
                        className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-line bg-stage text-ink text-sm focus:outline-none focus:border-accent"
                      />
                    </div>
                  </div>
                )}

                {mode === "signup" && (
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => setShowEvalField((prev) => !prev)}
                      className="text-[11px] font-semibold text-accent hover:underline cursor-pointer"
                    >
                      {showEvalField
                        ? "Hide Flippa / Partner Evaluation Code"
                        : "Have a Flippa / Partner Evaluation Code?"}
                    </button>
                    {showEvalField && (
                      <div className="mt-2 p-3 rounded-2xl bg-stage border border-line space-y-1.5">
                        <input
                          type="text"
                          value={evalCode}
                          onChange={(e) => setEvalCode(e.target.value)}
                          placeholder="Enter Evaluation Code (optional)"
                          className="w-full px-3 py-2 rounded-xl border border-line bg-card text-ink text-xs font-mono focus:outline-none focus:border-accent"
                        />
                        <p className="text-[10px] text-mute">
                          Skip email verification during your 7-day evaluation trial.
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {mode === "signup" ? (
                  <label
                    htmlFor="auth-consent"
                    className="flex items-start gap-2.5 text-[11px] text-mute leading-relaxed cursor-pointer pt-1"
                  >
                    <input
                      id="auth-consent"
                      type="checkbox"
                      checked={acceptedTerms}
                      onChange={(e) => setAcceptedTerms(e.target.checked)}
                      required
                      className="mt-0.5 w-4 h-4 rounded border-line accent-[#ff4d14] shrink-0"
                    />
                    <span>
                      I agree to the{" "}
                      <Link
                        href="/legal/terms"
                        className="text-ink font-semibold underline hover:text-accent"
                      >
                        Terms of Service
                      </Link>{" "}
                      and{" "}
                      <Link
                        href="/legal/privacy"
                        className="text-ink font-semibold underline hover:text-accent"
                      >
                        Privacy Policy
                      </Link>
                      . Your email and name are used solely to create your account, enforce plan quotas, and save your private audits.
                    </span>
                  </label>
                ) : (
                  <p className="text-[11px] text-mute leading-relaxed">
                    By continuing, you acknowledge our{" "}
                    <Link
                      href="/legal/terms"
                      className="text-ink underline hover:text-accent"
                    >
                      Terms
                    </Link>{" "}
                    and{" "}
                    <Link
                      href="/legal/privacy"
                      className="text-ink underline hover:text-accent"
                    >
                      Privacy Policy
                    </Link>
                    . Your email is used strictly for authentication and session security.
                  </p>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="sp-btn sp-btn-primary w-full py-3 text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>
                    {loading
                      ? "Authenticating..."
                      : mode === "login"
                      ? "Sign In to Workspace"
                      : mode === "signup"
                      ? "Create Account & Continue"
                      : "Send Magic Sign-In Link"}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            )}
          </div>

          {/* Transparent Note for Flippa Evaluators (Requires real signup + code during Onboarding) */}
          <div className="mt-8 pt-5 border-t border-line">
            <div className="p-4 rounded-2xl bg-stage border border-line flex items-start gap-3">
              <div className="w-8 h-8 rounded-xl bg-accent/15 border border-accent/30 text-accent flex items-center justify-center shrink-0">
                <KeyRound className="w-4 h-4" />
              </div>
              <div className="space-y-1">
                <div className="text-xs font-bold text-ink font-display">
                  Have a Flippa Buyer or Partner Evaluation Code?
                </div>
                <p className="text-[11px] text-mute leading-relaxed">
                  Create your free account above—the guided onboarding wizard right after signup lets you redeem your evaluation code for a 7-day Pro/Agency trial.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Product Preview */}
        <div className="lg:col-span-6 bg-night text-[#f3f0e8] p-8 sm:p-12 flex flex-col justify-between relative overflow-hidden border-t lg:border-t-0 lg:border-l border-[#2a2a2c]">
          <div className="flex items-center justify-between relative z-10">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono font-bold bg-accent text-[#141413]">
              <Sparkles className="w-3.5 h-3.5" />
              {onboardingSlides[slideIndex].badge}
            </span>
            <span className="text-[11px] font-mono text-[#8a8984]">
              Seospace Platform v2.0
            </span>
          </div>

          <div className="relative z-10 my-8 bg-[#141415] border border-[#2a2a2c] rounded-3xl p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-[#2a2a2c]">
              <div>
                <div className="text-[11px] font-mono text-[#8a8984] uppercase">
                  Sample Audited Asset
                </div>
                <div className="text-sm font-bold text-[#f3f0e8] flex items-center gap-2 mt-0.5 font-mono">
                  <span>https://stripe.com</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] bg-emerald-500/20 text-emerald-400 font-semibold border border-emerald-500/30">
                    Verified
                  </span>
                </div>
              </div>
              <span className="px-3 py-1 rounded-xl bg-accent text-[#141413] text-xs font-bold font-mono">
                Live DOM + DNS
              </span>
            </div>

            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-6 items-center">
              <div>
                <SegmentedGauge
                  score={92}
                  sublabel="Score is Excellent"
                  theme="dark"
                  size="sm"
                />
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#8a8984] font-mono">
                  Verified Checks
                </div>
                <div className="flex items-center gap-2 text-[#f3f0e8]">
                  <span className="w-4 h-4 rounded-full bg-emerald-500 text-[#141413] font-bold flex items-center justify-center text-[10px]">
                    ✓
                  </span>
                  <span>Primary H1 &amp; Meta Title aligned</span>
                </div>
                <div className="flex items-center gap-2 text-[#f3f0e8]">
                  <span className="w-4 h-4 rounded-full bg-emerald-500 text-[#141413] font-bold flex items-center justify-center text-[10px]">
                    ✓
                  </span>
                  <span>Cloudflare 1.1.1.1 SPF + DMARC</span>
                </div>
                <div className="flex items-center gap-2 text-[#f3f0e8]">
                  <span className="w-4 h-4 rounded-full bg-emerald-500 text-[#141413] font-bold flex items-center justify-center text-[10px]">
                    ✓
                  </span>
                  <span>PDF &amp; DOCX Report Exports</span>
                </div>
              </div>
            </div>
          </div>

          <div className="relative z-10">
            <h2 className="text-2xl font-bold font-display text-[#f3f0e8] leading-snug">
              {onboardingSlides[slideIndex].title}
            </h2>
            <p className="mt-2 text-xs sm:text-sm text-[#8a8984] leading-relaxed">
              {onboardingSlides[slideIndex].subtitle}
            </p>

            <div className="mt-6 flex items-center justify-between">
              <div className="flex items-center gap-2">
                {onboardingSlides.map((slide, idx) => (
                  <button
                    key={idx}
                    type="button"
                    aria-label={`Show slide ${idx + 1}: ${slide.badge}`}
                    aria-current={slideIndex === idx ? "true" : undefined}
                    onClick={() => setSlideIndex(idx)}
                    className={`h-2 rounded-full transition-all cursor-pointer ${
                      slideIndex === idx
                        ? "w-8 bg-accent"
                        : "w-2 bg-[#2a2a2c] hover:bg-white/40"
                    }`}
                  />
                ))}
              </div>
              <div className="flex items-center gap-1.5 text-xs text-[#8a8984] font-mono">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span>HMAC Session Protected</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
