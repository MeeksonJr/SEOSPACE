import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/auth/session";
import { getServerSupabaseAdmin } from "@/lib/supabase/client";
import { sendTaskCommentNotificationEmail } from "@/lib/email/resend";

export async function GET(req: NextRequest) {
  const auditId = req.nextUrl.searchParams.get("auditId");
  if (!auditId) {
    return NextResponse.json({ error: "auditId is required." }, { status: 400 });
  }

  const supabase = getServerSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ comments: [] });
  }

  const { data, error } = await supabase
    .from("task_comments")
    .select("*")
    .eq("audit_id", auditId)
    .order("created_at", { ascending: true })
    .limit(100);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ comments: data || [] });
}

export async function POST(req: NextRequest) {
  const supabase = getServerSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ error: "Database unavailable." }, { status: 503 });
  }

  try {
    const session = getSessionFromRequest(req);
    const body = await req.json();

    const taskId = String(body?.taskId || "").trim();
    const auditId = String(body?.auditId || "").trim();
    const authorName = String(
      body?.authorName || session?.name || ""
    )
      .trim()
      .slice(0, 80);
    const authorEmail = String(
      body?.authorEmail || session?.email || ""
    )
      .trim()
      .toLowerCase()
      .slice(0, 120);
    const commentBody = String(body?.body || "").trim().slice(0, 1000);
    const approved = Boolean(body?.approved);
    const authorRole = session ? "agency" : "client";

    if (!taskId || !auditId || !authorName || !commentBody) {
      return NextResponse.json(
        { error: "taskId, auditId, authorName, and comment body are required." },
        { status: 400 }
      );
    }

    const row = {
      id: `cmt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      task_id: taskId,
      audit_id: auditId,
      author_name: authorName,
      author_email: authorEmail || null,
      author_role: authorRole,
      body: commentBody,
      approved,
      created_at: new Date().toISOString(),
    };

    const { data, error } = await supabase
      .from("task_comments")
      .insert(row)
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // Notify agency when a client comments or approves on the portal
    if (authorRole === "client") {
      void (async () => {
        try {
          const { data: taskRow } = await supabase
            .from("action_tasks")
            .select("owner_id, domain, title")
            .eq("id", taskId)
            .maybeSingle();

          if (taskRow?.owner_id) {
            const { data: wl } = await supabase
              .from("agency_whitelabel")
              .select("contact_email")
              .or(
                `owner_id.eq.${taskRow.owner_id},id.eq.${taskRow.owner_id},id.eq.default`
              )
              .limit(1)
              .maybeSingle();

            const notifyEmail = wl?.contact_email;
            if (notifyEmail && notifyEmail.includes("@")) {
              await sendTaskCommentNotificationEmail({
                to: notifyEmail,
                domain: taskRow.domain || "client site",
                taskTitle: taskRow.title || "Remediation Task",
                authorName,
                commentBody,
                approved,
                reportUrl: `${req.nextUrl.origin}/report/${encodeURIComponent(auditId)}`,
                ownerId: taskRow.owner_id,
              });
            }
          }
        } catch {
          // non-blocking
        }
      })();
    }

    return NextResponse.json({ ok: true, comment: data || row });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to post comment." },
      { status: 500 }
    );
  }
}
