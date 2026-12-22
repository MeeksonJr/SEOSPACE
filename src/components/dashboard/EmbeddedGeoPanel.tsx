"use client";

import React, { useEffect, useState } from "react";
import {
  Bot,
  Check,
  Copy,
  ExternalLink,
  History,
  Loader2,
  Search,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { GeoScanResult } from "@/types/audit";
import { getByokConfig } from "@/lib/storage/workspace-store";

interface GeoHistoryItem {
  id: string;
  slug: string;
  domain: string;
  visibility_score: number;
  created_at: string;
  payload_json: GeoScanResult;
}

interface EmbeddedGeoPanelProps {
  defaultDomain?: string;
  onQuotaExceeded: (featureName: string) => void;
}

export function EmbeddedGeoPanel({
  defaultDomain = "seospace.pro",
  onQuotaExceeded,
}: EmbeddedGeoPanelProps) {
  const [domainInput, setDomainInput] = useState(defaultDomain);
  const [queryInput, setQueryInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<GeoScanResult | null>(null);
  const [history, setHistory] = useState<GeoHistoryItem[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const loadHistory = async () => {
    try {
      const res = await fetch("/api/geo/scan", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        const rows = Array.isArray(data?.scans) ? data.scans : [];
        setHistory(rows);
        if (!result && rows[0]?.payload_json) {
          setResult(rows[0].payload_json);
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

  async function handleRunGeoScan(e?: React.FormEvent) {
    if (e) e.preventDefault();
    const clean = domainInput.trim();
    if (!clean) return;
    setLoading(true);
    setErrorMsg(null);

    try {
      const byok = getByokConfig();
      const res = await fetch("/api/geo/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          domain: clean,
          targetQuery: queryInput.trim() || undefined,
          customApiKey: byok.isActive && byok.apiKey ? byok.apiKey : undefined,
        }),
      });
      const data = await res.json();
      if (res.status === 403) {
        onQuotaExceeded("GEO AI Visibility Scans");
        return;
      }
      if (!res.ok) {
        setErrorMsg(data?.error || "Could not run GEO scan.");
        return;
      }
      setResult(data);
      void loadHistory();
    } catch {
      setErrorMsg("Network error running GEO visibility scan.");
    } finally {
      setLoading(false);
    }
  }

  function handleCopy(id: string, text: string) {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  }

  return (
    <div className="w-full px-5 sm:px-8 py-6 space-y-6 text-ink">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-accent">
            Generative Engine Optimization
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold text-ink font-display mt-0.5">
            AI Search &amp; LLM Visibility Tracker
          </h1>
          <p className="text-xs sm:text-sm text-mute mt-1">
            Inspect domain AI readiness (<code className="font-mono">/llms.txt</code>, <code className="font-mono">robots.txt</code>, JSON-LD) and simulate brand citations across ChatGPT, Perplexity, Gemini &amp; Claude.
          </p>
        </div>
      </div>

      {/* Input Form */}
      <form
        onSubmit={handleRunGeoScan}
        className="bg-card rounded-3xl border border-line p-5 sp-card-shadow grid grid-cols-1 md:grid-cols-12 gap-3"
      >
        <div className="md:col-span-4 relative">
          <Search className="w-4 h-4 text-mute absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            required
            value={domainInput}
            onChange={(e) => setDomainInput(e.target.value)}
            placeholder="yourdomain.com"
            className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-line bg-stage text-ink text-sm focus:outline-none focus:border-accent"
          />
        </div>
        <div className="md:col-span-5">
          <input
            type="text"
            value={queryInput}
            onChange={(e) => setQueryInput(e.target.value)}
            placeholder="Target buyer prompt (optional, e.g. best B2B billing API)"
            className="w-full px-4 py-2.5 rounded-2xl border border-line bg-stage text-ink text-sm focus:outline-none focus:border-accent"
          />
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
                <span>Scanning...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>Run GEO Scan</span>
              </>
            )}
          </button>
        </div>
      </form>

      {history.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1 text-[11px] font-mono uppercase text-mute mr-1">
            <History className="w-3.5 h-3.5 text-accent" />
            Recent GEO Scans:
          </span>
          {history.slice(0, 6).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setResult(item.payload_json);
                setDomainInput(item.domain);
              }}
              className={`px-3 py-1 rounded-full border text-xs font-mono transition cursor-pointer ${
                result?.domain === item.domain &&
                result?.timestamp === item.payload_json?.timestamp
                  ? "bg-ink text-paper border-ink"
                  : "bg-card border-line text-ink hover:bg-stage"
              }`}
            >
              {item.domain} ({item.visibility_score}/100)
            </button>
          ))}
        </div>
      )}

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-xs font-semibold text-rose-600 dark:text-rose-400">
          {errorMsg}
        </div>
      )}

      {!result ? (
        <div className="bg-card rounded-3xl border border-line p-8 text-center space-y-3">
          <Bot className="w-8 h-8 text-accent mx-auto" />
          <div className="text-base font-bold font-display text-ink">
            Ready to inspect AI search visibility for {domainInput || "your domain"}
          </div>
          <p className="text-xs text-mute max-w-md mx-auto">
            Click <strong>Run GEO Scan</strong> above to check live machine-readable signals and generate AI citation benchmarks.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Score Overview */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-card rounded-2xl border border-line p-5 sp-card-shadow">
              <div className="text-[11px] font-mono uppercase text-mute">GEO Visibility</div>
              <div className="text-3xl font-extrabold font-mono text-ink mt-1">
                {result.overallVisibilityScore}/100
              </div>
              <div className="text-[11px] text-emerald-600 mt-1 font-medium">
                {result.brandMentioned ? "Brand Recommended" : "Low Entity Recall"}
              </div>
            </div>
            <div className="bg-card rounded-2xl border border-line p-5 sp-card-shadow">
              <div className="text-[11px] font-mono uppercase text-mute">Recommendation Rank</div>
              <div className="text-3xl font-extrabold font-mono text-accent mt-1">
                {result.recommendationRank ? `#${result.recommendationRank}` : "Unranked"}
              </div>
              <div className="text-[11px] text-mute mt-1 truncate">
                Prompt: {result.targetQuery}
              </div>
            </div>
            <div className="bg-card rounded-2xl border border-line p-5 sp-card-shadow">
              <div className="text-[11px] font-mono uppercase text-mute">Sentiment</div>
              <div className="text-2xl font-extrabold font-display capitalize text-ink mt-1">
                {result.sentiment}
              </div>
              <div className="text-[11px] text-mute mt-1">Across 4 answer engines</div>
            </div>
            <div className="bg-card rounded-2xl border border-line p-5 sp-card-shadow">
              <div className="text-[11px] font-mono uppercase text-mute">Telemetry Mode</div>
              <div className="text-xs font-bold font-mono text-ink mt-2 leading-snug">
                {result.modelUsed}
              </div>
              <div className="text-[11px] text-mute mt-1">{result.latencyMs}ms</div>
            </div>
          </div>

          {/* 4 AI Engines */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(["chatgpt", "perplexity", "gemini", "claude"] as const).map((eng) => {
              const b = result.engines[eng];
              return (
                <div key={eng} className="bg-card rounded-2xl border border-line p-5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold font-display uppercase text-ink">
                      {eng === "chatgpt"
                        ? "ChatGPT Search"
                        : eng === "perplexity"
                        ? "Perplexity AI"
                        : eng === "gemini"
                        ? "Google Gemini"
                        : "Anthropic Claude"}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-stage border border-line text-ink">
                      {b.score}/100 {b.rank ? `• #${b.rank}` : ""}
                    </span>
                  </div>
                  <p className="text-xs text-mute leading-relaxed">{b.summary}</p>
                  {b.citedUrls?.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {b.citedUrls.slice(0, 2).map((u) => (
                        <span
                          key={u}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-stage border border-line text-[10px] font-mono text-mute"
                        >
                          <ExternalLink className="w-2.5 h-2.5" />
                          {u}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Share of Voice & Actionable Patches */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-card rounded-3xl border border-line p-6 space-y-4">
              <div className="flex items-center gap-2 font-bold text-sm font-display text-ink">
                <TrendingUp className="w-4 h-4 text-accent" />
                <span>Competitor Share-of-Voice</span>
              </div>
              <div className="space-y-3">
                {result.competitorShareOfVoice.map((c) => (
                  <div key={c.domain} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold text-ink">
                        {c.brand} <span className="text-mute font-mono">({c.domain})</span>
                      </span>
                      <span className="font-mono font-bold text-ink">{c.sharePct}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-stage overflow-hidden border border-line">
                      <div
                        className="h-full bg-accent"
                        style={{ width: `${Math.min(100, c.sharePct)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-card rounded-3xl border border-line p-6 space-y-4">
              <div className="font-bold text-sm font-display text-ink">
                Actionable AI Optimization Patches
              </div>
              <div className="space-y-3">
                {result.actionableRecommendations.map((rec, idx) => (
                  <div key={idx} className="p-3.5 rounded-2xl bg-stage border border-line space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-ink">{rec.title}</span>
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono uppercase bg-card border border-line text-accent font-bold">
                        {rec.priority}
                      </span>
                    </div>
                    <p className="text-[11px] text-mute leading-relaxed">{rec.explanation}</p>
                    {rec.codeSnippet && (
                      <button
                        type="button"
                        onClick={() => handleCopy(`rec-${idx}`, rec.codeSnippet!)}
                        className="text-[11px] font-mono font-semibold text-accent hover:underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        {copiedId === `rec-${idx}` ? (
                          <>
                            <Check className="w-3 h-3" /> Copied Code Snippet
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" /> Copy Ready-to-Deploy Code
                          </>
                        )}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
