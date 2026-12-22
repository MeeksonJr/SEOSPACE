import { NextRequest, NextResponse } from "next/server";
import { scanLiveUrl } from "@/lib/scanner/url-scanner";
import { enrichReportWithGemini } from "@/lib/ai/gemini-analyzer";
import {
  findAuditInServerDbAsync,
  saveAuditToServerDb,
  upsertAuditToSupabase,
} from "@/lib/db/server-db";
import {
  ANON_COOKIE_NAME,
  checkAndConsumeServerQuota,
  getSessionFromRequest,
} from "@/lib/auth/session";
import { SAMPLE_AUDITS } from "@/lib/sample-audits";
import { getServerSupabaseAdmin } from "@/lib/supabase/client";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const query = searchParams.get("id") || searchParams.get("url") || "";
  const found = await findAuditInServerDbAsync(query);
  if (found) {
    const session = getSessionFromRequest(req);
    const hasAnonPreviewCookie = Boolean(req.cookies.get(ANON_COOKIE_NAME)?.value);
    const isPublicSample = Boolean(SAMPLE_AUDITS[found.id]);
    if (!session && !isPublicSample && !hasAnonPreviewCookie) {
      return NextResponse.json(
        { error: "Authentication required to view saved custom reports.", code: "AUTH_REQUIRED" },
        { status: 401 }
      );
    }
    return NextResponse.json({
      report: found,
      cached: true,
      previewOnly: !session && !isPublicSample,
      mode: "supabase-saved-snapshot",
    });
  }
  return NextResponse.json(
    { error: "No saved audit found for this URL or ID." },
    { status: 404 }
  );
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const rawUrl = (body?.url || "").trim();
    const forceRefresh = Boolean(body?.forceRefresh);
    const existingId = (body?.existingId || "").trim();

    if (!rawUrl && !existingId) {
      return NextResponse.json(
        { error: "Please provide a valid website URL to audit." },
        { status: 400 }
      );
    }

    const existingSaved = await findAuditInServerDbAsync(rawUrl || existingId);
    const isPublicSample = Boolean(existingSaved && SAMPLE_AUDITS[existingSaved.id]);

    // If requesting an already-cached public sample without forceRefresh, serve freely as showcase
    if (!forceRefresh && existingSaved && isPublicSample) {
      return NextResponse.json({
        report: existingSaved,
        cached: true,
        previewOnly: false,
        mode: "public-showcase-snapshot",
      });
    }

    // Server-enforced quota gate (1 free preview audit for anonymous homepage visitors; metered for signed-in users)
    const shouldConsume = forceRefresh || !existingSaved;
    const quota = checkAndConsumeServerQuota(req, "audits", {
      allowAnonymousPreview: true,
      consume: shouldConsume,
    });

    if (!quota.allowed) {
      return NextResponse.json(
        {
          error: quota.error,
          code: quota.code,
          quotaExceeded: quota.code === "QUOTA_EXCEEDED",
          authRequired: quota.code === "AUTH_REQUIRED",
          limit: quota.limit,
          used: quota.used,
        },
        { status: quota.status }
      );
    }

    if (!forceRefresh && existingSaved) {
      return NextResponse.json({
        report: existingSaved,
        cached: true,
        previewOnly: !quota.session,
        used: quota.used,
        limit: quota.limit,
        mode: "supabase-saved-snapshot",
      });
    }

    const targetUrl = rawUrl || existingSaved?.url || "https://stripe.com";
    const { report: baseReport, bodyExcerpt } = await scanLiveUrl(targetUrl);
    const enrichedReport = await enrichReportWithGemini(
      baseReport,
      bodyExcerpt
    );

    const reportToSave = existingSaved
      ? { ...enrichedReport, id: existingId || existingSaved.id }
      : existingId
      ? { ...enrichedReport, id: existingId }
      : enrichedReport;

    const savedReport = saveAuditToServerDb(reportToSave);
    await upsertAuditToSupabase(savedReport, quota.session?.sub);

    // Non-blocking historical snapshot for progression timeline
    const supabaseAdmin = getServerSupabaseAdmin();
    if (supabaseAdmin) {
      void supabaseAdmin
        .from("audit_snapshots")
        .insert({
          id: `snap-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          owner_id: quota.session?.sub || null,
          audit_id: savedReport.id,
          domain: savedReport.domain,
          overall_score: savedReport.overallScore,
          seo_score: savedReport.pillars?.seo?.score ?? null,
          cro_score: savedReport.pillars?.cro?.score ?? null,
          geo_score: savedReport.pillars?.geo?.score ?? null,
          a11y_score: savedReport.pillars?.a11y?.score ?? null,
          security_score: savedReport.pillars?.security?.score ?? null,
        })
        .then(() => {}, () => {});
    }

    const res = NextResponse.json({
      report: savedReport,
      cached: false,
      previewOnly: !quota.session,
      used: quota.used,
      limit: quota.limit,
      mode: "seospace-neural-live-scan",
    });

    if (quota.anonCookieToSet) {
      res.cookies.set(ANON_COOKIE_NAME, quota.anonCookieToSet, {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24,
      });
    }

    return res;
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to complete URL scan.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
