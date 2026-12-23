import { NextRequest, NextResponse } from "next/server";
import { getServerSupabaseAdmin } from "@/lib/supabase/client";
import { findAuditInServerDbAsync } from "@/lib/db/server-db";
import { SAMPLE_AUDITS } from "@/lib/sample-audits";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ agencySlug: string; reportSlug: string }> }
) {
  const { agencySlug, reportSlug } = await context.params;
  const supabase = getServerSupabaseAdmin();

  let agency: Record<string, unknown> | null = null;
  let report: Record<string, unknown> | null = null;
  let snapshots: unknown[] = [];
  let tasks: unknown[] = [];
  let comments: unknown[] = [];

  if (supabase) {
    const { data: agencyBySlug } = await supabase
      .from("agency_whitelabel")
      .select("*")
      .ilike("agency_slug", agencySlug)
      .maybeSingle();

    if (agencyBySlug) {
      agency = agencyBySlug;
    } else {
      const { data: agencyById } = await supabase
        .from("agency_whitelabel")
        .select("*")
        .eq("id", agencySlug)
        .maybeSingle();
      if (agencyById) agency = agencyById;
    }

    const { data: auditBySlug } = await supabase
      .from("audits")
      .select("*")
      .ilike("share_slug", reportSlug)
      .maybeSingle();

    const auditRow =
      auditBySlug ||
      (
        await supabase
          .from("audits")
          .select("*")
          .eq("id", reportSlug)
          .maybeSingle()
      ).data;

    if (auditRow?.report_payload) {
      const sampleMatch = SAMPLE_AUDITS[reportSlug];
      const payload = auditRow.report_payload as Record<string, unknown>;
      if (
        !sampleMatch ||
        String(payload.domain || "").toLowerCase() === sampleMatch.domain.toLowerCase()
      ) {
        report = payload;
      } else {
        report = sampleMatch as unknown as Record<string, unknown>;
      }
    }

    const targetAuditId = String(auditRow?.id || reportSlug);

    const [snapsRes, tasksRes, commentsRes] = await Promise.all([
      supabase
        .from("audit_snapshots")
        .select("*")
        .eq("audit_id", targetAuditId)
        .order("created_at", { ascending: true })
        .limit(12),
      supabase
        .from("action_tasks")
        .select("*")
        .eq("audit_id", targetAuditId)
        .order("created_at", { ascending: false })
        .limit(25),
      supabase
        .from("task_comments")
        .select("*")
        .eq("audit_id", targetAuditId)
        .order("created_at", { ascending: true })
        .limit(100),
    ]);

    snapshots = snapsRes.data || [];
    tasks = tasksRes.data || [];
    comments = commentsRes.data || [];
  }

  if (!report) {
    const fallback = await findAuditInServerDbAsync(reportSlug);
    if (fallback) {
      report = fallback as unknown as Record<string, unknown>;
    }
  }

  if (!report) {
    return NextResponse.json(
      { error: "Client portal report not found." },
      { status: 404 }
    );
  }

  return NextResponse.json({
    agency: agency || {
      agency_name: "Seospace Partner Agency",
      agency_slug: agencySlug,
      primary_color: "#ff4d14",
      accent_color: "#141413",
      cta_text: "Book Strategy Call",
      cta_url: "https://seospace.pro",
      footer_note: "Prepared via Seospace AI Client Portal",
      hide_powered_by: false,
    },
    report,
    snapshots,
    tasks,
    comments,
  });
}
