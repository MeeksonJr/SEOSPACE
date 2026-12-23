import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/auth/session";
import { getServerSupabaseAdmin } from "@/lib/supabase/client";

function normalizeHost(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .split("/")[0]
    .split(":")[0];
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
    const customDomain = normalizeHost(String(body?.customDomain || ""));

    if (!customDomain) {
      await supabase
        .from("agency_whitelabel")
        .update({ custom_domain: null, custom_domain_verified: false })
        .or(`owner_id.eq.${session.sub},id.eq.${session.sub}`);
      return NextResponse.json({
        ok: true,
        customDomain: "",
        verified: false,
        instructions: "Custom domain cleared.",
      });
    }

    if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(customDomain)) {
      return NextResponse.json(
        { error: "Please enter a valid domain or subdomain (e.g. reports.youragency.com)." },
        { status: 400 }
      );
    }

    // Query Cloudflare DNS-over-HTTPS for CNAME & A records
    const [cnameRes, aRes] = await Promise.all([
      fetch(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(customDomain)}&type=CNAME`, {
        headers: { Accept: "application/dns-json" },
      }).catch(() => null),
      fetch(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(customDomain)}&type=A`, {
        headers: { Accept: "application/dns-json" },
      }).catch(() => null),
    ]);

    const cnameJson = cnameRes?.ok ? await cnameRes.json().catch(() => ({})) : {};
    const aJson = aRes?.ok ? await aRes.json().catch(() => ({})) : {};

    const answers: Array<{ data?: string; type?: number }> = [
      ...(Array.isArray(cnameJson?.Answer) ? cnameJson.Answer : []),
      ...(Array.isArray(aJson?.Answer) ? aJson.Answer : []),
    ];

    const recordValues = answers.map((a) =>
      String(a.data || "").replace(/\.$/, "").toLowerCase()
    );

    const verified = recordValues.some(
      (v) =>
        v.includes("vercel-dns.com") ||
        v.includes("seospace.pro") ||
        v === "76.76.21.21"
    );

    await supabase
      .from("agency_whitelabel")
      .upsert(
        {
          id: session.sub,
          owner_id: session.sub,
          custom_domain: customDomain,
          custom_domain_verified: verified,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "id" }
      );

    return NextResponse.json({
      ok: true,
      customDomain,
      verified,
      records: recordValues,
      instructions: verified
        ? `DNS verified! Pointed to ${recordValues.join(", ")}.`
        : `Add a CNAME record for ${customDomain} pointing to cname.vercel-dns.com, then click Save & Verify DNS again.`,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to verify custom domain." },
      { status: 500 }
    );
  }
}
