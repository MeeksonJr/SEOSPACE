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
    return NextResponse.json({ connections: [] });
  }

  const { data, error } = await supabase
    .from("publish_connections")
    .select("id, provider, label, repo_full_name, branch, wp_site_url, wp_username, created_at")
    .eq("owner_id", session.sub)
    .order("created_at", { ascending: false })
    .limit(25);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ connections: data || [] });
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
    const provider = body?.provider === "wordpress" ? "wordpress" : "github";
    const accessToken = String(body?.accessToken || "").trim();

    if (!accessToken) {
      return NextResponse.json(
        { error: "Access token or Application Password is required." },
        { status: 400 }
      );
    }

    if (provider === "github") {
      const repoFullName = String(body?.repoFullName || "")
        .trim()
        .replace(/^https?:\/\/github\.com\//i, "")
        .replace(/\.git$/i, "")
        .replace(/^\/+|\/+$/g, "");
      const branch = String(body?.branch || "main").trim() || "main";

      if (!repoFullName.includes("/")) {
        return NextResponse.json(
          { error: "Enter a GitHub repository as owner/repo (e.g. acme/website)." },
          { status: 400 }
        );
      }

      const ghRes = await fetch(`https://api.github.com/repos/${repoFullName}`, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          Accept: "application/vnd.github+json",
          "User-Agent": "Seospace-Publisher",
        },
      }).catch(() => null);

      if (!ghRes?.ok) {
        return NextResponse.json(
          {
            error:
              "Could not verify GitHub repository access. Check owner/repo and ensure your token has Contents & Pull Requests permissions.",
          },
          { status: 400 }
        );
      }

      const now = new Date().toISOString();
      const row = {
        id: `pub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        owner_id: session.sub,
        provider: "github",
        label: String(body?.label || repoFullName).trim(),
        repo_full_name: repoFullName,
        branch,
        wp_site_url: null,
        wp_username: null,
        access_token: accessToken,
        created_at: now,
        updated_at: now,
      };

      const { data, error } = await supabase
        .from("publish_connections")
        .insert(row)
        .select("id, provider, label, repo_full_name, branch, wp_site_url, wp_username, created_at")
        .single();

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }

      return NextResponse.json({ ok: true, connection: data });
    }

    // WordPress REST API verification
    const wpSiteUrl = String(body?.wpSiteUrl || "")
      .trim()
      .replace(/\/+$/, "");
    const wpUsername = String(body?.wpUsername || "").trim();

    if (!wpSiteUrl.startsWith("https://") || !wpUsername) {
      return NextResponse.json(
        { error: "Enter a valid https:// WordPress site URL and username." },
        { status: 400 }
      );
    }

    const authHeader = `Basic ${Buffer.from(`${wpUsername}:${accessToken}`).toString("base64")}`;
    const wpRes = await fetch(`${wpSiteUrl}/wp-json/wp/v2/users/me`, {
      headers: { Authorization: authHeader },
    }).catch(() => null);

    if (!wpRes?.ok) {
      return NextResponse.json(
        {
          error:
            "Could not authenticate with WordPress REST API. Check your site URL, username, and WordPress Application Password.",
        },
        { status: 400 }
      );
    }

    const now = new Date().toISOString();
    const row = {
      id: `pub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      owner_id: session.sub,
      provider: "wordpress",
      label: String(body?.label || new URL(wpSiteUrl).hostname).trim(),
      repo_full_name: null,
      branch: null,
      wp_site_url: wpSiteUrl,
      wp_username: wpUsername,
      access_token: accessToken,
      created_at: now,
      updated_at: now,
    };

    const { data, error } = await supabase
      .from("publish_connections")
      .insert(row)
      .select("id, provider, label, repo_full_name, branch, wp_site_url, wp_username, created_at")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true, connection: data });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save connection." },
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
    return NextResponse.json({ error: "Connection id required." }, { status: 400 });
  }

  const { error } = await supabase
    .from("publish_connections")
    .delete()
    .eq("id", id)
    .eq("owner_id", session.sub);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
