"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  Globe,
  Search,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Clock,
  Download,
  ExternalLink,
  RefreshCw,
  Zap,
  ArrowRight,
  Filter,
  Layers,
  FileText,
} from "lucide-react";
import { PublicNavbar, PublicFooter, usePublicTheme } from "@/components/ui/PublicChrome";
import { CrawledPageItem, SitemapCrawlResult } from "@/types/audit";
import { fetchServerSessionUser } from "@/lib/storage/workspace-store";

const PRESET_DOMAINS = [
  { domain: "seospace.pro", label: "Seospace AI" },
  { domain: "stripe.com", label: "Stripe" },
  { domain: "voice-one.com", label: "Voice One" },
  { domain: "linear.app", label: "Linear" },
];

const INITIAL_PREVIEW_CRAWL: SitemapCrawlResult = {
  domain: "seospace.pro",
  sitemapUrl: "https://seospace.pro/sitemap.xml",
  crawledAt: "2026-12-18T12:00:00Z",
  totalUrls: 4,
  healthScore: 96,
  statusBreakdown: { ok200: 4, redirects3xx: 0, broken4xx: 0, serverErrors5xx: 0 },
  metrics: { missingTitles: 0, missingDescriptions: 0, missingH1: 0, slowPagesCount: 0, avgResponseTimeMs: 142 },
  pages: [
    { url: "https://seospace.pro/", path: "/", statusCode: 200, title: "Seospace AI — SEO, CRO & GEO Platform", titleLength: 39, hasMetaDescription: true, metaDescriptionLength: 148, hasH1: true, wordCount: 1120, responseTimeMs: 120, isIndexable: true, issues: [] },
    { url: "https://seospace.pro/tools", path: "/tools", statusCode: 200, title: "Free SEO & GEO Growth Tools", titleLength: 27, hasMetaDescription: true, metaDescriptionLength: 138, hasH1: true, wordCount: 740, responseTimeMs: 135, isIndexable: true, issues: [] },
    { url: "https://seospace.pro/compare", path: "/compare", statusCode: 200, title: "Domain Battlecard Comparison", titleLength: 28, hasMetaDescription: true, metaDescriptionLength: 142, hasH1: true, wordCount: 680, responseTimeMs: 158, isIndexable: true, issues: [] },
    { url: "https://seospace.pro/docs", path: "/docs", statusCode: 200, title: "Seospace REST API Reference", titleLength: 27, hasMetaDescription: true, metaDescriptionLength: 136, hasH1: true, wordCount: 910, responseTimeMs: 155, isIndexable: true, issues: [] },
  ],
};

export default function SitemapCrawlerPage() {
  const { isDark, toggleTheme } = usePublicTheme(false);
  const [domainInput, setDomainInput] = useState("seospace.pro");
  const [maxPages, setMaxPages] = useState<number>(25);
  const [loading, setLoading] = useState(false);
  const [crawlResult, setCrawlResult] = useState<SitemapCrawlResult | null>(INITIAL_PREVIEW_CRAWL);
  const [gateNotice, setGateNotice] = useState<{ type: "auth" | "quota"; message: string } | null>(null);
  const [filterMode, setFilterMode] = useState<"all" | "broken" | "redirects" | "issues" | "slow">("all");
  const [searchQuery, setSearchQuery] = useState("");

  const runCrawl = async (targetDomain?: string) => {
    const d = (targetDomain || domainInput || "seospace.pro").trim();
    setLoading(true);
    setGateNotice(null);

    try {
      const res = await fetch("/api/crawler/sitemap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ domain: d, maxPages }),
      });

      const data = await res.json();
      if (res.status === 401) {
        setGateNotice({
          type: "auth",
          message: data?.error || "Create a free account or sign in to crawl custom domains.",
        });
        return;
      }
      if (res.status === 403) {
        setGateNotice({
          type: "quota",
          message: data?.error || "Monthly sitemap crawl limit reached. Upgrade to continue.",
        });
        return;
      }

      if (res.ok) {
        setCrawlResult(data);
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

  const handleExportCsv = () => {
    if (!crawlResult) return;
    const headers = ["URL", "Path", "Status Code", "Title", "Has Meta Desc", "TTFB (ms)", "Issues"];
    const rows = crawlResult.pages.map((p) => [
      `"${p.url}"`,
      `"${p.path}"`,
      p.statusCode,
      `"${(p.title || "").replace(/"/g, '""')}"`,
      p.hasMetaDescription ? "Yes" : "No",
      p.responseTimeMs,
      `"${p.issues.join("; ")}"`,
    ]);
    const csvContent = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `sitemap_crawl_${crawlResult.domain}_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExportJson = () => {
    if (!crawlResult) return;
    const blob = new Blob([JSON.stringify(crawlResult, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `sitemap_crawl_${crawlResult.domain}_${Date.now()}.json`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const filteredPages = (crawlResult?.pages || []).filter((page) => {
    if (searchQuery) {
      const match = page.path.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (page.title || "").toLowerCase().includes(searchQuery.toLowerCase());
      if (!match) return false;
    }

    if (filterMode === "broken") return page.statusCode >= 400;
    if (filterMode === "redirects") return page.statusCode >= 300 && page.statusCode < 400;
    if (filterMode === "issues") return page.issues.length > 0;
    if (filterMode === "slow") return page.responseTimeMs > 500;
    return true;
  });

  return (
    <div className="sp-page min-h-screen flex flex-col bg-paper text-ink font-sans transition-colors duration-300">
      <PublicNavbar isDark={isDark} onToggleTheme={toggleTheme} />

      <main className="flex-1 px-4 sm:px-6 py-8 sm:py-12 max-w-[116rem] mx-auto w-full space-y-10">
        {/* Hero Header */}
        <div className="text-center max-w-3xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-brand/10 text-brand border border-brand/25">
            <Layers className="w-3.5 h-3.5 animate-pulse" />
            <span>MULTI-PAGE ENTERPRISE SITEMAP CRAWLER</span>
          </div>

          <h1 className="sp-display text-3xl sm:text-5xl font-bold tracking-tight">
            Crawl Your Entire Sitemap &amp; Catch Broken Pages
          </h1>

          <p className="text-sm sm:text-base text-mute max-w-2xl mx-auto leading-relaxed">
            Audit dozens of URLs in a single pass. Detect 404 broken links, 301 redirect chains, missing meta descriptions, and slow TTFB responses before Google de-indexes them.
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
                  <Link href="/signup?next=/sitemap-crawler" className="sp-btn sp-btn-accent text-xs !py-2 !px-4 font-bold">
                    Create Free Account →
                  </Link>
                  <Link href="/login?next=/sitemap-crawler" className="sp-btn sp-btn-ghost text-xs !py-2 !px-3">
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

        {/* Input Bar */}
        <div className="bg-card rounded-3xl border border-line p-5 sm:p-7 sp-card-shadow space-y-5">
          <div className="flex flex-col md:flex-row gap-3">
            <div className="flex-1 space-y-1.5">
              <label className="text-xs font-mono font-medium text-mute uppercase tracking-wider">
                Target Domain or Sitemap URL
              </label>
              <div className="relative">
                <Globe className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-mute" />
                <input
                  type="text"
                  value={domainInput}
                  onChange={(e) => setDomainInput(e.target.value)}
                  placeholder="e.g. yourcompany.com or yourcompany.com/sitemap.xml"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-line bg-stage text-sm font-medium focus:outline-none focus:ring-2 focus:ring-brand/40"
                />
              </div>
            </div>

            <div className="w-full md:w-48 space-y-1.5">
              <label className="text-xs font-mono font-medium text-mute uppercase tracking-wider">
                Crawl Depth Limit
              </label>
              <select
                value={maxPages}
                onChange={(e) => setMaxPages(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-stage text-sm font-medium focus:outline-none focus:ring-2 focus:ring-brand/40"
              >
                <option value={15}>15 Pages (Fast)</option>
                <option value={25}>25 Pages (Standard)</option>
                <option value={50}>50 Pages (Full Deep Scan)</option>
              </select>
            </div>

            <div className="flex items-end">
              <button
                type="button"
                onClick={() => runCrawl()}
                disabled={loading}
                className="w-full md:w-auto sp-btn sp-btn-primary !py-2.5 !px-6 text-sm font-bold flex items-center justify-center gap-2 shrink-0 cursor-pointer"
              >
                {loading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Crawling Sitemap...</span>
                  </>
                ) : (
                  <>
                    <Zap className="w-4 h-4" />
                    <span>Start Deep Crawl</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Quick Presets */}
          <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-line/60">
            <span className="text-xs text-mute font-mono">1-Click Demos:</span>
            {PRESET_DOMAINS.map((preset) => (
              <button
                key={preset.domain}
                type="button"
                onClick={() => {
                  setDomainInput(preset.domain);
                  runCrawl(preset.domain);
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

        {/* Results Section */}
        {crawlResult && (
          <div className="space-y-8 animate-in fade-in duration-300">
            {/* KPI Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-card rounded-2xl border border-line p-5 sp-card-shadow">
                <div className="text-xs font-mono uppercase tracking-wider text-mute">
                  Site-Wide Health Score
                </div>
                <div className="text-3xl font-bold font-display text-ink mt-1 flex items-baseline gap-2">
                  <span>{crawlResult.healthScore}</span>
                  <span className="text-xs font-mono text-mute font-normal">/ 100</span>
                </div>
                <div className="text-xs text-mute mt-1.5 flex items-center gap-1 font-medium">
                  <span className="inline-block w-2 h-2 rounded-full bg-emerald-500" />
                  {crawlResult.healthScore >= 80 ? "Optimal Crawlability" : "Action Needed"}
                </div>
              </div>

              <div className="bg-card rounded-2xl border border-line p-5 sp-card-shadow">
                <div className="text-xs font-mono uppercase tracking-wider text-mute">
                  Total URLs Discovered
                </div>
                <div className="text-3xl font-bold font-display text-ink mt-1">
                  {crawlResult.totalUrls} Pages
                </div>
                <div className="text-xs text-mute mt-1.5 font-medium">
                  From {crawlResult.sitemapUrl.replace(/^https?:\/\//, "")}
                </div>
              </div>

              <div className="bg-card rounded-2xl border border-line p-5 sp-card-shadow">
                <div className="text-xs font-mono uppercase tracking-wider text-mute">
                  Broken &amp; Redirects
                </div>
                <div className="text-3xl font-bold font-display text-ink mt-1 flex items-baseline gap-2">
                  <span className={crawlResult.statusBreakdown.broken4xx > 0 ? "text-rose-500" : "text-ink"}>
                    {crawlResult.statusBreakdown.broken4xx}
                  </span>
                  <span className="text-xs text-mute font-normal font-mono">
                    / {crawlResult.statusBreakdown.redirects3xx} redirects
                  </span>
                </div>
                <div className="text-xs text-mute mt-1.5 font-medium">
                  {crawlResult.statusBreakdown.broken4xx === 0
                    ? "0 dead links detected"
                    : "Immediate fix required"}
                </div>
              </div>

              <div className="bg-card rounded-2xl border border-line p-5 sp-card-shadow">
                <div className="text-xs font-mono uppercase tracking-wider text-mute">
                  Average TTFB Latency
                </div>
                <div className="text-3xl font-bold font-display text-ink mt-1">
                  {crawlResult.metrics.avgResponseTimeMs}ms
                </div>
                <div className="text-xs text-mute mt-1.5 font-medium">
                  {crawlResult.metrics.slowPagesCount} slow pages (&gt;800ms)
                </div>
              </div>
            </div>

            {/* URL Table and Controls */}
            <div className="bg-card rounded-3xl border border-line p-6 sm:p-8 sp-card-shadow space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-line pb-5">
                <div>
                  <h2 className="text-xl font-bold font-display text-ink">
                    Crawl Diagnostics ({filteredPages.length} URLs shown)
                  </h2>
                  <p className="text-xs text-mute mt-0.5">
                    Inspected status codes, title tag lengths, meta descriptions, and TTFB
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    className="sp-btn sp-btn-ghost !py-1.5 !px-3 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-brand" />
                    <span>Export CSV</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExportJson}
                    className="sp-btn sp-btn-ghost !py-1.5 !px-3 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-accent" />
                    <span>JSON</span>
                  </button>
                </div>
              </div>

              {/* Filter Tabs & Search */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="flex flex-wrap gap-1.5 w-full sm:w-auto">
                  {(
                    [
                      { id: "all", label: `All (${crawlResult.pages.length})` },
                      { id: "issues", label: `Issues (${crawlResult.pages.filter(p => p.issues.length > 0).length})` },
                      { id: "broken", label: `Broken 404 (${crawlResult.statusBreakdown.broken4xx})` },
                      { id: "redirects", label: `Redirects 3xx (${crawlResult.statusBreakdown.redirects3xx})` },
                      { id: "slow", label: `Slow TTFB (${crawlResult.metrics.slowPagesCount})` },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setFilterMode(t.id)}
                      className={`text-xs px-3 py-1.5 rounded-xl font-medium transition-colors cursor-pointer ${
                        filterMode === t.id
                          ? "bg-ink text-card font-bold shadow-xs"
                          : "bg-stage text-mute hover:text-ink border border-line"
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                <div className="w-full sm:w-64 relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-mute" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search by path or title..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-line bg-stage text-xs focus:outline-none focus:ring-2 focus:ring-brand/40"
                  />
                </div>
              </div>

              {/* Table */}
              <div className="overflow-x-auto border border-line rounded-2xl">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-stage border-b border-line text-mute font-mono uppercase text-[11px]">
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Page Path</th>
                      <th className="py-3 px-4">Document Title</th>
                      <th className="py-3 px-4">Meta Desc</th>
                      <th className="py-3 px-4">TTFB</th>
                      <th className="py-3 px-4">Issues Detected</th>
                      <th className="py-3 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line/60">
                    {filteredPages.map((page, idx) => (
                      <tr key={idx} className="hover:bg-stage/50 transition-colors">
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md font-mono font-bold text-[11px] ${
                              page.statusCode === 200
                                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25"
                                : page.statusCode >= 300 && page.statusCode < 400
                                ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/25"
                                : "bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/25"
                            }`}
                          >
                            {page.statusCode}
                          </span>
                        </td>

                        <td className="py-3 px-4 font-mono font-medium text-ink max-w-[200px] truncate" title={page.url}>
                          {page.path}
                        </td>

                        <td className="py-3 px-4 text-mute max-w-[240px] truncate" title={page.title || "No Title"}>
                          {page.title ? (
                            <span>
                              {page.title} <span className="font-mono text-[10px] text-mute">({page.titleLength}c)</span>
                            </span>
                          ) : (
                            <span className="text-rose-500 italic">Missing Title</span>
                          )}
                        </td>

                        <td className="py-3 px-4 whitespace-nowrap">
                          {page.hasMetaDescription ? (
                            <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Present</span>
                            </span>
                          ) : (
                            <span className="text-amber-500 flex items-center gap-1">
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Missing</span>
                            </span>
                          )}
                        </td>

                        <td className="py-3 px-4 font-mono whitespace-nowrap">
                          <span className={page.responseTimeMs > 500 ? "text-amber-500 font-bold" : "text-ink"}>
                            {page.responseTimeMs}ms
                          </span>
                        </td>

                        <td className="py-3 px-4">
                          {page.issues.length === 0 ? (
                            <span className="text-emerald-600 dark:text-emerald-400 text-[11px]">Pass</span>
                          ) : (
                            <div className="flex flex-col gap-0.5">
                              {page.issues.map((iss, i) => (
                                <span key={i} className="text-rose-500 text-[11px] leading-tight">
                                  • {iss}
                                </span>
                              ))}
                            </div>
                          )}
                        </td>

                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <Link
                            href={`/report/voice-one-com`}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand hover:underline"
                          >
                            <span>Inspect</span>
                            <ArrowRight className="w-3 h-3" />
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Agency Upsell Card */}
        <div className="bg-gradient-to-br from-card to-stage rounded-3xl border border-line p-6 sm:p-8 sp-card-shadow flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <span className="px-2.5 py-1 rounded-full text-xs font-mono font-bold bg-accent/15 text-accent border border-accent/25">
              AGENCY RECURRING RETAINER TOOL
            </span>
            <h4 className="text-xl font-bold font-display text-ink">
              Automate Site-Wide Client Audits Every Month
            </h4>
            <p className="text-xs sm:text-sm text-mute leading-relaxed">
              Agencies use multi-page sitemap crawling to deliver monthly maintenance reports to enterprise clients. Combine this with the SERP Monitor and White-Label PDF Studio for a complete $499/mo client retainer.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 shrink-0">
            <Link
              href="/dashboard?tab=whitelabel"
              className="sp-btn sp-btn-primary !py-2.5 !px-5 text-xs font-bold flex items-center gap-2"
            >
              <span>Agency White-Label</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <Link
              href="/geo-tracker"
              className="sp-btn sp-btn-ghost !py-2.5 !px-4 text-xs font-medium"
            >
              GEO Tracker
            </Link>
          </div>
        </div>
      </main>

      <PublicFooter isDark={isDark} onToggleTheme={toggleTheme} />
    </div>
  );
}
