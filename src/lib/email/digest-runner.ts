import { getServerSupabaseAdmin } from "@/lib/supabase/client";
import { sendWeeklyDigestEmail } from "@/lib/email/resend";

export function normalizeDigestDomain(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .split("/")[0];
}

export async function dispatchDigestForSchedule(params: {
  schedule: {
    id: string;
    owner_id: string;
    recipient_email: string;
    domain: string;
    audit_id?: string | null;
  };
  origin: string;
}) {
  const supabase = getServerSupabaseAdmin();
  if (!supabase) {
    return { ok: false, error: "Database unavailable." };
  }

  const { schedule, origin } = params;
  const cleanDomain = normalizeDigestDomain(schedule.domain);

  let auditQuery = supabase
    .from("audits")
    .select("id, domain, overall_score, letter_grade")
    .order("last_scanned_at", { ascending: false })
    .limit(1);

  if (schedule.audit_id) {
    auditQuery = auditQuery.eq("id", schedule.audit_id);
  } else {
    auditQuery = auditQuery.ilike("domain", cleanDomain);
  }

  const { data: auditRows } = await auditQuery;
  const audit = auditRows?.[0];

  const targetAuditId = audit?.id || schedule.audit_id || "";
  const [snapsRes, tasksRes, wlRes] = await Promise.all([
    targetAuditId
      ? supabase
          .from("audit_snapshots")
          .select("overall_score")
          .eq("audit_id", targetAuditId)
          .order("created_at", { ascending: false })
          .limit(2)
      : supabase
          .from("audit_snapshots")
          .select("overall_score")
          .ilike("domain", cleanDomain)
          .order("created_at", { ascending: false })
          .limit(2),
    targetAuditId
      ? supabase
          .from("action_tasks")
          .select("status")
          .eq("audit_id", targetAuditId)
      : supabase
          .from("action_tasks")
          .select("status")
          .eq("owner_id", schedule.owner_id)
          .ilike("domain", cleanDomain),
    supabase
      .from("agency_whitelabel")
      .select("agency_name, agency_slug, primary_color")
      .or(`owner_id.eq.${schedule.owner_id},id.eq.${schedule.owner_id},id.eq.default`)
      .limit(1),
  ]);

  const snaps = snapsRes.data || [];
  const latestScore =
    typeof audit?.overall_score === "number"
      ? audit.overall_score
      : snaps[0]?.overall_score ?? 0;
  const previousScore =
    snaps.length > 1 ? Number(snaps[1].overall_score) : null;

  const tasks = tasksRes.data || [];
  const tasksDone = tasks.filter((t) => t.status === "done").length;
  const tasksOpen = tasks.length - tasksDone;

  const wl = wlRes.data?.[0];
  const agencySlug = wl?.agency_slug || "agency";
  const portalUrl = targetAuditId
    ? `${origin}/p/${encodeURIComponent(agencySlug)}/${encodeURIComponent(targetAuditId)}`
    : `${origin}/dashboard`;

  const result = await sendWeeklyDigestEmail({
    to: schedule.recipient_email,
    domain: cleanDomain,
    agencyName: wl?.agency_name || "Seospace AI",
    primaryColor: wl?.primary_color || "#ff4d14",
    latestScore,
    previousScore,
    letterGrade:
      audit?.letter_grade ||
      (latestScore >= 85 ? "A" : latestScore >= 70 ? "B" : "C"),
    tasksDone,
    tasksOpen,
    portalUrl,
    ownerId: schedule.owner_id,
  });

  if (result.ok) {
    await supabase
      .from("digest_schedules")
      .update({
        last_sent_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", schedule.id);
  }

  return result;
}
