import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/auth/session";
import { getServerSupabaseAdmin } from "@/lib/supabase/client";
import {
  dispatchDigestForSchedule,
  normalizeDigestDomain,
} from "@/lib/email/digest-runner";

export async function GET(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const supabase = getServerSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ schedules: [] });
  }

  const { data, error } = await supabase
    .from("digest_schedules")
    .select("*")
    .eq("owner_id", session.sub)
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ schedules: data || [] });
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

    if (body?.action === "send_now" && body?.id) {
      const { data: schedule } = await supabase
        .from("digest_schedules")
        .select("*")
        .eq("id", String(body.id))
        .eq("owner_id", session.sub)
        .maybeSingle();

      if (!schedule) {
        return NextResponse.json({ error: "Digest schedule not found." }, { status: 404 });
      }

      const result = await dispatchDigestForSchedule({
        schedule,
        origin: req.nextUrl.origin,
      });

      if (!result.ok) {
        return NextResponse.json(
          { error: result.error || "Failed to send digest email." },
          { status: 500 }
        );
      }

      return NextResponse.json({ ok: true, emailId: result.id });
    }

    const recipientEmail = String(body?.recipientEmail || "").trim().toLowerCase();
    const cleanDomain = normalizeDigestDomain(String(body?.domain || ""));
    const cadence = body?.cadence === "monthly" ? "monthly" : "weekly";
    const alertDropThreshold = Math.max(
      1,
      Math.min(50, Number(body?.alertDropThreshold) || 5)
    );

    if (!recipientEmail || !recipientEmail.includes("@")) {
      return NextResponse.json(
        { error: "Please enter a valid recipient email address." },
        { status: 400 }
      );
    }

    if (!cleanDomain || !cleanDomain.includes(".")) {
      return NextResponse.json(
        { error: "Please enter a valid domain (e.g. client.com)." },
        { status: 400 }
      );
    }

    const now = new Date().toISOString();
    const row = {
      id: `dig-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      owner_id: session.sub,
      recipient_email: recipientEmail,
      domain: cleanDomain,
      audit_id: body?.auditId ? String(body.auditId) : null,
      cadence,
      alert_drop_threshold: alertDropThreshold,
      enabled: true,
      created_at: now,
      updated_at: now,
    };

    const { data, error } = await supabase
      .from("digest_schedules")
      .insert(row)
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true, schedule: data || row });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save digest schedule." },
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
    if (!id) {
      return NextResponse.json({ error: "Schedule id required." }, { status: 400 });
    }

    const updates: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };
    if (typeof body?.enabled === "boolean") updates.enabled = body.enabled;
    if (body?.cadence === "weekly" || body?.cadence === "monthly") {
      updates.cadence = body.cadence;
    }
    if (typeof body?.alertDropThreshold === "number") {
      updates.alert_drop_threshold = Math.max(1, Math.min(50, body.alertDropThreshold));
    }

    const { data, error } = await supabase
      .from("digest_schedules")
      .update(updates)
      .eq("id", id)
      .eq("owner_id", session.sub)
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true, schedule: data });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update schedule." },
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
    return NextResponse.json({ error: "Schedule id required." }, { status: 400 });
  }

  const { error } = await supabase
    .from("digest_schedules")
    .delete()
    .eq("id", id)
    .eq("owner_id", session.sub);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
