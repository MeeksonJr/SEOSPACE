import { NextRequest, NextResponse } from "next/server";
import { getServerSupabaseAdmin } from "@/lib/supabase/client";
import { verifyOAuthState } from "@/lib/auth/google-oauth";

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state") || "";
  const errParam = req.nextUrl.searchParams.get("error");

  if (errParam || !code) {
    return NextResponse.redirect(
      `${req.nextUrl.origin}/dashboard?tab=analytics&google_error=${encodeURIComponent(
        errParam || "missing_code"
      )}`
    );
  }

  const ownerId = verifyOAuthState(state);
  if (!ownerId) {
    return NextResponse.redirect(
      `${req.nextUrl.origin}/dashboard?tab=analytics&google_error=invalid_state`
    );
  }

  const clientId = process.env.GOOGLE_CLIENT_ID || "";
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET || "";
  const redirectUri = `${req.nextUrl.origin}/api/integrations/google/callback`;

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });

    const tokenData = (await tokenRes.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      error_description?: string;
    };

    if (!tokenRes.ok || !tokenData.access_token) {
      return NextResponse.redirect(
        `${req.nextUrl.origin}/dashboard?tab=analytics&google_error=${encodeURIComponent(
          tokenData.error_description || "token_exchange_failed"
        )}`
      );
    }

    const userRes = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    }).catch(() => null);
    const userJson = userRes?.ok
      ? ((await userRes.json().catch(() => ({}))) as { email?: string })
      : {};

    const expiresAt = tokenData.expires_in
      ? new Date(Date.now() + tokenData.expires_in * 1000).toISOString()
      : null;

    const supabase = getServerSupabaseAdmin();
    if (supabase) {
      await supabase.from("google_integrations").upsert(
        {
          id: `gint-${ownerId}`,
          owner_id: ownerId,
          access_token: tokenData.access_token,
          ...(tokenData.refresh_token ? { refresh_token: tokenData.refresh_token } : {}),
          expires_at: expiresAt,
          connected_email: userJson.email || null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "owner_id" }
      );
    }

    return NextResponse.redirect(
      `${req.nextUrl.origin}/dashboard?tab=analytics&google=connected`
    );
  } catch {
    return NextResponse.redirect(
      `${req.nextUrl.origin}/dashboard?tab=analytics&google_error=oauth_exception`
    );
  }
}
