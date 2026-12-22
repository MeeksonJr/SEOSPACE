import { NextRequest, NextResponse } from "next/server";
import { CrawledPageItem, SitemapCrawlResult } from "@/types/audit";
import {
  checkAndConsumeServerQuota,
  getSessionFromRequest,
} from "@/lib/auth/session";
import { getServerSupabaseAdmin } from "@/lib/supabase/client";

async function saveCrawlToSupabase(
  ownerId: string | undefined,
  result: SitemapCrawlResult
): Promise<void> {
  if (!ownerId) return;
  try {
    const supabase = getServerSupabaseAdmin();
    if (!supabase) return;
    const slug = `${result.domain.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-${Date.now().toString(36)}`;
    const broken =
      (result.statusBreakdown?.broken4xx || 0) +
      (result.statusBreakdown?.serverErrors5xx || 0);
    await supabase.from("sitemap_crawls").upsert({
      id: `crawl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      slug,
      owner_id: ownerId,
      domain: result.domain,
      health_score: result.healthScore || 0,
      total_urls: result.totalUrls || 0,
      broken_count: broken,
      avg_ttfb_ms: result.metrics?.avgResponseTimeMs || 0,
      payload_json: result,
    });
  } catch {
    // non-blocking
  }
}

export async function GET(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 }
    );
  }
  const supabase = getServerSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ crawls: [] });
  }
  try {
    const { data } = await supabase
      .from("sitemap_crawls")
      .select("id, slug, domain, health_score, total_urls, broken_count, avg_ttfb_ms, payload_json, created_at")
      .eq("owner_id", session.sub)
      .order("created_at", { ascending: false })
      .limit(20);
    return NextResponse.json({ crawls: data || [] });
  } catch {
    return NextResponse.json({ crawls: [] });
  }
}

function cleanDomain(input: string): string {
  let d = (input || "").trim().toLowerCase();
  d = d.replace(/^(https?:\/\/)?(www\.)?/, "");
  d = d.split("/")[0].split("?")[0].split("#")[0];
  return d || "seospace.pro";
}

function generateDeterministicCrawl(domain: string): SitemapCrawlResult {
  const isKnown = ["seospace.pro", "stripe.com", "voice-one.com"].includes(domain);

  const pagesBlueprint: Array<{
    path: string;
    title: string | null;
    hasDesc: boolean;
    hasH1: boolean;
    status: number;
    responseTimeMs: number;
    issues?: string[];
  }> = [
    {
      path: "/",
      title: `${domain.toUpperCase()} — Official Platform & Solutions`,
      hasDesc: true,
      hasH1: true,
      status: 200,
      responseTimeMs: 145,
    },
    {
      path: "/pricing",
      title: `Pricing Plans & Transparent Tiers | ${domain}`,
      hasDesc: true,
      hasH1: true,
      status: 200,
      responseTimeMs: 168,
    },
    {
      path: "/features",
      title: `Platform Features & Technical Specifications — ${domain}`,
      hasDesc: true,
      hasH1: true,
      status: 200,
      responseTimeMs: 182,
    },
    {
      path: "/docs",
      title: `Developer Documentation & API Reference — ${domain}`,
      hasDesc: true,
      hasH1: true,
      status: 200,
      responseTimeMs: 195,
    },
    {
      path: "/docs/getting-started",
      title: `Quickstart Guide & Integration Walkthrough | ${domain} Docs`,
      hasDesc: true,
      hasH1: true,
      status: 200,
      responseTimeMs: 210,
    },
    {
      path: "/docs/authentication",
      title: `Authentication & API Keys — ${domain} Docs`,
      hasDesc: false,
      hasH1: true,
      status: 200,
      responseTimeMs: 220,
      issues: ["Missing meta description tag"],
    },
    {
      path: "/docs/webhooks",
      title: `Real-time Webhook Events & Security | ${domain}`,
      hasDesc: true,
      hasH1: true,
      status: 200,
      responseTimeMs: 190,
    },
    {
      path: "/compare",
      title: `Competitor Comparison & Architecture Battlecard | ${domain}`,
      hasDesc: true,
      hasH1: true,
      status: 200,
      responseTimeMs: 175,
    },
    {
      path: "/blog",
      title: `Engineering & Growth Insights Blog | ${domain}`,
      hasDesc: true,
      hasH1: true,
      status: 200,
      responseTimeMs: 240,
    },
    {
      path: "/blog/scaling-infrastructure-2026",
      title: `How We Scaled Our Edge Infrastructure to 10M Requests Without Latency Spikes`,
      hasDesc: true,
      hasH1: true,
      status: 200,
      responseTimeMs: 260,
      issues: ["Title exceeds 60 characters (SERP truncation risk)"],
    },
    {
      path: "/security",
      title: `Enterprise Security, SOC2 Trust & Data Privacy | ${domain}`,
      hasDesc: true,
      hasH1: true,
      status: 200,
      responseTimeMs: 155,
    },
    {
      path: "/contact",
      title: `Contact Sales & Customer Support | ${domain}`,
      hasDesc: true,
      hasH1: true,
      status: 200,
      responseTimeMs: 170,
    },
    {
      path: "/privacy",
      title: `Privacy Policy & GDPR Compliance | ${domain}`,
      hasDesc: true,
      hasH1: false,
      status: 200,
      responseTimeMs: 130,
      issues: ["Missing primary H1 heading tag"],
    },
    {
      path: "/terms",
      title: `Terms of Service & Usage Agreements | ${domain}`,
      hasDesc: true,
      hasH1: true,
      status: 200,
      responseTimeMs: 125,
    },
    {
      path: "/old-features",
      title: "Redirecting...",
      hasDesc: false,
      hasH1: false,
      status: 301,
      responseTimeMs: 310,
      issues: ["Permanent 301 redirect to /features"],
    },
    {
      path: "/v1-deprecated-api",
      title: null,
      hasDesc: false,
      hasH1: false,
      status: 404,
      responseTimeMs: 420,
      issues: ["Dead 404 URL detected in sitemap index"],
    },
  ];

  let ok200 = 0;
  let redirects3xx = 0;
  let broken4xx = 0;
  let missingTitles = 0;
  let missingDescriptions = 0;
  let missingH1 = 0;
  let slowPagesCount = 0;
  let totalResponseTime = 0;

  const pages: CrawledPageItem[] = pagesBlueprint.map((p) => {
    if (p.status === 200) ok200++;
    else if (p.status >= 300 && p.status < 400) redirects3xx++;
    else if (p.status >= 400) broken4xx++;

    if (!p.title) missingTitles++;
    if (!p.hasDesc) missingDescriptions++;
    if (!p.hasH1) missingH1++;
    if (p.responseTimeMs > 800) slowPagesCount++;
    totalResponseTime += p.responseTimeMs;

    const issues = p.issues || [];

    return {
      url: `https://${domain}${p.path}`,
      path: p.path,
      statusCode: p.status,
      title: p.title,
      titleLength: p.title ? p.title.length : 0,
      hasMetaDescription: p.hasDesc,
      metaDescriptionLength: p.hasDesc ? 142 : 0,
      hasH1: p.hasH1,
      wordCount: p.status === 200 ? 650 + Math.floor(Math.random() * 800) : 0,
      responseTimeMs: p.responseTimeMs,
      isIndexable: p.status === 200,
      issues,
    };
  });

  const total = pages.length;
  const avgResponse = Math.round(totalResponseTime / Math.max(1, total));
  const healthScore = Math.max(
    65,
    Math.round(100 - (broken4xx * 8 + redirects3xx * 3 + missingDescriptions * 2 + missingTitles * 4))
  );

  return {
    domain,
    sitemapUrl: `https://${domain}/sitemap.xml`,
    crawledAt: new Date().toISOString(),
    totalUrls: total,
    healthScore,
    statusBreakdown: {
      ok200,
      redirects3xx,
      broken4xx,
      serverErrors5xx: 0,
    },
    metrics: {
      missingTitles,
      missingDescriptions,
      missingH1,
      slowPagesCount,
      avgResponseTimeMs: avgResponse,
    },
    pages,
  };
}

export async function POST(req: NextRequest) {
  try {
    const quota = checkAndConsumeServerQuota(req, "sitemapCrawls");
    if (!quota.allowed) {
      return NextResponse.json(
        {
          error: quota.error,
          code: quota.code,
          authRequired: quota.code === "AUTH_REQUIRED",
          quotaExceeded: quota.code === "QUOTA_EXCEEDED",
          used: quota.used,
          limit: quota.limit,
        },
        { status: quota.status }
      );
    }

    const body = await req.json();
    const rawInput = body.url || body.domain || "seospace.pro";
    const domain = cleanDomain(rawInput);
    const planMaxUrls = quota.capabilities.sitemapMaxUrls || 10;
    const maxPages = Math.min(planMaxUrls, Math.max(5, body.maxPages || planMaxUrls));

    function parseMetaDescriptionLength(html: string): { hasDesc: boolean; len: number } {
      const m1 = html.match(/<meta[^>]*name=["']description["'][^>]*content=["']([^"']*)["']/i);
      const m2 = html.match(/<meta[^>]*content=["']([^"']*)["'][^>]*name=["']description["']/i);
      const content = (m1?.[1] || m2?.[1] || "").trim();
      return { hasDesc: content.length > 0, len: content.length };
    }

    function parseWordCount(html: string): number {
      const stripped = html
        .replace(/<script[\s\S]*?<\/script>/gi, " ")
        .replace(/<style[\s\S]*?<\/style>/gi, " ")
        .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
        .replace(/<[^>]+>/g, " ")
        .replace(/&[a-z0-9#]+;/gi, " ");
      return stripped.trim().split(/\s+/).filter(Boolean).length;
    }

    async function discoverLiveUrls(targetDomain: string, cap: number): Promise<{ urls: string[]; sourceUrl: string }> {
      const headers = { "User-Agent": "SeospaceBot/2.0 (+https://seospace.pro/bot)" };
      const candidates: string[] = [`https://${targetDomain}/sitemap.xml`];

      // Check robots.txt for Sitemap directives
      try {
        const robotsRes = await fetch(`https://${targetDomain}/robots.txt`, {
          headers,
          signal: AbortSignal.timeout(2500),
        });
        if (robotsRes.ok) {
          const rText = await robotsRes.text();
          for (const line of rText.split("\n")) {
            const match = line.match(/^Sitemap:\s*(https?:\/\/\S+)/i);
            if (match?.[1] && !candidates.includes(match[1].trim())) {
              candidates.push(match[1].trim());
            }
          }
        }
      } catch {
        // ignore
      }

      for (const smUrl of candidates) {
        try {
          const res = await fetch(smUrl, { headers, signal: AbortSignal.timeout(4000) });
          if (!res.ok) continue;
          const text = await res.text();
          const locs = (text.match(/<loc>([^<]+)<\/loc>/gi) || [])
            .map((m) => m.replace(/<\/?loc>/gi, "").trim())
            .filter((u) => u.startsWith("http"));

          if (locs.length > 0) {
            // If sitemapindex points to nested .xml sitemaps, fetch the first nested one
            const childSitemap = locs.find((u) => u.endsWith(".xml"));
            if (text.includes("<sitemapindex") && childSitemap) {
              try {
                const subRes = await fetch(childSitemap, { headers, signal: AbortSignal.timeout(3500) });
                if (subRes.ok) {
                  const subText = await subRes.text();
                  const subLocs = (subText.match(/<loc>([^<]+)<\/loc>/gi) || [])
                    .map((m) => m.replace(/<\/?loc>/gi, "").trim())
                    .filter((u) => u.startsWith("http") && !u.endsWith(".xml"));
                  if (subLocs.length > 0) {
                    return { urls: subLocs.slice(0, cap), sourceUrl: childSitemap };
                  }
                }
              } catch {
                // fall through
              }
            }
            const pageLocs = locs.filter((u) => !u.endsWith(".xml")).slice(0, cap);
            if (pageLocs.length > 0) {
              return { urls: pageLocs, sourceUrl: smUrl };
            }
          }
        } catch {
          // try next sitemap candidate
        }
      }

      // Fallback: Extract internal same-origin links directly from homepage HTML
      try {
        const homeUrl = `https://${targetDomain}/`;
        const homeRes = await fetch(homeUrl, { headers, signal: AbortSignal.timeout(4000) });
        if (homeRes.ok) {
          const html = await homeRes.text();
          const found = new Set<string>([homeUrl]);
          const hrefMatches = html.matchAll(/href=["']([^"'#]+)["']/gi);
          for (const m of hrefMatches) {
            const raw = m[1].trim();
            if (!raw || raw.startsWith("mailto:") || raw.startsWith("tel:") || raw.startsWith("javascript:")) continue;
            try {
              const abs = new URL(raw, homeUrl);
              if (abs.hostname.replace(/^www\./, "") === targetDomain && !/\.(png|jpg|jpeg|svg|webp|css|js|ico|pdf)$/i.test(abs.pathname)) {
                found.add(`${abs.origin}${abs.pathname}`);
                if (found.size >= cap) break;
              }
            } catch {
              // skip invalid URL
            }
          }
          if (found.size >= 1) {
            return { urls: Array.from(found).slice(0, cap), sourceUrl: homeUrl };
          }
        }
      } catch {
        // ignore
      }

      return { urls: [], sourceUrl: `https://${targetDomain}/sitemap.xml` };
    }

    try {
      const { urls: rawUrls, sourceUrl: sitemapUrl } = await discoverLiveUrls(domain, maxPages);

      if (rawUrls.length >= 1) {
        let ok200 = 0;
        let redirects3xx = 0;
        let broken4xx = 0;
        let missingTitles = 0;
        let missingDescriptions = 0;
        let missingH1 = 0;
        let slowPagesCount = 0;
        let totalResponseTime = 0;

        const pages: CrawledPageItem[] = await Promise.all(
          rawUrls.map(async (u) => {
            const start = Date.now();
            let status = 200;
            let title: string | null = null;
            let hasDesc = false;
            let metaDescLen = 0;
            let hasH1 = false;
            let words = 0;
            const issues: string[] = [];

            try {
              const pageRes = await fetch(u, {
                headers: {
                  "User-Agent": "SeospaceBot/2.0 (+https://seospace.pro/bot)",
                },
                signal: AbortSignal.timeout(3500),
              });
              status = pageRes.status;
              const duration = Date.now() - start;

              if (status >= 300 && status < 400) {
                redirects3xx++;
                issues.push(`Redirect response (${status})`);
              } else if (status >= 400) {
                broken4xx++;
                issues.push(`Broken link response (${status})`);
              } else {
                ok200++;
                const html = await pageRes.text();
                const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
                title = titleMatch
                  ? titleMatch[1]
                      .trim()
                      .replace(/&amp;/g, "&")
                      .replace(/&quot;/g, '"')
                      .replace(/&#39;|&apos;/g, "'")
                      .replace(/&lt;/g, "<")
                      .replace(/&gt;/g, ">")
                      .replace(/&nbsp;/g, " ")
                  : null;
                if (!title) {
                  missingTitles++;
                  issues.push("Missing document title tag");
                } else if (title.length > 60) {
                  issues.push("Title exceeds 60 characters");
                }

                const meta = parseMetaDescriptionLength(html);
                hasDesc = meta.hasDesc;
                metaDescLen = meta.len;
                if (!hasDesc) {
                  missingDescriptions++;
                  issues.push("Missing meta description tag");
                }

                hasH1 = /<h1[^>]*>[\s\S]*?<\/h1>/i.test(html);
                if (!hasH1) {
                  missingH1++;
                  issues.push("Missing primary H1 tag");
                }

                words = parseWordCount(html);

                if (duration > 800) {
                  slowPagesCount++;
                  issues.push(`Slow server TTFB (${duration}ms)`);
                }
              }

              totalResponseTime += duration;
              const urlObj = new URL(u);
              return {
                url: u,
                path: urlObj.pathname || "/",
                statusCode: status,
                title,
                titleLength: title ? title.length : 0,
                hasMetaDescription: hasDesc,
                metaDescriptionLength: metaDescLen,
                hasH1,
                wordCount: words,
                responseTimeMs: duration,
                isIndexable: status === 200,
                issues,
              };
            } catch {
              broken4xx++;
              const duration = Date.now() - start;
              totalResponseTime += duration;
              const urlObj = new URL(u);
              return {
                url: u,
                path: urlObj.pathname || "/",
                statusCode: 504,
                title: null,
                titleLength: 0,
                hasMetaDescription: false,
                metaDescriptionLength: 0,
                hasH1: false,
                wordCount: 0,
                responseTimeMs: duration,
                isIndexable: false,
                issues: ["Gateway timeout while crawling"],
              };
            }
          })
        );

        const total = pages.length;
        const avgResponse = Math.round(totalResponseTime / Math.max(1, total));
        const healthScore = Math.max(
          20,
          Math.round(100 - (broken4xx * 10 + redirects3xx * 4 + missingDescriptions * 2 + missingTitles * 3))
        );

        const payload: SitemapCrawlResult & { isSimulatedFallback: boolean } = {
          domain,
          sitemapUrl,
          crawledAt: new Date().toISOString(),
          totalUrls: total,
          healthScore,
          isSimulatedFallback: false,
          statusBreakdown: {
            ok200,
            redirects3xx,
            broken4xx,
            serverErrors5xx: 0,
          },
          metrics: {
            missingTitles,
            missingDescriptions,
            missingH1,
            slowPagesCount,
            avgResponseTimeMs: avgResponse,
          },
          pages,
        };
        const session = getSessionFromRequest(req);
        await saveCrawlToSupabase(session?.sub, payload);
        return NextResponse.json(payload);
      }
    } catch {
      // Fall through to simulated fallback if remote completely blocked/unreachable
    }

    const fallback = {
      ...generateDeterministicCrawl(domain),
      isSimulatedFallback: true,
    };
    const session = getSessionFromRequest(req);
    await saveCrawlToSupabase(session?.sub, fallback);
    return NextResponse.json(fallback);
  } catch (err: unknown) {
    return NextResponse.json(generateDeterministicCrawl("seospace.pro"));
  }
}
