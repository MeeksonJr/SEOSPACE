import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/auth/session";
import { getServerSupabaseAdmin } from "@/lib/supabase/client";

async function refreshGoogleTokenIfNeeded(row: {
  owner_id: string;
  access_token: string;
  refresh_token?: string | null;
  expires_at?: string | null;
}): Promise<string> {
  const expTs = row.expires_at ? Date.parse(row.expires_at) : 0;
  if (!expTs || expTs - Date.now() > 60_000) {
    return row.access_token;
  }
  if (!row.refresh_token) return row.access_token;

  const clientId = process.env.GOOGLE_CLIENT_ID || "";
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET || "";
  if (!clientId || !clientSecret) return row.access_token;

  try {
    const res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: row.refresh_token,
        grant_type: "refresh_token",
      }),
    });
    if (!res.ok) return row.access_token;
    const data = (await res.json()) as { access_token?: string; expires_in?: number };
    if (!data.access_token) return row.access_token;

    const supabase = getServerSupabaseAdmin();
    if (supabase) {
      await supabase
        .from("google_integrations")
        .update({
          access_token: data.access_token,
          expires_at: data.expires_in
            ? new Date(Date.now() + data.expires_in * 1000).toISOString()
            : null,
          updated_at: new Date().toISOString(),
        })
        .eq("owner_id", row.owner_id);
    }
    return data.access_token;
  } catch {
    return row.access_token;
  }
}

export async function GET(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const supabase = getServerSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ connected: false });
  }

  const { data: integration } = await supabase
    .from("google_integrations")
    .select("*")
    .eq("owner_id", session.sub)
    .maybeSingle();

  if (!integration) {
    return NextResponse.json({ connected: false });
  }

  const accessToken = await refreshGoogleTokenIfNeeded(integration);

  // 1. Fetch verified GSC properties
  const sitesRes = await fetch(
    "https://www.googleapis.com/webmasters/v3/sites",
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  ).catch(() => null);

  const sitesJson = sitesRes?.ok
    ? ((await sitesRes.json().catch(() => ({}))) as {
        siteEntry?: Array<{ siteUrl: string; permissionLevel: string }>;
      })
    : {};
  const sites = (sitesJson.siteEntry || []).map((s) => s.siteUrl);

  const selectedSite =
    req.nextUrl.searchParams.get("site") ||
    integration.gsc_site_url ||
    sites[0] ||
    "";

  const endDate = new Date().toISOString().slice(0, 10);
  const startDate = new Date(Date.now() - 28 * 86400_000)
    .toISOString()
    .slice(0, 10);

  let queries: Array<{
    query: string;
    clicks: number;
    impressions: number;
    ctr: number;
    position: number;
  }> = [];

  if (selectedSite) {
    const gscRes = await fetch(
      `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(
        selectedSite
      )}/searchAnalytics/query`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          startDate,
          endDate,
          dimensions: ["query"],
          rowLimit: 15,
        }),
      }
    ).catch(() => null);

    if (gscRes?.ok) {
      const gscJson = (await gscRes.json().catch(() => ({}))) as {
        rows?: Array<{
          keys?: string[];
          clicks?: number;
          impressions?: number;
          ctr?: number;
          position?: number;
        }>;
      };
      queries = (gscJson.rows || []).map((r) => ({
        query: r.keys?.[0] || "",
        clicks: Number(r.clicks || 0),
        impressions: Number(r.impressions || 0),
        ctr: Number(((r.ctr || 0) * 100).toFixed(2)),
        position: Number((r.position || 0).toFixed(1)),
      }));
    }
  }

  const totalClicks = queries.reduce((sum, q) => sum + q.clicks, 0);
  const totalImpressions = queries.reduce((sum, q) => sum + q.impressions, 0);
  const avgCtr =
    totalImpressions > 0
      ? Number(((totalClicks / totalImpressions) * 100).toFixed(2))
      : 0;
  const avgPosition =
    queries.length > 0
      ? Number(
          (
            queries.reduce((sum, q) => sum + q.position, 0) / queries.length
          ).toFixed(1)
        )
      : 0;

  // 2. Optional GA4 summary if property ID configured
  let ga4: {
    sessions: number;
    activeUsers: number;
    screenPageViews: number;
  } | null = null;

  if (integration.ga4_property_id) {
    const ga4Res = await fetch(
      `https://analyticsdata.googleapis.com/v1beta/properties/${encodeURIComponent(
        integration.ga4_property_id
      )}:runReport`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          dateRanges: [{ startDate: "28daysAgo", endDate: "today" }],
          metrics: [
            { name: "sessions" },
            { name: "activeUsers" },
            { name: "screenPageViews" },
          ],
        }),
      }
    ).catch(() => null);

    if (ga4Res?.ok) {
      const ga4Json = (await ga4Res.json().catch(() => ({}))) as {
        rows?: Array<{ metricValues?: Array<{ value?: string }> }>;
      };
      const vals = ga4Json.rows?.[0]?.metricValues || [];
      ga4 = {
        sessions: Number(vals[0]?.value || 0),
        activeUsers: Number(vals[1]?.value || 0),
        screenPageViews: Number(vals[2]?.value || 0),
      };
    }
  }

  return NextResponse.json({
    connected: true,
    connectedEmail: integration.connected_email,
    sites,
    selectedSite,
    ga4PropertyId: integration.ga4_property_id || "",
    summary: { totalClicks, totalImpressions, avgCtr, avgPosition },
    queries,
    ga4,
  });
}
