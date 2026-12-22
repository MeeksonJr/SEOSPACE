import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/auth/session";
import { getServerSupabaseAdmin } from "@/lib/supabase/client";

export async function GET(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const supabase = getServerSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ tasks: [] });
  }

  const auditId = req.nextUrl.searchParams.get("auditId");
  let query = supabase
    .from("action_tasks")
    .select("*")
    .eq("owner_id", session.sub)
    .order("created_at", { ascending: false })
    .limit(100);

  if (auditId) {
    query = query.eq("audit_id", auditId);
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ tasks: data || [] });
}

export async function POST(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const supabase = getServerSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ error: "Database unavailable." }, { status: 503 });
  }

  try {
    const body = await req.json();
    const auditId = String(body?.auditId || "").trim();
    const domain = String(body?.domain || "").trim();

    if (!auditId || !domain) {
      return NextResponse.json(
        { error: "auditId and domain are required." },
        { status: 400 }
      );
    }

    const inputTasks = Array.isArray(body?.tasks)
      ? body.tasks
      : body?.title
      ? [{ title: body.title, pillar: body.pillar, severity: body.severity }]
      : [];

    if (inputTasks.length === 0) {
      return NextResponse.json({ error: "No tasks provided." }, { status: 400 });
    }

    const now = new Date().toISOString();
    const rows = inputTasks.slice(0, 25).map((t: Record<string, unknown>, idx: number) => ({
      id: `tsk-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      owner_id: session.sub,
      audit_id: auditId,
      domain,
      title: String(t.title || "Fix SEO issue").slice(0, 240),
      pillar: String(t.pillar || "Technical SEO").slice(0, 80),
      severity: String(t.severity || "warning").slice(0, 32),
      status: "todo",
      created_at: now,
      updated_at: now,
    }));

    const { data, error } = await supabase
      .from("action_tasks")
      .insert(rows)
      .select("*");

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true, tasks: data || rows });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create tasks." },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const supabase = getServerSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ error: "Database unavailable." }, { status: 503 });
  }

  try {
    const body = await req.json();
    const id = String(body?.id || "").trim();
    const status = String(body?.status || "").trim();

    if (!id || !["todo", "in_progress", "done"].includes(status)) {
      return NextResponse.json({ error: "Valid id and status required." }, { status: 400 });
    }

    const { data, error } = await supabase
      .from("action_tasks")
      .update({ status, updated_at: new Date().toISOString() })
      .eq("id", id)
      .eq("owner_id", session.sub)
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true, task: data });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update task." },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const supabase = getServerSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ error: "Database unavailable." }, { status: 503 });
  }

  const id = req.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Task id required." }, { status: 400 });
  }

  const { error } = await supabase
    .from("action_tasks")
    .delete()
    .eq("id", id)
    .eq("owner_id", session.sub);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
