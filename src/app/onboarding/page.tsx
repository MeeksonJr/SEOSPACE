"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  Globe,
  KeyRound,
  Loader2,
  Megaphone,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { SeospaceLogo } from "@/components/ui/SeospaceLogo";
import { ThemeToggleButton, usePublicTheme } from "@/components/ui/PublicChrome";
import {
  fetchServerSessionUser,
  saveAuditReport,
  saveWorkspaceUser,
  WorkspaceUser,
} from "@/lib/storage/workspace-store";

const HEARD_FROM_OPTIONS = [
  { id: "Flippa Marketplace", label: "Flippa Marketplace", hint: "Evaluating or browsing SaaS listings" },
  { id: "Google Search", label: "Google Search", hint: "Organic search / SEO tools lookup" },
  { id: "Product Hunt", label: "Product Hunt", hint: "New product launch discovery" },
  { id: "YouTube / Video", label: "YouTube / Video", hint: "Creator review or walkthrough" },
  { id: "X / Twitter", label: "X / Twitter", hint: "Founder thread or social post" },
  { id: "Agency Referral", label: "Agency / Peer Referral", hint: "Recommended by another team" },
  { id: "Other", label: "Other", hint: "Direct or newsletter link" },
];

export default function OnboardingPage() {
  const router = useRouter();
  const { isDark, toggleTheme } = usePublicTheme(false);

  const [checkingAuth, setCheckingAuth] = useState(true);
  const [user, setUser] = useState<WorkspaceUser | null>(null);
  const [step, setStep] = useState<1 | 2 | 3>(1);

  const [userRoleType, setUserRoleType] = useState<"founder" | "agency" | "consultant">("agency");
  const [companyName, setCompanyName] = useState("");
  const [primaryDomain, setPrimaryDomain] = useState("");
  const [heardFrom, setHeardFrom] = useState("");
  const [evalCode, setEvalCode] = useState("");

  const [errorMsg, setErrorMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [statusLabel, setStatusLabel] = useState("");

  useEffect(() => {
    fetchServerSessionUser().then((srvUser) => {
      if (!srvUser || !srvUser.authenticated) {
        router.replace("/login?next=/onboarding");
        return;
      }
      if (srvUser.onboardingComplete) {
        router.replace("/dashboard");
        return;
      }
      setUser(srvUser);
      setCompanyName(srvUser.companyName || `${srvUser.name} Workspace`);
      setCheckingAuth(false);
    });
  }, [router]);

  async function handleFinishOnboarding(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg("");

    const cleanDomain = primaryDomain
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, "")
      .replace(/^www\./, "")
      .split("/")[0];

    if (cleanDomain && !cleanDomain.includes(".")) {
      setStep(1);
      setErrorMsg("Please enter a valid domain name (e.g. yourcompany.com) or leave blank.");
      return;
    }

    if (!heardFrom) {
      setStep(2);
      setErrorMsg("Please select how you found Seospace.");
      return;
    }

    setSubmitting(true);
    setStatusLabel("Saving workspace profile & verifying evaluation code...");

    try {
      const res = await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userRoleType,
          companyName: companyName.trim(),
          primaryDomain: cleanDomain,
          heardFrom,
          evalCode: evalCode.trim(),
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        setErrorMsg(data?.error || "Could not complete onboarding. Please review your details.");
        setSubmitting(false);
        setStatusLabel("");
        return;
      }

      if (data?.user) {
        saveWorkspaceUser({ ...data.user, authenticated: true });
      }

      if (cleanDomain) {
        // Immediately kick off their 1st real domain audit so the dashboard lands populated
        setStatusLabel(`Running your initial technical SEO, CRO & GEO audit on ${cleanDomain}...`);
        try {
          const auditRes = await fetch("/api/audit", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ url: `https://${cleanDomain}`, forceRefresh: true }),
          });
          if (auditRes.ok) {
            const auditData = await auditRes.json();
            if (auditData?.report) {
              saveAuditReport(auditData.report, false);
            }
          }
        } catch {
          // Non-fatal if target domain blocks crawler during initial onboarding
        }
      }

      router.push(
        data?.grantedTrial
          ? `/dashboard?verified=true&trial=${encodeURIComponent(data.grantedTrial)}`
          : "/dashboard?verified=true"
      );
    } catch {
      setErrorMsg("Network error while saving onboarding setup.");
      setSubmitting(false);
      setStatusLabel("");
    }
  }

  if (checkingAuth) {
    return (
      <div className="sp-page min-h-screen bg-paper text-ink flex flex-col items-center justify-center p-6 font-sans">
        <Loader2 className="w-6 h-6 animate-spin text-accent mb-3" />
        <div className="text-sm font-bold font-display">Loading your onboarding setup...</div>
      </div>
    );
  }

  return (
    <div className="sp-page min-h-screen bg-paper text-ink flex flex-col font-sans">
      <header className="px-4 sm:px-8 py-4 border-b border-line bg-card flex items-center justify-between">
        <Link href="/">
          <SeospaceLogo auto size="sm" />
        </Link>
        <div className="flex items-center gap-3 text-xs">
          <span className="hidden sm:inline-block font-mono text-mute">
            Signed in as <strong className="text-ink">{user?.email}</strong>
          </span>
          <ThemeToggleButton isDark={isDark} onToggle={toggleTheme} size="sm" />
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-2xl bg-card border border-line rounded-3xl p-6 sm:p-10 sp-card-shadow space-y-8">
          {/* Progress Bar */}
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="uppercase font-bold text-accent">
                Step {step} of 3 — Guided Workspace Setup
              </span>
              <span className="text-mute">{Math.round((step / 3) * 100)}% Complete</span>
            </div>
            <div className="h-2 rounded-full bg-stage overflow-hidden border border-line">
              <div
                className="h-full bg-accent transition-all duration-300"
                style={{ width: `${(step / 3) * 100}%` }}
              />
            </div>
          </div>

          {errorMsg && (
            <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-xs font-semibold text-rose-600 dark:text-rose-400">
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleFinishOnboarding} className="space-y-6">
            {/* STEP 1: Role & Website */}
            {step === 1 && (
              <div className="space-y-6">
                <div>
                  <h1 className="text-2xl sm:text-3xl font-extrabold font-display text-ink">
                    Tell us about your project
                  </h1>
                  <p className="text-xs sm:text-sm text-mute mt-1">
                    We tailor your audit checklist, reports, and first automated scan around your website.
                  </p>
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-mono uppercase font-bold text-ink">
                    How will you use Seospace?
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {[
                      { id: "agency" as const, title: "Marketing Agency", desc: "Client audits & white-label reports" },
                      { id: "founder" as const, title: "SaaS / Site Owner", desc: "Grow my own domain & AI citations" },
                      { id: "consultant" as const, title: "SEO Consultant", desc: "Technical crawls & rank tracking" },
                    ].map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => setUserRoleType(r.id)}
                        className={`p-4 rounded-2xl border text-left transition cursor-pointer ${
                          userRoleType === r.id
                            ? "border-accent bg-accent/10"
                            : "border-line bg-stage hover:bg-paper"
                        }`}
                      >
                        <UserCheck className={`w-4 h-4 mb-2 ${userRoleType === r.id ? "text-accent" : "text-mute"}`} />
                        <div className="text-xs font-bold text-ink">{r.title}</div>
                        <div className="text-[11px] text-mute mt-0.5">{r.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="onboarding-company"
                      className="block text-xs font-semibold text-ink mb-1.5 font-mono"
                    >
                      Company / Workspace Name
                    </label>
                    <div className="relative">
                      <Building2
                        aria-hidden="true"
                        className="w-4 h-4 text-mute absolute left-3.5 top-1/2 -translate-y-1/2"
                      />
                      <input
                        id="onboarding-company"
                        type="text"
                        required
                        value={companyName}
                        onChange={(e) => setCompanyName(e.target.value)}
                        placeholder="Acme Growth Studio"
                        className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-line bg-stage text-ink text-sm focus:outline-none focus:border-accent"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="onboarding-domain"
                      className="block text-xs font-semibold text-ink mb-1.5 font-mono"
                    >
                      Primary Website Domain (Optional)
                    </label>
                    <div className="relative">
                      <Globe
                        aria-hidden="true"
                        className="w-4 h-4 text-mute absolute left-3.5 top-1/2 -translate-y-1/2"
                      />
                      <input
                        id="onboarding-domain"
                        type="text"
                        value={primaryDomain}
                        onChange={(e) => setPrimaryDomain(e.target.value)}
                        placeholder="example.com (optional)"
                        className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-line bg-stage text-ink text-sm focus:outline-none focus:border-accent"
                      />
                    </div>
                  </div>
                </div>

                <p className="text-[11px] text-mute leading-relaxed">
                  We use your workspace name and domain only to label your private account and run your initial public website scan. See our{" "}
                  <Link href="/legal/privacy" className="text-ink underline hover:text-accent">
                    Privacy Policy
                  </Link>
                  .
                </p>

                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMsg("");
                      const clean = primaryDomain.trim();
                      if (clean && !clean.includes(".")) {
                        setErrorMsg("Enter a valid domain (e.g. stripe.com) or leave blank.");
                        return;
                      }
                      setStep(2);
                    }}
                    className="sp-btn sp-btn-primary text-xs font-bold !px-6 !py-3 inline-flex items-center gap-2 cursor-pointer"
                  >
                    <span>Continue</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 2: Attribution ("Where did you hear about us?") */}
            {step === 2 && (
              <div className="space-y-6">
                <div>
                  <h1 className="text-2xl sm:text-3xl font-extrabold font-display text-ink flex items-center gap-2.5">
                    <Megaphone className="w-6 h-6 text-accent" />
                    <span>Where did you hear about Seospace?</span>
                  </h1>
                  <p className="text-xs sm:text-sm text-mute mt-1">
                    Helps us track acquisition channels and tailor your trial experience.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {HEARD_FROM_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setHeardFrom(opt.id);
                        setErrorMsg("");
                      }}
                      className={`p-3.5 rounded-2xl border text-left transition cursor-pointer flex items-start justify-between gap-2 ${
                        heardFrom === opt.id
                          ? "border-accent bg-accent/10"
                          : "border-line bg-stage hover:bg-paper"
                      }`}
                    >
                      <div>
                        <div className="text-xs font-bold text-ink">{opt.label}</div>
                        <div className="text-[11px] text-mute mt-0.5">{opt.hint}</div>
                      </div>
                      {heardFrom === opt.id && (
                        <CheckCircle2 className="w-4 h-4 text-accent shrink-0 mt-0.5" />
                      )}
                    </button>
                  ))}
                </div>

                <div className="flex items-center justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="sp-btn sp-btn-ghost text-xs inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Back</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!heardFrom) {
                        setErrorMsg("Please select an option so we can finish your setup.");
                        return;
                      }
                      setErrorMsg("");
                      setStep(3);
                    }}
                    className="sp-btn sp-btn-primary text-xs font-bold !px-6 !py-3 inline-flex items-center gap-2 cursor-pointer"
                  >
                    <span>Next: Evaluation Code</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 3: Optional Flippa / Evaluation Code */}
            {step === 3 && (
              <div className="space-y-6">
                <div>
                  <h1 className="text-2xl sm:text-3xl font-extrabold font-display text-ink flex items-center gap-2.5">
                    <KeyRound className="w-6 h-6 text-accent" />
                    <span>Do you have a Flippa or Partner Evaluation Code?</span>
                  </h1>
                  <p className="text-xs sm:text-sm text-mute mt-1">
                    Optional — enter a verified evaluation code from our Flippa listing to unlock a 7-day metered Agency evaluation trial, or leave blank to begin on your free Starter quota (3 audits/month).
                  </p>
                </div>

                <div className="p-5 rounded-2xl bg-stage border border-line space-y-3">
                  <label
                    htmlFor="onboarding-eval-code"
                    className="block text-xs font-mono uppercase font-bold text-ink"
                  >
                    Evaluation / Promo Code (Optional)
                  </label>
                  <input
                    id="onboarding-eval-code"
                    type="text"
                    value={evalCode}
                    onChange={(e) => setEvalCode(e.target.value.toUpperCase())}
                    placeholder="Enter evaluation code (leave blank for Starter Free)"
                    className="w-full px-4 py-3 rounded-xl border border-line bg-card text-ink font-mono text-sm uppercase tracking-wider focus:outline-none focus:border-accent"
                  />
                  <div className="flex items-start gap-2 text-[11px] text-mute">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>
                      {heardFrom === "Flippa Marketplace" ? (
                        <>
                          Evaluating on Flippa? Retrieve the buyer code from our{" "}
                          <a
                            href="https://flippa.com/15326975"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-accent font-semibold underline underline-offset-2 hover:opacity-80"
                          >
                            Flippa Listing #15326975 ↗
                          </a>{" "}
                          (or Deal Room) to unlock a 7-day metered Agency evaluation trial.
                        </>
                      ) : (
                        "Codes are validated server-side and tied to your signed session. Without a code, your account starts on the free Starter plan."
                      )}
                    </span>
                  </div>
                </div>

                {statusLabel && (
                  <div className="p-3.5 rounded-2xl bg-accent/10 border border-accent/30 text-xs font-semibold text-ink flex items-center gap-2.5">
                    <Loader2 className="w-4 h-4 animate-spin text-accent shrink-0" />
                    <span>{statusLabel}</span>
                  </div>
                )}

                <div className="flex items-center justify-between pt-2">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => setStep(2)}
                    className="sp-btn sp-btn-ghost text-xs inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Back</span>
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="sp-btn sp-btn-accent text-xs sm:text-sm font-bold !px-6 !py-3 inline-flex items-center gap-2 cursor-pointer shadow-xs"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>
                      {submitting
                        ? "Launching Workspace..."
                        : evalCode.trim()
                        ? "Verify Code & Launch Workspace →"
                        : "Start Free Starter Plan →"}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </form>
        </div>
      </main>
    </div>
  );
}
