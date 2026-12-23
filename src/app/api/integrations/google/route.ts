import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/auth/session";
import { getServerSupabaseAdmin } from "@/lib/supabase/client";
import { signOAuthState } from "@/lib/auth/google-oauth";

export async function GET(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const clientId = process.env.GOOGLE_CLIENT_ID || "";
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET || "";
  const oauthConfigured = Boolean(clientId && clientSecret);

  if (req.nextUrl.searchParams.get("action") === "auth_url") {
    if (!oauthConfigured) {
      return NextResponse.json(
        {
          error:
            "GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are not configured in environment variables yet.",
          oauthConfigured: false,
        },
        { status: 503 }
      );
    }

    const redirectUri = `${req.nextUrl.origin}/api/integrations/google/callback`;
    const state = signOAuthState(session.sub);
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: "code",
      access_type: "offline",
      prompt: "consent",
      scope: [
        "https://www.googleapis.com/auth/webmasters.readonly",
        "https://www.googleapis.com/auth/analytics.readonly",
        "https://www.googleapis.com/auth/userinfo.email",
      ].join(" "),
      state,
    });

    return NextResponse.json({
      url: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`,
    });
  }

  const supabase = getServerSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ connected: false, oauthConfigured });
  }

  const { data } = await supabase
    .from("google_integrations")
    .select("connected_email, gsc_site_url, ga4_property_id, updated_at")
    .eq("owner_id", session.sub)
    .maybeSingle();

  return NextResponse.json({
    oauthConfigured,
    connected: Boolean(data),
    connectedEmail: data?.connected_email || null,
    gscSiteUrl: data?.gsc_site_url || "",
    ga4PropertyId: data?.ga4_property_id || "",
    updatedAt: data?.updated_at || null,
  });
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
    const gscSiteUrl = String(body?.gscSiteUrl || "").trim();
    const ga4PropertyId = String(body?.ga4PropertyId || "")
      .trim()
      .replace(/^properties\//, "");

    const { error } = await supabase
      .from("google_integrations")
      .update({
        gsc_site_url: gscSiteUrl || null,
        ga4_property_id: ga4PropertyId || null,
        updated_at: new Date().toISOString(),
      })
      .eq("owner_id", session.sub);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true, gscSiteUrl, ga4PropertyId });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save settings." },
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
  if (supabase) {
    await supabase
      .from("google_integrations")
      .delete()
      .eq("owner_id", session.sub);
  }

  return NextResponse.json({ ok: true });
}
