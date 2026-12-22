"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Code2,
  Download,
  Globe,
  History,
  Layers,
  Loader2,
  Search,
  XCircle,
} from "lucide-react";
import { SitemapCrawlResult } from "@/types/audit";

interface CrawlHistoryItem {
  id: string;
  slug: string;
  domain: string;
  health_score: number;
  total_urls: number;
  created_at: string;
  payload_json: SitemapCrawlResult;
}

interface EmbeddedCrawlerPanelProps {
  defaultDomain?: string;
  plan?: "starter" | "pro" | "agency";
  onQuotaExceeded: (featureName: string) => void;
  onAuditUrl?: (url: string) => void;
}

export function EmbeddedCrawlerPanel({
  defaultDomain = "seospace.pro",
  plan = "starter",
  onQuotaExceeded,
  onAuditUrl,
}: EmbeddedCrawlerPanelProps) {
  const [domainInput, setDomainInput] = useState(defaultDomain);
  const [maxPages, setMaxPages] = useState(plan === "starter" ? 10 : 25);
  const [loading, setLoading] = useState(false);
  const [crawlResult, setCrawlResult] = useState<SitemapCrawlResult | null>(null);
  const [history, setHistory] = useState<CrawlHistoryItem[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [filterMode, setFilterMode] = useState<"all" | "broken" | "issues">("all");

  const loadHistory = async () => {
    try {
      const res = await fetch("/api/crawler/sitemap", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        const rows = Array.isArray(data?.crawls) ? data.crawls : [];
        setHistory(rows);
        if (!crawlResult && rows[0]?.payload_json) {
          setCrawlResult(rows[0].payload_json);
        }
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    void loadHistory();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (defaultDomain && defaultDomain !== "*") {
      setDomainInput(defaultDomain);
    }
  }, [defaultDomain]);

  async function handleRunCrawl(e?: React.FormEvent) {
    if (e) e.preventDefault();
    const clean = domainInput.trim();
    if (!clean) return;
    setLoading(true);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/crawler/sitemap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ domain: clean, maxPages }),
      });
      const data = await res.json();
      if (res.status === 403) {
        onQuotaExceeded("Multi-Page Sitemap Crawls");
        return;
      }
      if (!res.ok) {
        setErrorMsg(data?.error || "Could not crawl sitemap.");
        return;
      }
      setCrawlResult(data);
      void loadHistory();
    } catch {
      setErrorMsg("Network error running sitemap crawl.");
    } finally {
      setLoading(false);
    }
  }

  function handleExportCsv() {
    if (!crawlResult) return;
    const headers = ["URL", "Status", "Title", "Has Meta Desc", "Word Count", "TTFB (ms)", "Issues"];
    const rows = crawlResult.pages.map((p) => [
      `"${p.url}"`,
      p.statusCode,
      `"${(p.title || "").replace(/"/g, '""')}"`,
      p.hasMetaDescription ? "Yes" : "No",
      p.wordCount,
      p.responseTimeMs,
      `"${p.issues.join("; ")}"`,
    ]);
    const blob = new Blob([[headers.join(","), ...rows.map((r) => r.join(","))].join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `sitemap_crawl_${crawlResult.domain}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleExportJson() {
    if (!crawlResult) return;
    const blob = new Blob([JSON.stringify(crawlResult, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `sitemap_crawl_${crawlResult.domain}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const filteredPages = (crawlResult?.pages || []).filter((p) => {
    if (filterMode === "broken") return p.statusCode >= 400;
    if (filterMode === "issues") return p.issues.length > 0;
    return true;
  });

  return (
    <div className="w-full px-5 sm:px-8 py-6 space-y-6 text-ink">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-accent">
            Multi-Page Site Architecture
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold text-ink font-display mt-0.5">
            XML Sitemap Deep Crawler
          </h1>
          <p className="text-xs sm:text-sm text-mute mt-1">
            Inspect HTTP status codes, missing titles/descriptions, H1 hierarchy, and server TTFB across up to {plan === "starter" ? 10 : 50} URLs per crawl.
          </p>
        </div>
        {crawlResult && (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExportCsv}
              className="sp-btn sp-btn-ghost text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>CSV</span>
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              className="sp-btn sp-btn-ghost text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Code2 className="w-3.5 h-3.5" />
              <span>JSON</span>
            </button>
          </div>
        )}
      </div>

      <form
        onSubmit={handleRunCrawl}
        className="bg-card rounded-3xl border border-line p-5 sp-card-shadow grid grid-cols-1 md:grid-cols-12 gap-3"
      >
        <div className="md:col-span-6 relative">
          <Globe className="w-4 h-4 text-mute absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            required
            value={domainInput}
            onChange={(e) => setDomainInput(e.target.value)}
            placeholder="yourdomain.com"
            className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-line bg-stage text-ink text-sm focus:outline-none focus:border-accent"
          />
        </div>
        <div className="md:col-span-3">
          <select
            value={maxPages}
            onChange={(e) => setMaxPages(Number(e.target.value))}
            className="w-full px-3.5 py-2.5 rounded-2xl border border-line bg-stage text-ink text-sm font-semibold focus:outline-none focus:border-accent cursor-pointer"
          >
            <option value={10}>Up to 10 URLs</option>
            {plan !== "starter" && <option value={25}>Up to 25 URLs</option>}
            {plan !== "starter" && <option value={50}>Up to 50 URLs</option>}
          </select>
        </div>
        <div className="md:col-span-3">
          <button
            type="submit"
            disabled={loading}
            className="sp-btn sp-btn-primary w-full py-2.5 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Crawling...</span>
              </>
            ) : (
              <>
                <Search className="w-4 h-4" />
                <span>Start Sitemap Crawl</span>
              </>
            )}
          </button>
        </div>
      </form>

      {history.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1 text-[11px] font-mono uppercase text-mute mr-1">
            <History className="w-3.5 h-3.5 text-accent" />
            Recent Crawls:
          </span>
          {history.slice(0, 6).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setCrawlResult(item.payload_json);
                setDomainInput(item.domain);
              }}
              className={`px-3 py-1 rounded-full border text-xs font-mono transition cursor-pointer ${
                crawlResult?.domain === item.domain &&
                crawlResult?.crawledAt === item.payload_json?.crawledAt
                  ? "bg-ink text-paper border-ink"
                  : "bg-card border-line text-ink hover:bg-stage"
              }`}
            >
              {item.domain} ({item.health_score}/100)
            </button>
          ))}
        </div>
      )}

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-xs font-semibold text-rose-600 dark:text-rose-400">
          {errorMsg}
        </div>
      )}

      {!crawlResult ? (
        <div className="bg-card rounded-3xl border border-line p-8 text-center space-y-3">
          <Layers className="w-8 h-8 text-accent mx-auto" />
          <div className="text-base font-bold font-display text-ink">
            Ready to crawl {domainInput || "your sitemap"}
          </div>
          <p className="text-xs text-mute max-w-md mx-auto">
            Click <strong>Start Sitemap Crawl</strong> to inspect live <code className="font-mono">sitemap.xml</code> URLs or internal links for 404 errors and missing tags.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="bg-card rounded-2xl border border-line p-4">
              <div className="text-[11px] font-mono uppercase text-mute">Health Score</div>
              <div className="text-2xl font-extrabold font-mono text-ink mt-1">
                {crawlResult.healthScore}/100
              </div>
            </div>
            <div className="bg-card rounded-2xl border border-line p-4">
              <div className="text-[11px] font-mono uppercase text-mute">200 OK Pages</div>
              <div className="text-2xl font-extrabold font-mono text-emerald-600 mt-1">
                {crawlResult.statusBreakdown.ok200} / {crawlResult.totalUrls}
              </div>
            </div>
            <div className="bg-card rounded-2xl border border-line p-4">
              <div className="text-[11px] font-mono uppercase text-mute">Broken (4xx/5xx)</div>
              <div className="text-2xl font-extrabold font-mono text-rose-600 mt-1">
                {crawlResult.statusBreakdown.broken4xx + crawlResult.statusBreakdown.serverErrors5xx}
              </div>
            </div>
            <div className="bg-card rounded-2xl border border-line p-4">
              <div className="text-[11px] font-mono uppercase text-mute">Avg TTFB</div>
              <div className="text-2xl font-extrabold font-mono text-ink mt-1">
                {crawlResult.metrics.avgResponseTimeMs}ms
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs">
            {(["all", "issues", "broken"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setFilterMode(m)}
                className={`px-3 py-1.5 rounded-xl font-semibold border cursor-pointer transition ${
                  filterMode === m
                    ? "bg-ink text-paper border-ink"
                    : "bg-card text-mute border-line hover:text-ink"
                }`}
              >
                {m === "all" ? "All URLs" : m === "issues" ? "With Issues" : "Broken Only"}
              </button>
            ))}
          </div>

          <div className="bg-card rounded-3xl border border-line overflow-x-auto sp-card-shadow">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-stage border-b border-line text-[11px] font-mono uppercase text-mute">
                  <th className="py-3 px-4">Path / URL</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Title &amp; Words</th>
                  <th className="py-3 px-4">TTFB</th>
                  <th className="py-3 px-4">Issues</th>
                  {onAuditUrl && <th className="py-3 px-4 text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filteredPages.map((p) => (
                  <tr key={p.url} className="hover:bg-stage/50">
                    <td className="py-3 px-4 font-mono text-ink max-w-xs truncate">
                      {p.path}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-mono font-bold text-[11px] ${
                          p.statusCode >= 400
                            ? "bg-rose-500/15 text-rose-600"
                            : p.statusCode >= 300
                            ? "bg-amber-500/15 text-amber-600"
                            : "bg-emerald-500/15 text-emerald-600"
                        }`}
                      >
                        {p.statusCode >= 400 ? (
                          <XCircle className="w-3 h-3" />
                        ) : p.statusCode >= 300 ? (
                          <AlertTriangle className="w-3 h-3" />
                        ) : (
                          <CheckCircle2 className="w-3 h-3" />
                        )}
                        {p.statusCode}
                      </span>
                    </td>
                    <td className="py-3 px-4 max-w-sm">
                      <div className="font-medium text-ink truncate">
                        {p.title || "(Missing title)"}
                      </div>
                      <div className="text-[10px] text-mute font-mono">
                        {p.wordCount} words • Meta: {p.hasMetaDescription ? `${p.metaDescriptionLength} chars` : "Missing"}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono text-mute">{p.responseTimeMs}ms</td>
                    <td className="py-3 px-4 text-mute">
                      {p.issues.length === 0 ? "Clean" : p.issues.join(", ")}
                    </td>
                    {onAuditUrl && (
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onAuditUrl(p.url)}
                          className="px-2.5 py-1 rounded-lg bg-stage border border-line hover:border-accent text-[11px] font-bold text-ink inline-flex items-center gap-1 cursor-pointer"
                        >
                          <span>Audit</span>
                          <ArrowRight className="w-3 h-3 text-accent" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
