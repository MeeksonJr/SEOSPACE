"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  BarChart3,
  CheckCircle2,
  ExternalLink,
  Loader2,
  RefreshCw,
  Sparkles,
  Unlink,
} from "lucide-react";

interface GscQueryRow {
  query: string;
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
}

interface EmbeddedAnalyticsPanelProps {
  onDraftArticle?: (keyword: string) => void;
}

export function EmbeddedAnalyticsPanel({
  onDraftArticle,
}: EmbeddedAnalyticsPanelProps) {
  const [loading, setLoading] = useState(true);
  const [oauthConfigured, setOauthConfigured] = useState(true);
  const [connected, setConnected] = useState(false);
  const [connectedEmail, setConnectedEmail] = useState<string | null>(null);
  const [sites, setSites] = useState<string[]>([]);
  const [selectedSite, setSelectedSite] = useState("");
  const [ga4PropertyId, setGa4PropertyId] = useState("");
  const [queries, setQueries] = useState<GscQueryRow[]>([]);
  const [summary, setSummary] = useState({
    totalClicks: 0,
    totalImpressions: 0,
    avgCtr: 0,
    avgPosition: 0,
  });
  const [ga4, setGa4] = useState<{
    sessions: number;
    activeUsers: number;
    screenPageViews: number;
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const loadStatusAndMetrics = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const statusRes = await fetch("/api/integrations/google", {
        cache: "no-store",
      });
      if (!statusRes.ok) {
        setLoading(false);
        return;
      }
      const status = await statusRes.json();
      setOauthConfigured(Boolean(status.oauthConfigured));
      setConnected(Boolean(status.connected));
      setConnectedEmail(status.connectedEmail || null);
      setSelectedSite(status.gscSiteUrl || "");
      setGa4PropertyId(status.ga4PropertyId || "");

      if (status.connected) {
        const metricsRes = await fetch("/api/integrations/google/metrics", {
          cache: "no-store",
        });
        if (metricsRes.ok) {
          const m = await metricsRes.json();
          setSites(Array.isArray(m.sites) ? m.sites : []);
          if (m.selectedSite) setSelectedSite(m.selectedSite);
          setQueries(Array.isArray(m.queries) ? m.queries : []);
          if (m.summary) setSummary(m.summary);
          setGa4(m.ga4 || null);
        }
      }
    } catch {
      setErrorMsg("Unable to load Google integration status.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStatusAndMetrics();
  }, [loadStatusAndMetrics]);

  async function handleConnectGoogle() {
    setErrorMsg("");
    const res = await fetch("/api/integrations/google?action=auth_url");
    const data = await res.json();
    if (!res.ok || !data?.url) {
      setErrorMsg(
        data?.error ||
          "Google OAuth credentials are not configured yet in Vercel."
      );
      return;
    }
    window.location.href = data.url;
  }

  async function handleSavePreferences(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setErrorMsg("");
    try {
      await fetch("/api/integrations/google", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          gscSiteUrl: selectedSite,
          ga4PropertyId,
        }),
      });
      await loadStatusAndMetrics();
    } finally {
      setSaving(false);
    }
  }

  async function handleDisconnect() {
    await fetch("/api/integrations/google", { method: "DELETE" });
    setConnected(false);
    setQueries([]);
    setGa4(null);
  }

  return (
    <div className="w-full px-5 sm:px-8 py-6 space-y-6 text-ink">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-accent">
            Live Organic Performance • Read-Only OAuth
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold text-ink font-display mt-0.5">
            Search Console &amp; GA4
          </h1>
          <p className="text-xs sm:text-sm text-mute mt-1">
            Pull 28-day organic clicks, impressions, CTR, and GA4 traffic straight into your workspace to turn real ranking gaps into AI articles.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {connected && (
            <button
              type="button"
              onClick={handleDisconnect}
              className="sp-btn sp-btn-ghost text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer text-rose-600"
            >
              <Unlink className="w-3.5 h-3.5" />
              <span>Disconnect</span>
            </button>
          )}
          <button
            type="button"
            onClick={loadStatusAndMetrics}
            disabled={loading}
            className="sp-btn sp-btn-ghost text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            {loading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5" />
            )}
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-xs font-semibold text-rose-600">
          {errorMsg}
        </div>
      )}

      {loading ? (
        <div className="rounded-3xl border border-line bg-card p-10 text-center text-xs text-mute">
          Checking Google Search Console &amp; GA4 connection...
        </div>
      ) : !connected ? (
        <section className="rounded-3xl border border-line bg-card p-8 sp-card-shadow text-center space-y-4">
          <BarChart3 className="w-9 h-9 text-accent mx-auto" />
          <h2 className="text-xl font-bold font-display text-ink">
            Connect Google Search Console &amp; Analytics
          </h2>
          <p className="text-xs text-mute max-w-lg mx-auto leading-relaxed">
            Authorize read-only access (<code className="font-mono">webmasters.readonly</code> &amp; <code className="font-mono">analytics.readonly</code>) to inspect top queries, CTR opportunities, and 28-day GA4 sessions.
          </p>
          <button
            type="button"
            onClick={handleConnectGoogle}
            className="sp-btn sp-btn-primary text-xs px-5 py-2.5 inline-flex items-center gap-2 cursor-pointer"
          >
            <span>Connect Google Account</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </button>

          {!oauthConfigured && (
            <div className="mt-4 p-4 rounded-2xl bg-stage border border-line text-left max-w-xl mx-auto text-[11px] text-mute space-y-1">
              <div className="font-bold text-ink">
                Setup Note for Workspace Owner:
              </div>
              <p>
                Add <code className="font-mono text-ink">GOOGLE_CLIENT_ID</code> and <code className="font-mono text-ink">GOOGLE_CLIENT_SECRET</code> to Vercel Environment Variables and authorize redirect URI:{" "}
                <code className="font-mono text-accent">
                  https://www.seospace.pro/api/integrations/google/callback
                </code>
              </p>
            </div>
          )}
        </section>
      ) : (
        <div className="space-y-6">
          {/* Property Selector Bar */}
          <form
            onSubmit={handleSavePreferences}
            className="rounded-3xl border border-line bg-card p-5 sp-card-shadow grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
          >
            <div className="sm:col-span-5">
              <label className="block text-[11px] font-mono uppercase text-mute mb-1">
                Search Console Property ({connectedEmail})
              </label>
              <select
                value={selectedSite}
                onChange={(e) => setSelectedSite(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-line bg-stage text-ink text-xs font-mono"
              >
                {sites.length === 0 ? (
                  <option value="">No verified GSC properties found</option>
                ) : (
                  sites.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))
                )}
              </select>
            </div>
            <div className="sm:col-span-5">
              <label className="block text-[11px] font-mono uppercase text-mute mb-1">
                GA4 Property ID (Optional, numeric)
              </label>
              <input
                type="text"
                value={ga4PropertyId}
                onChange={(e) => setGa4PropertyId(e.target.value)}
                placeholder="e.g. 412345678"
                className="w-full px-3.5 py-2 rounded-xl border border-line bg-stage text-ink text-xs font-mono"
              />
            </div>
            <div className="sm:col-span-2">
              <button
                type="submit"
                disabled={saving}
                className="w-full sp-btn sp-btn-primary text-xs py-2 cursor-pointer disabled:opacity-60"
              >
                {saving ? "Syncing..." : "Save & Sync"}
              </button>
            </div>
          </form>

          {/* Summary KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl border border-line bg-card p-4">
              <div className="text-[10px] font-mono uppercase text-mute">
                28d Organic Clicks
              </div>
              <div className="text-2xl font-extrabold mt-1">
                {summary.totalClicks.toLocaleString()}
              </div>
            </div>
            <div className="rounded-2xl border border-line bg-card p-4">
              <div className="text-[10px] font-mono uppercase text-mute">
                28d Impressions
              </div>
              <div className="text-2xl font-extrabold mt-1">
                {summary.totalImpressions.toLocaleString()}
              </div>
            </div>
            <div className="rounded-2xl border border-line bg-card p-4">
              <div className="text-[10px] font-mono uppercase text-mute">
                Average CTR
              </div>
              <div className="text-2xl font-extrabold mt-1">
                {summary.avgCtr}%
              </div>
            </div>
            <div className="rounded-2xl border border-line bg-card p-4">
              <div className="text-[10px] font-mono uppercase text-mute">
                Average Position
              </div>
              <div className="text-2xl font-extrabold mt-1">
                #{summary.avgPosition}
              </div>
            </div>
          </div>

          {ga4 && (
            <div className="rounded-2xl border border-line bg-card p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
              <div className="flex items-center gap-2 font-bold">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>GA4 28-Day Traffic Snapshot</span>
              </div>
              <div className="flex items-center gap-6 font-mono">
                <span>
                  Sessions: <strong>{ga4.sessions.toLocaleString()}</strong>
                </span>
                <span>
                  Active Users: <strong>{ga4.activeUsers.toLocaleString()}</strong>
                </span>
                <span>
                  Page Views: <strong>{ga4.screenPageViews.toLocaleString()}</strong>
                </span>
              </div>
            </div>
          )}

          {/* Top Queries Table */}
          <div className="bg-card rounded-3xl border border-line overflow-x-auto sp-card-shadow">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-stage border-b border-line text-[11px] font-mono uppercase text-mute">
                  <th className="py-3 px-4">Top Search Query</th>
                  <th className="py-3 px-4">Clicks</th>
                  <th className="py-3 px-4">Impressions</th>
                  <th className="py-3 px-4">CTR</th>
                  <th className="py-3 px-4">Position</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {queries.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 px-4 text-center text-mute">
                      No search query rows returned for this property in the last 28 days.
                    </td>
                  </tr>
                ) : (
                  queries.map((q) => (
                    <tr key={q.query} className="hover:bg-stage/50">
                      <td className="py-3 px-4 font-semibold text-ink">
                        {q.query}
                      </td>
                      <td className="py-3 px-4 font-mono">{q.clicks}</td>
                      <td className="py-3 px-4 font-mono text-mute">
                        {q.impressions}
                      </td>
                      <td className="py-3 px-4 font-mono">{q.ctr}%</td>
                      <td className="py-3 px-4 font-mono">#{q.position}</td>
                      <td className="py-3 px-4 text-right">
                        {onDraftArticle && (
                          <button
                            type="button"
                            onClick={() => onDraftArticle(q.query)}
                            className="px-2.5 py-1 rounded-lg bg-accent/15 text-accent font-bold text-[11px] inline-flex items-center gap-1 hover:bg-accent hover:text-white transition cursor-pointer"
                          >
                            <Sparkles className="w-3 h-3" />
                            <span>Draft AI Article</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
