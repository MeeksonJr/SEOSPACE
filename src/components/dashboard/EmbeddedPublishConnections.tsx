"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  GitBranch,
  Globe,
  Loader2,
  Plus,
  Trash2,
} from "lucide-react";

interface PublishConnectionRow {
  id: string;
  provider: "github" | "wordpress";
  label: string;
  repo_full_name?: string | null;
  branch?: string | null;
  wp_site_url?: string | null;
  wp_username?: string | null;
  created_at: string;
}

export function EmbeddedPublishConnections() {
  const [connections, setConnections] = useState<PublishConnectionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [provider, setProvider] = useState<"github" | "wordpress">("github");
  const [repoFullName, setRepoFullName] = useState("");
  const [branch, setBranch] = useState("main");
  const [wpSiteUrl, setWpSiteUrl] = useState("");
  const [wpUsername, setWpUsername] = useState("");
  const [accessToken, setAccessToken] = useState("");
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(
    null
  );

  const loadConnections = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/publish/connections", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setConnections(Array.isArray(data?.connections) ? data.connections : []);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadConnections();
  }, [loadConnections]);

  async function handleAddConnection(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    setSaving(true);
    try {
      const res = await fetch("/api/publish/connections", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          provider === "github"
            ? { provider: "github", repoFullName, branch, accessToken }
            : { provider: "wordpress", wpSiteUrl, wpUsername, accessToken }
        ),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ ok: false, text: data?.error || "Verification failed." });
      } else {
        setRepoFullName("");
        setWpSiteUrl("");
        setWpUsername("");
        setAccessToken("");
        setFeedback({
          ok: true,
          text: `${provider === "github" ? "GitHub repository" : "WordPress site"} verified and connected!`,
        });
        void loadConnections();
      }
    } catch {
      setFeedback({ ok: false, text: "Network error verifying connection." });
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    setConnections((prev) => prev.filter((c) => c.id !== id));
    await fetch(`/api/publish/connections?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    }).catch(() => {});
  }

  return (
    <div className="bg-card rounded-3xl border border-line p-6 sm:p-8 sp-card-shadow space-y-5 text-ink">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-accent">
            1-Click Fix Publisher
          </span>
          <h3 className="text-lg font-bold font-display text-ink">
            GitHub PR &amp; WordPress Publishers
          </h3>
          <p className="text-xs text-mute mt-0.5">
            Connect a client GitHub repository or WordPress site to push <code className="font-mono">/llms.txt</code>, <code className="font-mono">robots.txt</code>, JSON-LD schema, or drafts directly from any Report page.
          </p>
        </div>
        <div className="flex items-center gap-1 p-1 rounded-xl bg-stage border border-line text-xs font-bold">
          <button
            type="button"
            onClick={() => setProvider("github")}
            className={`px-3 py-1.5 rounded-lg cursor-pointer ${
              provider === "github" ? "bg-night text-white" : "text-mute"
            }`}
          >
            GitHub PR
          </button>
          <button
            type="button"
            onClick={() => setProvider("wordpress")}
            className={`px-3 py-1.5 rounded-lg cursor-pointer ${
              provider === "wordpress" ? "bg-night text-white" : "text-mute"
            }`}
          >
            WordPress
          </button>
        </div>
      </div>

      <form onSubmit={handleAddConnection} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
        {provider === "github" ? (
          <>
            <input
              type="text"
              required
              value={repoFullName}
              onChange={(e) => setRepoFullName(e.target.value)}
              placeholder="owner/repo (e.g. acme/web)"
              className="sm:col-span-4 px-3.5 py-2.5 rounded-xl border border-line bg-stage text-ink text-xs font-mono"
            />
            <input
              type="text"
              value={branch}
              onChange={(e) => setBranch(e.target.value)}
              placeholder="main"
              className="sm:col-span-2 px-3.5 py-2.5 rounded-xl border border-line bg-stage text-ink text-xs font-mono"
            />
            <input
              type="password"
              required
              value={accessToken}
              onChange={(e) => setAccessToken(e.target.value)}
              placeholder="GitHub PAT (Contents + PRs)"
              className="sm:col-span-4 px-3.5 py-2.5 rounded-xl border border-line bg-stage text-ink text-xs font-mono"
            />
          </>
        ) : (
          <>
            <input
              type="url"
              required
              value={wpSiteUrl}
              onChange={(e) => setWpSiteUrl(e.target.value)}
              placeholder="https://clientsite.com"
              className="sm:col-span-4 px-3.5 py-2.5 rounded-xl border border-line bg-stage text-ink text-xs font-mono"
            />
            <input
              type="text"
              required
              value={wpUsername}
              onChange={(e) => setWpUsername(e.target.value)}
              placeholder="WP Username"
              className="sm:col-span-3 px-3.5 py-2.5 rounded-xl border border-line bg-stage text-ink text-xs"
            />
            <input
              type="password"
              required
              value={accessToken}
              onChange={(e) => setAccessToken(e.target.value)}
              placeholder="WP Application Password"
              className="sm:col-span-3 px-3.5 py-2.5 rounded-xl border border-line bg-stage text-ink text-xs font-mono"
            />
          </>
        )}
        <button
          type="submit"
          disabled={saving}
          className="sm:col-span-2 sp-btn sp-btn-primary text-xs py-2.5 px-3 inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
        >
          {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
          <span>{saving ? "Verifying..." : "Connect"}</span>
        </button>
      </form>

      {feedback && (
        <div
          className={`px-3.5 py-2 rounded-xl text-xs font-semibold ${
            feedback.ok
              ? "bg-emerald-500/10 text-emerald-700 border border-emerald-500/30"
              : "bg-rose-500/10 text-rose-700 border border-rose-500/30"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {!loading && connections.length > 0 && (
        <div className="divide-y divide-line border-t border-line pt-2">
          {connections.map((c) => (
            <div key={c.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2.5 min-w-0">
                {c.provider === "github" ? (
                  <GitBranch className="w-4 h-4 text-accent shrink-0" />
                ) : (
                  <Globe className="w-4 h-4 text-accent shrink-0" />
                )}
                <div className="min-w-0">
                  <div className="font-bold text-ink truncate">{c.label}</div>
                  <div className="text-[11px] font-mono text-mute truncate">
                    {c.provider === "github"
                      ? `GitHub PR → ${c.repo_full_name} (${c.branch || "main"})`
                      : `WordPress → ${c.wp_site_url} (${c.wp_username})`}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 font-mono text-[10px] font-bold">
                  <CheckCircle2 className="w-3 h-3" />
                  Connected
                </span>
                <button
                  type="button"
                  onClick={() => handleDelete(c.id)}
                  className="p-1.5 rounded-lg border border-line text-mute hover:text-rose-600 cursor-pointer"
                  title="Remove connection"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
