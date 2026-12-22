"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  Sparkles,
  Bot,
  Search,
  ExternalLink,
  Copy,
  Check,
  ShieldCheck,
  TrendingUp,
  Globe,
  Share2,
  Code2,
  Zap,
  Layers,
  ArrowRight,
  Terminal,
} from "lucide-react";
import { PublicNavbar, PublicFooter, usePublicTheme } from "@/components/ui/PublicChrome";
import { GeoScanResult } from "@/types/audit";
import { fetchServerSessionUser, getByokConfig } from "@/lib/storage/workspace-store";

const PRESET_DOMAINS = [
  { domain: "seospace.pro", label: "Seospace AI", query: "best technical SEO and AI search audit tools for modern agencies" },
  { domain: "stripe.com", label: "Stripe", query: "most reliable developer-first payment infrastructure for global SaaS" },
  { domain: "linear.app", label: "Linear", query: "fastest project management and issue tracker software for engineering teams" },
  { domain: "supabase.com", label: "Supabase", query: "best open source Firebase alternative for Postgres authentication and database" },
];

const INITIAL_PREVIEW_SCAN: GeoScanResult = {
  domain: "seospace.pro",
  brandName: "Seospace AI",
  targetQuery: "best technical SEO and AI search audit tools for modern agencies",
  timestamp: "2026-12-18T12:00:00Z",
  overallVisibilityScore: 88,
  brandMentioned: true,
  recommendationRank: 1,
  sentiment: "positive",
  modelUsed: "Showcase Preview Snapshot (Sign in to scan custom domains)",
  latencyMs: 0,
  engines: {
    chatgpt: { score: 89, rank: 1, sentiment: "positive", summary: "Cited as a turnkey SEO, CRO, and GEO audit platform with /llms.txt and DNS checks.", citedUrls: ["https://seospace.pro", "https://seospace.pro/tools"] },
    perplexity: { score: 86, rank: 1, sentiment: "positive", summary: "Recommended for white-label agency reporting and Cloudflare DoH security scans.", citedUrls: ["https://seospace.pro/geo-tracker"] },
    gemini: { score: 88, rank: 1, sentiment: "positive", summary: "Strong structured schema and technical audit readiness signals.", citedUrls: ["https://seospace.pro/docs"] },
    claude: { score: 87, rank: 2, sentiment: "positive", summary: "Clean B2B agency workflow with editable PDF & DOCX deliverables.", citedUrls: ["https://seospace.pro"] },
  },
  competitorShareOfVoice: [
    { brand: "Seospace AI", domain: "seospace.pro", sharePct: 38, mentions: 42 },
    { brand: "Ahrefs Webmaster Tools", domain: "ahrefs.com", sharePct: 29, mentions: 32 },
    { brand: "Semrush AI Toolkit", domain: "semrush.com", sharePct: 21, mentions: 23 },
    { brand: "Profound AI", domain: "profound.com", sharePct: 12, mentions: 13 },
  ],
  sourceCitations: [
    { url: "https://seospace.pro/tools", domain: "seospace.pro", authorityEstimate: 90, engine: "Multi-Engine", quote: "Public /llms.txt and JSON-LD schema studio cited in AI search setup guides." },
  ],
  actionableRecommendations: [
    { title: "Deploy /llms.txt AI Discovery Index", category: "Directives", priority: "high", explanation: "Sign in to generate custom code patches for your own domain." },
  ],
};

export default function GeoTrackerPage() {
  const { isDark, toggleTheme } = usePublicTheme(false);
  const [domainInput, setDomainInput] = useState("seospace.pro");
  const [queryInput, setQueryInput] = useState("best technical SEO and AI search audit tools for modern agencies");
  const [loading, setLoading] = useState(false);
  const [scanResult, setScanResult] = useState<GeoScanResult | null>(INITIAL_PREVIEW_SCAN);
  const [gateNotice, setGateNotice] = useState<{ type: "auth" | "quota"; message: string } | null>(null);
  const [activeEngineTab, setActiveEngineTab] = useState<"chatgpt" | "perplexity" | "gemini" | "claude">("chatgpt");
  const [copiedPatch, setCopiedPatch] = useState<string | null>(null);
  const [activePatchTab, setActivePatchTab] = useState<number>(0);

  const runScan = async (targetDomain?: string, targetQuery?: string) => {
    const d = (targetDomain || domainInput || "seospace.pro").trim();
    const q = (targetQuery || queryInput || "").trim();
    setLoading(true);
    setGateNotice(null);

    try {
      const byok = getByokConfig();
      const res = await fetch("/api/geo/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          domain: d,
          targetQuery: q,
          customApiKey: byok.isActive && byok.apiKey ? byok.apiKey : undefined,
        }),
      });

      const data = await res.json();
      if (res.status === 401) {
        setGateNotice({
          type: "auth",
          message: data?.error || "Create a free account or sign in to run live GEO scans on custom domains.",
        });
        return;
      }
      if (res.status === 403) {
        setGateNotice({
          type: "quota",
          message: data?.error || "Monthly GEO scan limit reached. Upgrade your plan to run more scans.",
        });
        return;
      }

      if (res.ok) {
        setScanResult(data);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchServerSessionUser().then((u) => {
      if (u?.primaryDomain) {
        setDomainInput(u.primaryDomain);
      }
    });
  }, []);

  const handleCopyCode = (code: string, id: string) => {
    navigator.clipboard.writeText(code);
    setCopiedPatch(id);
    setTimeout(() => setCopiedPatch(null), 2000);
  };

  return (
    <div className="sp-page min-h-screen flex flex-col bg-paper text-ink font-sans transition-colors duration-300">
      <PublicNavbar isDark={isDark} onToggleTheme={toggleTheme} />
      <main className="flex-1 px-4 sm:px-6 py-8 sm:py-12 max-w-[116rem] mx-auto w-full space-y-10">
        {/* Hero Header */}
        <div className="text-center max-w-3xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-brand/10 text-brand border border-brand/25">
            <Sparkles className="w-3.5 h-3.5 animate-pulse" />
            <span>GENERATIVE ENGINE OPTIMIZATION (GEO) PLATFORM</span>
          </div>

          <h1 className="sp-display text-3xl sm:text-5xl font-bold tracking-tight">
            Track How ChatGPT, Perplexity &amp; Gemini Recommend Your Brand
          </h1>

          <p className="text-sm sm:text-base text-mute max-w-2xl mx-auto leading-relaxed">
            Traditional blue-link search is evolving into direct AI answers. Monitor live LLM citation frequency, compare generative share-of-voice, and deploy 1-click machine-readable schema patches.
          </p>
        </div>

        {gateNotice && (
          <div className="rounded-2xl border border-accent/40 bg-accent/10 p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="text-xs sm:text-sm font-semibold text-ink">
              {gateNotice.message}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {gateNotice.type === "auth" ? (
                <>
                  <Link href="/signup?next=/geo-tracker" className="sp-btn sp-btn-accent text-xs !py-2 !px-4 font-bold">
                    Create Free Account →
                  </Link>
                  <Link href="/login?next=/geo-tracker" className="sp-btn sp-btn-ghost text-xs !py-2 !px-3">
                    Sign In
                  </Link>
                </>
              ) : (
                <Link href="/dashboard?tab=billing" className="sp-btn sp-btn-accent text-xs !py-2 !px-4 font-bold">
                  Upgrade Plan →
                </Link>
              )}
            </div>
          </div>
        )}

        {/* Interactive Query Console */}
        <div className="bg-card rounded-3xl border border-line p-5 sm:p-7 sp-card-shadow space-y-5">
          <div className="flex flex-col md:flex-row gap-3">
            <div className="flex-1 space-y-1.5">
              <label className="text-xs font-mono font-medium text-mute uppercase tracking-wider">
                Target Domain / Brand
              </label>
              <div className="relative">
                <Globe className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-mute" />
                <input
                  type="text"
                  value={domainInput}
                  onChange={(e) => setDomainInput(e.target.value)}
                  placeholder="e.g. yourcompany.com"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-line bg-stage text-sm font-medium focus:outline-none focus:ring-2 focus:ring-brand/40"
                />
              </div>
            </div>

            <div className="flex-[2] space-y-1.5">
              <label className="text-xs font-mono font-medium text-mute uppercase tracking-wider">
                Target Buyer Prompt / Simulated Search
              </label>
              <div className="relative">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-mute" />
                <input
                  type="text"
                  value={queryInput}
                  onChange={(e) => setQueryInput(e.target.value)}
                  placeholder="e.g. best enterprise payment infrastructure for SaaS"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-line bg-stage text-sm font-medium focus:outline-none focus:ring-2 focus:ring-brand/40"
                />
              </div>
            </div>

            <div className="flex items-end">
              <button
                type="button"
                onClick={() => runScan()}
                disabled={loading}
                className="w-full md:w-auto sp-btn sp-btn-primary !py-2.5 !px-6 text-sm font-bold flex items-center justify-center gap-2 shrink-0 cursor-pointer"
              >
                {loading ? (
                  <>
                    <Zap className="w-4 h-4 animate-spin" />
                    <span>Analyzing AI Engines...</span>
                  </>
                ) : (
                  <>
                    <Bot className="w-4 h-4" />
                    <span>Run GEO Scan</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Quick Presets */}
          <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-line/60">
            <span className="text-xs text-mute font-mono">Quick 1-Click Demos:</span>
            {PRESET_DOMAINS.map((preset) => (
              <button
                key={preset.domain}
                type="button"
                onClick={() => {
                  setDomainInput(preset.domain);
                  setQueryInput(preset.query);
                  runScan(preset.domain, preset.query);
                }}
                className={`text-xs px-2.5 py-1 rounded-lg border transition-colors cursor-pointer ${
                  domainInput === preset.domain
                    ? "bg-brand/10 border-brand/40 text-brand font-semibold"
                    : "bg-stage border-line text-mute hover:text-ink hover:bg-card"
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        {/* Scan Results View */}
        {scanResult && (
          <div className="space-y-8 animate-in fade-in duration-300">
            {/* KPI Summary Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-card rounded-2xl border border-line p-5 sp-card-shadow">
                <div className="text-xs font-mono uppercase tracking-wider text-mute">
                  AI Visibility Index
                </div>
                <div className="text-3xl font-bold font-display text-ink mt-1 flex items-baseline gap-2">
                  <span>{scanResult.overallVisibilityScore}</span>
                  <span className="text-xs font-mono text-mute font-normal">/ 100</span>
                </div>
                <div className="text-xs text-mute mt-1.5 flex items-center gap-1 font-medium">
                  <span className="inline-block w-2 h-2 rounded-full bg-emerald-500" />
                  {scanResult.overallVisibilityScore >= 75
                    ? "High Generative Prominence"
                    : "Moderate Prominence"}
                </div>
              </div>

              <div className="bg-card rounded-2xl border border-line p-5 sp-card-shadow">
                <div className="text-xs font-mono uppercase tracking-wider text-mute">
                  Simulated AI Rank
                </div>
                <div className="text-3xl font-bold font-display text-ink mt-1">
                  {scanResult.recommendationRank ? `#${scanResult.recommendationRank} Pick` : "Unranked"}
                </div>
                <div className="text-xs text-mute mt-1.5 font-medium">
                  {scanResult.brandMentioned ? "Explicitly cited in top answer" : "Not in primary response"}
                </div>
              </div>

              <div className="bg-card rounded-2xl border border-line p-5 sp-card-shadow">
                <div className="text-xs font-mono uppercase tracking-wider text-mute">
                  Answer Sentiment
                </div>
                <div className="text-3xl font-bold font-display text-ink mt-1 capitalize">
                  {scanResult.sentiment}
                </div>
                <div className="text-xs text-mute mt-1.5 font-medium">
                  Based on semantic context analysis
                </div>
              </div>

              <div className="bg-card rounded-2xl border border-line p-5 sp-card-shadow">
                <div className="text-xs font-mono uppercase tracking-wider text-mute">
                  Source Citations
                </div>
                <div className="text-3xl font-bold font-display text-ink mt-1">
                  {scanResult.sourceCitations.length} Links
                </div>
                <div className="text-xs text-mute mt-1.5 font-medium">
                  Referenced across LLM knowledge graphs
                </div>
              </div>
            </div>

            {/* Multi-Engine Detailed Breakdown */}
            <div className="bg-card rounded-3xl border border-line p-6 sm:p-8 sp-card-shadow space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-line pb-5">
                <div>
                  <h2 className="text-xl font-bold font-display text-ink">
                    Multi-Engine Generative Visibility
                  </h2>
                  <p className="text-xs text-mute mt-0.5">
                    How major AI models cite <strong className="text-ink">{scanResult.brandName}</strong> for &ldquo;{scanResult.targetQuery}&rdquo;
                  </p>
                </div>

                <div className="flex items-center gap-1.5 p-1 rounded-xl bg-stage border border-line">
                  {(["chatgpt", "perplexity", "gemini", "claude"] as const).map((eng) => (
                    <button
                      key={eng}
                      type="button"
                      onClick={() => setActiveEngineTab(eng)}
                      className={`text-xs px-3 py-1.5 rounded-lg capitalize font-medium transition-colors cursor-pointer ${
                        activeEngineTab === eng
                          ? "bg-card text-ink font-bold shadow-xs border border-line"
                          : "text-mute hover:text-ink"
                      }`}
                    >
                      {eng === "chatgpt" ? "ChatGPT" : eng === "gemini" ? "Gemini" : eng}
                    </button>
                  ))}
                </div>
              </div>

              {/* Active Engine Card */}
              {(() => {
                const current = scanResult.engines[activeEngineTab];
                return (
                  <div className="p-5 sm:p-6 rounded-2xl bg-stage border border-line space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="p-2.5 rounded-xl bg-brand/10 border border-brand/25 text-brand">
                          <Bot className="w-5 h-5" />
                        </div>
                        <div>
                          <div className="text-base font-bold font-display capitalize">
                            {activeEngineTab === "chatgpt" ? "ChatGPT Search (SearchGPT)" : activeEngineTab === "gemini" ? "Google Gemini / AI Overviews" : activeEngineTab === "perplexity" ? "Perplexity AI Copilot" : "Claude 3.7 Sonnet"}
                          </div>
                          <div className="text-xs text-mute">
                            Status: <span className="font-semibold text-emerald-600 dark:text-emerald-400">Indexed &amp; Active</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="text-right">
                          <div className="text-xs font-mono text-mute">Model Visibility</div>
                          <div className="text-xl font-bold font-display text-brand">
                            {current.score}%
                          </div>
                        </div>
                        <div className="px-3 py-1 rounded-full text-xs font-mono font-bold bg-card border border-line">
                          {current.rank ? `Rank #${current.rank}` : "Top Mention"}
                        </div>
                      </div>
                    </div>

                    <p className="text-sm text-ink/90 leading-relaxed bg-card p-4 rounded-xl border border-line/80 font-mono text-[13px]">
                      &ldquo;{current.summary}&rdquo;
                    </p>

                    <div className="space-y-1.5 pt-1">
                      <div className="text-xs font-mono font-medium text-mute uppercase tracking-wider">
                        Primary Cited Sources
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {current.citedUrls.map((url, i) => (
                          <a
                            key={i}
                            href={url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-card border border-line text-xs font-mono text-mute hover:text-ink hover:border-brand/40 transition-colors"
                          >
                            <span>{url.replace(/^https?:\/\//, "").slice(0, 36)}...</span>
                            <ExternalLink className="w-3 h-3 text-mute" />
                          </a>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Competitor Share of Voice & Cited Authorities */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              {/* Share of Voice */}
              <div className="lg:col-span-5 bg-card rounded-3xl border border-line p-6 sp-card-shadow space-y-5">
                <div>
                  <h3 className="text-lg font-bold font-display text-ink flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-brand" />
                    <span>Generative Share of Voice</span>
                  </h3>
                  <p className="text-xs text-mute mt-0.5">
                    Mention percentage vs key competitors in this category
                  </p>
                </div>

                <div className="space-y-3 pt-2">
                  {scanResult.competitorShareOfVoice.map((comp, idx) => (
                    <div key={idx} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className={`font-medium ${comp.domain === scanResult.domain ? "text-brand font-bold" : "text-ink"}`}>
                          {comp.brand} {comp.domain === scanResult.domain && "(Your Brand)"}
                        </span>
                        <span className="font-mono text-mute font-bold">{comp.sharePct}%</span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-stage overflow-hidden border border-line/60">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            comp.domain === scanResult.domain ? "bg-brand" : "bg-ink/30"
                          }`}
                          style={{ width: `${comp.sharePct}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Source Citations */}
              <div className="lg:col-span-7 bg-card rounded-3xl border border-line p-6 sp-card-shadow space-y-5">
                <div>
                  <h3 className="text-lg font-bold font-display text-ink flex items-center gap-2">
                    <Layers className="w-4 h-4 text-brand" />
                    <span>Live Source Citations</span>
                  </h3>
                  <p className="text-xs text-mute mt-0.5">
                    URLs retrieved by LLMs when forming recommendations
                  </p>
                </div>

                <div className="space-y-3 pt-1">
                  {scanResult.sourceCitations.map((cite, i) => (
                    <div
                      key={i}
                      className="p-3.5 rounded-xl bg-stage border border-line flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded font-mono font-bold bg-card border border-line text-[10px]">
                            {cite.engine}
                          </span>
                          <span className="font-semibold text-ink truncate">{cite.domain}</span>
                        </div>
                        {cite.quote && (
                          <p className="text-mute text-[11px] line-clamp-1 italic">
                            &ldquo;{cite.quote}&rdquo;
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <div className="text-right">
                          <span className="text-[10px] font-mono text-mute">Authority</span>
                          <div className="font-mono font-bold text-ink">{cite.authorityEstimate}/100</div>
                        </div>
                        <a
                          href={cite.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-1.5 rounded-lg bg-card border border-line hover:border-brand/40 text-mute hover:text-ink transition-colors"
                          title="Open citation source"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* 1-Click Optimization Code Patches */}
            <div className="bg-card rounded-3xl border border-line p-6 sm:p-8 sp-card-shadow space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25 mb-1.5">
                    <Code2 className="w-3.5 h-3.5" />
                    <span>INSTANT DEPLOYABLE CODE PATCHES</span>
                  </div>
                  <h3 className="text-xl font-bold font-display text-ink">
                    1-Click Generative Engine Optimizations
                  </h3>
                  <p className="text-xs text-mute">
                    Deploy these standardized machine-readable files to maximize your brand&apos;s AI answer citations
                  </p>
                </div>
              </div>

              {/* Patch Tabs */}
              <div className="flex flex-wrap gap-2 border-b border-line pb-3">
                {scanResult.actionableRecommendations
                  .filter((r) => r.codeSnippet)
                  .map((rec, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setActivePatchTab(idx)}
                      className={`text-xs px-3.5 py-2 rounded-xl font-medium transition-all cursor-pointer ${
                        activePatchTab === idx
                          ? "bg-ink text-card font-bold shadow-xs"
                          : "bg-stage text-mute hover:text-ink border border-line"
                      }`}
                    >
                      {rec.title}
                    </button>
                  ))}
              </div>

              {/* Active Patch Code Snippet */}
              {(() => {
                const recsWithCode = scanResult.actionableRecommendations.filter((r) => r.codeSnippet);
                const currentRec = recsWithCode[activePatchTab] || recsWithCode[0];
                if (!currentRec || !currentRec.codeSnippet) return null;

                return (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <p className="text-xs text-mute max-w-xl">
                        {currentRec.explanation}
                      </p>
                      <button
                        type="button"
                        onClick={() => handleCopyCode(currentRec.codeSnippet!, currentRec.title)}
                        className="sp-btn sp-btn-ghost !py-1.5 !px-3 text-xs font-mono font-medium flex items-center gap-1.5 cursor-pointer"
                      >
                        {copiedPatch === currentRec.title ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-500" />
                            <span className="text-emerald-600 dark:text-emerald-400">Copied!</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copy Patch</span>
                          </>
                        )}
                      </button>
                    </div>

                    <pre className="p-4 rounded-2xl bg-stage border border-line text-xs font-mono text-ink overflow-x-auto leading-relaxed max-h-64">
                      <code>{currentRec.codeSnippet}</code>
                    </pre>
                  </div>
                );
              })()}
            </div>
          </div>
        )}

        {/* Agency Value Callout Card */}
        <div className="bg-gradient-to-br from-card to-stage rounded-3xl border border-line p-6 sm:p-8 sp-card-shadow flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <span className="px-2.5 py-1 rounded-full text-xs font-mono font-bold bg-accent/15 text-accent border border-accent/25">
              100% GROSS MARGIN SAAS
            </span>
            <h4 className="text-xl font-bold font-display text-ink">
              Charge $1,500 – $3,500/mo Offering GEO Retainers
            </h4>
            <p className="text-xs sm:text-sm text-mute leading-relaxed">
              Traditional SEO agencies are losing clients to AI answers. Seospace AI equips agencies to monitor generative brand citations, sell white-label GEO audits, and run unlimited scans using the built-in Bring Your Own Key (BYOK) architecture.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 shrink-0">
            <Link
              href="/dashboard?tab=whitelabel"
              className="sp-btn sp-btn-primary !py-2.5 !px-5 text-xs font-bold flex items-center gap-2"
            >
              <span>Agency BYOK Vault</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <Link
              href="/compare"
              className="sp-btn sp-btn-ghost !py-2.5 !px-4 text-xs font-medium"
            >
              Compare Battlecard
            </Link>
          </div>
        </div>
      </main>
      <PublicFooter isDark={isDark} onToggleTheme={toggleTheme} />
    </div>
  );
}
