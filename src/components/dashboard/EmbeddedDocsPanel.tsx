"use client";

import React, { useState } from "react";
import { Check, Copy, Loader2, Play, Terminal } from "lucide-react";

interface EmbeddedDocsPanelProps {
  defaultDomain?: string;
}

export function EmbeddedDocsPanel({ defaultDomain }: EmbeddedDocsPanelProps) {
  const cleanDomain =
    defaultDomain && defaultDomain !== "*"
      ? defaultDomain.replace(/^https?:\/\//i, "").replace(/\/.*$/, "")
      : "stripe.com";

  const endpoints = [
    {
      id: "audit",
      method: "POST",
      path: "/api/audit",
      title: "Live Website Audit & DNS Extraction",
      description:
        "Runs or retrieves a 5-pillar Technical SEO, CRO, GEO, Accessibility, and Cloudflare DNS audit.",
      body: JSON.stringify(
        { url: `https://${cleanDomain}`, forceRefresh: false },
        null,
        2
      ),
    },
    {
      id: "dns",
      method: "POST",
      path: "/api/dns-check",
      title: "Cloudflare 1.1.1.1 DNS, SPF & DMARC Inspector",
      description:
        "Queries live A, AAAA, MX, SPF TXT, _dmarc TXT, and NS records via Cloudflare DoH.",
      body: JSON.stringify({ domain: cleanDomain }, null, 2),
    },
    {
      id: "crawler",
      method: "POST",
      path: "/api/crawler/sitemap",
      title: "Multi-Page XML Sitemap Crawler",
      description:
        "Crawls sitemap.xml, robots.txt, and homepage links for HTTP status, word counts, and TTFB.",
      body: JSON.stringify({ domain: cleanDomain, maxPages: 10 }, null, 2),
    },
    {
      id: "keywords",
      method: "POST",
      path: "/api/keywords",
      title: "Keyword Volume & Topic Discovery",
      description:
        "Discovers commercial and informational keyword opportunities for a target topic.",
      body: JSON.stringify({ query: "technical seo audit tool" }, null, 2),
    },
  ];

  const [selectedId, setSelectedId] = useState(endpoints[0].id);
  const selected = endpoints.find((e) => e.id === selectedId) || endpoints[0];
  const [payloadText, setPayloadText] = useState(selected.body);
  const [responseText, setResponseText] = useState("");
  const [running, setRunning] = useState(false);
  const [copiedCurl, setCopiedCurl] = useState(false);

  const handleSelectEndpoint = (id: string) => {
    const next = endpoints.find((e) => e.id === id);
    if (!next) return;
    setSelectedId(id);
    setPayloadText(next.body);
    setResponseText("");
  };

  const handleRunTest = async () => {
    setRunning(true);
    setResponseText("");
    try {
      const res = await fetch(selected.path, {
        method: selected.method,
        headers: { "Content-Type": "application/json" },
        body: payloadText,
      });
      const text = await res.text();
      try {
        const parsed = JSON.parse(text);
        setResponseText(
          `// HTTP ${res.status}\n` + JSON.stringify(parsed, null, 2)
        );
      } catch {
        setResponseText(`// HTTP ${res.status}\n` + text);
      }
    } catch (err: unknown) {
      setResponseText(
        `// Request error: ${err instanceof Error ? err.message : "Failed"}`
      );
    } finally {
      setRunning(false);
    }
  };

  const curlSnippet = `curl -X ${selected.method} "https://seospace.pro${selected.path}" \\\n  -H "Content-Type: application/json" \\\n  -d '${payloadText.replace(/\n/g, " ")}'`;

  return (
    <div className="w-full px-5 sm:px-8 py-6 space-y-6 text-ink">
      <div>
        <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-accent">
          Workspace API Playground
        </span>
        <h1 className="text-2xl sm:text-3xl font-bold text-ink font-display mt-0.5">
          REST API &amp; Webhook Docs
        </h1>
        <p className="text-xs sm:text-sm text-mute mt-1">
          Test live authenticated API endpoints directly from your workspace session.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Endpoint List */}
        <div className="lg:col-span-4 space-y-2">
          {endpoints.map((ep) => {
            const active = ep.id === selected.id;
            return (
              <button
                key={ep.id}
                type="button"
                onClick={() => handleSelectEndpoint(ep.id)}
                className={`w-full text-left p-4 rounded-2xl border transition cursor-pointer ${
                  active
                    ? "bg-ink text-paper border-ink shadow-sm"
                    : "bg-card border-line text-ink hover:bg-stage"
                }`}
              >
                <div className="flex items-center gap-2 text-[11px] font-mono font-bold">
                  <span className="px-2 py-0.5 rounded bg-accent text-[#141413]">
                    {ep.method}
                  </span>
                  <span className="truncate">{ep.path}</span>
                </div>
                <div className="text-xs font-bold mt-2">{ep.title}</div>
                <div
                  className={`text-[11px] mt-1 leading-relaxed ${
                    active ? "text-paper/75" : "text-mute"
                  }`}
                >
                  {ep.description}
                </div>
              </button>
            );
          })}
        </div>

        {/* Right Interactive Tester */}
        <div className="lg:col-span-8 rounded-3xl border border-line bg-card p-6 space-y-4 sp-card-shadow">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-mono font-bold">
              <Terminal className="w-4 h-4 text-accent" />
              <span>
                {selected.method} {selected.path}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(curlSnippet);
                  setCopiedCurl(true);
                  setTimeout(() => setCopiedCurl(false), 2000);
                }}
                className="px-3 py-1.5 rounded-xl bg-stage border border-line text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copiedCurl ? (
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copiedCurl ? "Copied cURL" : "Copy cURL"}</span>
              </button>
              <button
                type="button"
                disabled={running}
                onClick={handleRunTest}
                className="px-4 py-1.5 rounded-xl bg-accent text-[#141413] text-xs font-bold inline-flex items-center gap-1.5 hover:opacity-90 disabled:opacity-60 cursor-pointer"
              >
                {running ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Play className="w-3.5 h-3.5" />
                )}
                <span>{running ? "Running..." : "Send Test Request"}</span>
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="docs-request-body"
              className="block text-[11px] font-mono uppercase text-mute mb-1.5"
            >
              JSON Request Body
            </label>
            <textarea
              id="docs-request-body"
              rows={5}
              value={payloadText}
              onChange={(e) => setPayloadText(e.target.value)}
              className="w-full p-3.5 rounded-2xl bg-night text-[#f3f0e8] border border-[#2a2a2c] text-xs font-mono focus:outline-none focus:border-accent"
            />
          </div>

          <div>
            <div className="text-[11px] font-mono uppercase text-mute mb-1.5">
              Live Response
            </div>
            <pre className="p-4 rounded-2xl bg-night text-[#e5e2d9] border border-[#2a2a2c] text-xs font-mono overflow-x-auto max-h-[340px] leading-relaxed">
              {responseText ||
                "// Click 'Send Test Request' above to test this endpoint with your active session."}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
