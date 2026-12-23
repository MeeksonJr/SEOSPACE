import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/auth/session";
import { getServerSupabaseAdmin } from "@/lib/supabase/client";
import { sendTeamInviteEmail } from "@/lib/email/resend";

const VALID_ROLES = new Set(["strategist", "developer", "viewer", "admin"]);

export async function GET(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const supabase = getServerSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ members: [] });
  }

  const { data, error } = await supabase
    .from("team_members")
    .select("*")
    .eq("workspace_owner_id", session.sub)
    .order("invited_at", { ascending: false })
    .limit(50);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ members: data || [] });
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
    const memberEmail = String(body?.email || "").trim().toLowerCase();
    const memberName = String(body?.name || "").trim();
    const role = VALID_ROLES.has(String(body?.role || ""))
      ? String(body.role)
      : "strategist";

    if (!memberEmail || !memberEmail.includes("@")) {
      return NextResponse.json(
        { error: "Please enter a valid teammate email address." },
        { status: 400 }
      );
    }

    const inviteToken = crypto.randomBytes(16).toString("hex");
    const now = new Date().toISOString();
    const row = {
      id: `tm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      workspace_owner_id: session.sub,
      member_email: memberEmail,
      member_name: memberName || memberEmail.split("@")[0],
      role,
      status: "invited",
      invite_token: inviteToken,
      invited_at: now,
    };

    const { data, error } = await supabase
      .from("team_members")
      .upsert(row, { onConflict: "workspace_owner_id,member_email" })
      .select("*")
      .maybeSingle();

    // Fallback if composite constraint name differs
    let savedMember = data;
    if (error) {
      const { data: existing } = await supabase
        .from("team_members")
        .select("id")
        .eq("workspace_owner_id", session.sub)
        .ilike("member_email", memberEmail)
        .maybeSingle();

      if (existing?.id) {
        const { data: updated } = await supabase
          .from("team_members")
          .update({
            member_name: row.member_name,
            role,
            invite_token: inviteToken,
            invited_at: now,
          })
          .eq("id", existing.id)
          .select("*")
          .single();
        savedMember = updated;
      } else {
        const { data: inserted, error: insertErr } = await supabase
          .from("team_members")
          .insert(row)
          .select("*")
          .single();
        if (insertErr) {
          return NextResponse.json({ error: insertErr.message }, { status: 500 });
        }
        savedMember = inserted;
      }
    }

    const { data: wl } = await supabase
      .from("agency_whitelabel")
      .select("agency_name")
      .or(`owner_id.eq.${session.sub},id.eq.${session.sub},id.eq.default`)
      .limit(1)
      .maybeSingle();

    const inviteUrl = `${req.nextUrl.origin}/signup?email=${encodeURIComponent(memberEmail)}&invite=${encodeURIComponent(inviteToken)}`;
    await sendTeamInviteEmail({
      to: memberEmail,
      inviterName: session.name || session.email,
      agencyName: wl?.agency_name || "Seospace AI",
      role,
      inviteUrl,
      ownerId: session.sub,
    }).catch(() => {});

    return NextResponse.json({ ok: true, member: savedMember || row });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to invite team member." },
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
      return NextResponse.json({ error: "Member id required." }, { status: 400 });
    }

    const updates: Record<string, unknown> = {};
    if (VALID_ROLES.has(String(body?.role || ""))) {
      updates.role = String(body.role);
    }
    if (body?.status === "active" || body?.status === "invited") {
      updates.status = body.status;
    }

    const { data, error } = await supabase
      .from("team_members")
      .update(updates)
      .eq("id", id)
      .eq("workspace_owner_id", session.sub)
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true, member: data });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update seat." },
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
    return NextResponse.json({ error: "Member id required." }, { status: 400 });
  }

  const { error } = await supabase
    .from("team_members")
    .delete()
    .eq("id", id)
    .eq("workspace_owner_id", session.sub);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
