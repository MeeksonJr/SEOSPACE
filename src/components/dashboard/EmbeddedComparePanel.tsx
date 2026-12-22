"use client";

import React, { useEffect, useState } from "react";
import { ArrowRight, Globe, Loader2, Sparkles, Swords } from "lucide-react";
import { SAMPLE_AUDITS } from "@/lib/sample-audits";
import { AuditReport, PillarKey } from "@/types/audit";

const PILLAR_KEYS: PillarKey[] = ["seo", "cro", "geo", "a11y", "security"];

interface EmbeddedComparePanelProps {
  defaultPrimary?: string;
  onQuotaExceeded: (featureName: string) => void;
  onDraftOutrankArticle?: (keyword: string, domain: string) => void;
}

export function EmbeddedComparePanel({
  defaultPrimary,
  onQuotaExceeded,
  onDraftOutrankArticle,
}: EmbeddedComparePanelProps) {
  const resolvedDefaultPrimary =
    defaultPrimary && defaultPrimary !== "*"
      ? defaultPrimary.startsWith("http")
        ? defaultPrimary
        : `https://${defaultPrimary}`
      : "https://linear.app";

  const [primaryInput, setPrimaryInput] = useState(resolvedDefaultPrimary);
  const [competitorInput, setCompetitorInput] = useState("https://stripe.com");
  const [forceRefresh, setForceRefresh] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState(
    "Compare any two live domains across SEO, CRO, GEO, Accessibility & DNS Security."
  );

  const [primaryReport, setPrimaryReport] = useState<AuditReport>(
    SAMPLE_AUDITS["linear-app"] || SAMPLE_AUDITS["stripe-com"]
  );
  const [competitorReport, setCompetitorReport] = useState<AuditReport>(
    SAMPLE_AUDITS["stripe-com"]
  );

  useEffect(() => {
    if (defaultPrimary && defaultPrimary !== "*") {
      setPrimaryInput(
        defaultPrimary.startsWith("http")
          ? defaultPrimary
          : `https://${defaultPrimary}`
      );
    }
  }, [defaultPrimary]);

  async function runComparison(
    pUrl = primaryInput,
    cUrl = competitorInput,
    refresh = forceRefresh
  ) {
    if (!pUrl.trim() || !cUrl.trim()) return;
    setLoading(true);
    setErrorMsg(null);
    setStatusMessage(`Scanning ${pUrl} vs ${cUrl}...`);

    try {
      const [resP, resC] = await Promise.all([
        fetch("/api/audit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: pUrl.trim(), forceRefresh: refresh }),
        }),
        fetch("/api/audit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: cUrl.trim(), forceRefresh: refresh }),
        }),
      ]);

      if (resP.status === 403 || resC.status === 403) {
        onQuotaExceeded("Competitor Battlecard");
        setStatusMessage("Monthly audit quota reached.");
        return;
      }

      const dataP = await resP.json();
      const dataC = await resC.json();

      if (!resP.ok || !resC.ok) {
        setErrorMsg(
          dataP?.error || dataC?.error || "Could not complete domain comparison."
        );
        return;
      }

      const pReport: AuditReport = dataP.report;
      const cReport: AuditReport = dataC.report;
      setPrimaryReport(pReport);
      setCompetitorReport(cReport);

      const winnerDomain =
        pReport.overallScore >= cReport.overallScore
          ? pReport.domain
          : cReport.domain;

      setStatusMessage(
        `Saved comparison: ${winnerDomain} leads (${Math.max(
          pReport.overallScore,
          cReport.overallScore
        )}/100).`
      );

      // Persist comparison to scoped server DB
      fetch("/api/db", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "save_comparison",
          comparison: {
            id: `cmp-${Date.now()}`,
            primaryUrl: pReport.url,
            competitorUrl: cReport.url,
            primaryDomain: pReport.domain,
            competitorDomain: cReport.domain,
            primaryScore: pReport.overallScore,
            competitorScore: cReport.overallScore,
            winnerDomain,
            scoreDelta: Math.abs(pReport.overallScore - cReport.overallScore),
            createdAt: new Date().toISOString(),
          },
        }),
      }).catch(() => {});
    } catch {
      setErrorMsg("Network error running domain comparison.");
    } finally {
      setLoading(false);
    }
  }

  const delta = primaryReport.overallScore - competitorReport.overallScore;
  const primaryLeads = delta >= 0;

  return (
    <div className="w-full px-5 sm:px-8 py-6 space-y-6 text-ink">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-accent">
            Head-to-Head Competitor Intelligence
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold text-ink font-display mt-0.5">
            Competitor Battlecard
          </h1>
          <p className="text-xs sm:text-sm text-mute mt-1">{statusMessage}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setPrimaryInput("https://linear.app");
              setCompetitorInput("https://stripe.com");
              runComparison("https://linear.app", "https://stripe.com", false);
            }}
            className="px-3 py-1.5 rounded-full border border-line bg-stage hover:bg-ink hover:text-paper text-xs font-mono transition cursor-pointer"
          >
            linear.app vs stripe.com
          </button>
          <button
            type="button"
            onClick={() => {
              setPrimaryInput("https://linear.app");
              setCompetitorInput("https://vercel.com");
              runComparison("https://linear.app", "https://vercel.com", false);
            }}
            className="px-3 py-1.5 rounded-full border border-line bg-stage hover:bg-ink hover:text-paper text-xs font-mono transition cursor-pointer"
          >
            linear.app vs vercel.com
          </button>
        </div>
      </div>

      {/* Dual Input Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          runComparison();
        }}
        className="rounded-3xl border border-line bg-card p-5 space-y-4 sp-card-shadow"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-end">
          <div className="lg:col-span-5 space-y-1.5">
            <label
              htmlFor="cmp-primary-url"
              className="text-[11px] font-mono font-bold uppercase text-cobalt block"
            >
              Primary Target (Your Domain)
            </label>
            <div className="flex items-center gap-2 rounded-2xl border border-line bg-stage px-3.5 py-2.5">
              <Globe className="w-4 h-4 text-cobalt shrink-0" />
              <input
                id="cmp-primary-url"
                type="text"
                required
                value={primaryInput}
                onChange={(e) => setPrimaryInput(e.target.value)}
                placeholder="https://yourdomain.com"
                className="w-full bg-transparent text-xs font-mono text-ink focus:outline-none"
              />
            </div>
          </div>

          <div className="lg:col-span-5 space-y-1.5">
            <label
              htmlFor="cmp-competitor-url"
              className="text-[11px] font-mono font-bold uppercase text-accent block"
            >
              Competitor Benchmark
            </label>
            <div className="flex items-center gap-2 rounded-2xl border border-line bg-stage px-3.5 py-2.5">
              <Swords className="w-4 h-4 text-accent shrink-0" />
              <input
                id="cmp-competitor-url"
                type="text"
                required
                value={competitorInput}
                onChange={(e) => setCompetitorInput(e.target.value)}
                placeholder="https://competitor.com"
                className="w-full bg-transparent text-xs font-mono text-ink focus:outline-none"
              />
            </div>
          </div>

          <div className="lg:col-span-2">
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 px-4 rounded-2xl bg-accent text-[#141413] font-bold text-xs inline-flex items-center justify-center gap-1.5 hover:opacity-90 disabled:opacity-60 cursor-pointer transition"
            >
              {loading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Scanning...</span>
                </>
              ) : (
                <>
                  <span>Compare</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </div>
        </div>

        <label className="inline-flex items-center gap-2 text-xs text-mute cursor-pointer">
          <input
            type="checkbox"
            checked={forceRefresh}
            onChange={(e) => setForceRefresh(e.target.checked)}
            className="w-4 h-4 rounded accent-[#ff4d14]"
          />
          <span>Force fresh live DOM + Cloudflare DNS crawl</span>
        </label>
      </form>

      {errorMsg && (
        <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-xs font-semibold text-rose-600 dark:text-rose-400">
          {errorMsg}
        </div>
      )}

      {/* Winner Summary Banner */}
      <div className="rounded-3xl border border-line bg-card p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 sp-card-shadow">
        <div>
          <span className="text-[11px] font-mono uppercase tracking-wider font-bold text-accent">
            Head-to-Head Verdict • {Math.abs(delta)} Point Gap
          </span>
          <h2 className="text-xl font-bold font-display text-ink mt-1">
            {primaryLeads ? primaryReport.domain : competitorReport.domain} leads (
            {Math.max(primaryReport.overallScore, competitorReport.overallScore)}/100 vs{" "}
            {Math.min(primaryReport.overallScore, competitorReport.overallScore)}/100)
          </h2>
          <p className="text-xs text-mute mt-1">
            {primaryLeads
              ? `${primaryReport.domain} outperforms ${competitorReport.domain} across core technical and conversion pillars.`
              : `${primaryReport.domain} can close the ${Math.abs(
                  delta
                )}-point gap by fixing critical defects and publishing outrank content.`}
          </p>
        </div>

        {onDraftOutrankArticle && (
          <button
            type="button"
            onClick={() =>
              onDraftOutrankArticle(
                `${primaryReport.domain} vs ${competitorReport.domain}`,
                primaryReport.domain
              )
            }
            className="px-4 py-2.5 rounded-2xl bg-ink text-paper font-bold text-xs inline-flex items-center gap-1.5 hover:opacity-90 shrink-0 cursor-pointer transition"
          >
            <Sparkles className="w-3.5 h-3.5 text-accent" />
            <span>Draft Outrank Article →</span>
          </button>
        )}
      </div>

      {/* Side-by-Side Pillar Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {[
          {
            label: "Primary Target",
            report: primaryReport,
            badgeClass: "bg-cobalt/15 text-cobalt",
          },
          {
            label: "Competitor Benchmark",
            report: competitorReport,
            badgeClass: "bg-accent/15 text-accent",
          },
        ].map((side) => (
          <div
            key={side.label}
            className="rounded-3xl border border-line bg-card p-6 space-y-4 sp-card-shadow"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span
                  className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase ${side.badgeClass}`}
                >
                  {side.label}
                </span>
                <h3 className="text-xl font-bold font-display text-ink mt-1.5">
                  {side.report.domain}
                </h3>
                <p className="text-xs font-mono text-mute truncate max-w-xs">
                  {side.report.url}
                </p>
              </div>
              <div className="text-right">
                <div className="text-3xl font-extrabold font-display text-ink">
                  {side.report.overallScore}
                  <span className="text-sm font-normal text-mute">/100</span>
                </div>
                <div className="text-[11px] font-mono text-mute">
                  Grade {side.report.letterGrade}
                </div>
              </div>
            </div>

            <div className="space-y-3 pt-2 border-t border-line">
              {PILLAR_KEYS.map((pk) => {
                const pillar = side.report.pillars[pk];
                const score = pillar?.score ?? 0;
                return (
                  <div key={pk} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-ink">
                        {pillar?.label || pk.toUpperCase()}
                      </span>
                      <span className="font-mono font-bold text-ink">
                        {score}/100
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-stage overflow-hidden">
                      <div
                        className="h-full bg-accent transition-all duration-300"
                        style={{ width: `${Math.min(100, Math.max(0, score))}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
