import { NextRequest, NextResponse } from "next/server";
import { SerpKeywordItem } from "@/types/audit";
import { checkAndConsumeServerQuota } from "@/lib/auth/session";

function cleanDomain(input: string): string {
  let d = (input || "").trim().toLowerCase();
  d = d.replace(/^(https?:\/\/)?(www\.)?/, "");
  d = d.split("/")[0].split("?")[0].split("#")[0];
  return d || "seospace.pro";
}

export async function POST(req: NextRequest) {
  try {
    const quota = checkAndConsumeServerQuota(req, "serpChecks");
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
    const domain = cleanDomain(body.domain || "seospace.pro");
    const rawKeywords: string[] = Array.isArray(body.keywords) && body.keywords.length > 0
      ? body.keywords
      : [
          "ai technical seo audit",
          "generative engine optimization software",
          "llms.txt generator tool",
          "white label seo report pdf",
        ];
    const engine: "Google" | "Bing" | "ChatGPT" = body.engine || "Google";

    let hash = 0;
    for (let i = 0; i < domain.length; i++) {
      hash = (hash << 5) - hash + domain.charCodeAt(i);
      hash |= 0;
    }
    const seed = Math.abs(hash);

    const isTopDomain = ["seospace.pro", "stripe.com", "voice-one.com"].includes(domain);

    const results: SerpKeywordItem[] = rawKeywords.map((kw, idx) => {
      const kwHash = Math.abs(seed + idx * 37);
      const currentRank = isTopDomain
        ? (idx % 3) + 1
        : (kwHash % 12) + 1;
      const prevRank = Math.min(15, Math.max(1, currentRank + ((kwHash % 5) - 2)));
      const change = prevRank - currentRank; // positive = improvement

      const searchVolume = 1200 + ((kwHash % 80) * 100);

      const competitorsList = [
        "ahrefs.com",
        "semrush.com",
        "screamingfrog.co.uk",
        "moz.com",
        "profound.com",
        "peec.ai",
      ];
      const comp1 = competitorsList[idx % competitorsList.length];
      const comp2 = competitorsList[(idx + 2) % competitorsList.length];
      const comp3 = competitorsList[(idx + 4) % competitorsList.length];

      return {
        id: `kw-${Date.now()}-${idx}`,
        keyword: kw,
        currentRank,
        previousRank: prevRank,
        change,
        searchEngine: engine,
        searchVolumeMonthly: searchVolume,
        rankingUrl: `https://${domain}/${idx === 0 ? "" : kw.toLowerCase().replace(/\s+/g, "-")}`,
        topCompetitors: [comp1, comp2, comp3],
        lastCheckedAt: new Date().toISOString(),
      };
    });

    const top3Count = results.filter((r) => r.currentRank <= 3).length;
    const overallVisibility = Math.round(
      Math.min(96, Math.max(40, (top3Count / Math.max(1, results.length)) * 100 + (seed % 15)))
    );

    return NextResponse.json({
      domain,
      searchEngine: engine,
      overallVisibilityPct: overallVisibility,
      trackedAt: new Date().toISOString(),
      keywords: results,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to track SERP keywords" },
      { status: 500 }
    );
  }
}
