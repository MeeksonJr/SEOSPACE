import { NextRequest, NextResponse } from "next/server";
import { getServerSupabaseAdmin } from "@/lib/supabase/client";

export async function GET(req: NextRequest) {
  const host = (req.nextUrl.searchParams.get("host") || "")
    .trim()
    .toLowerCase()
    .split(":")[0];

  if (!host) {
    return NextResponse.json({ agencySlug: null });
  }

  const supabase = getServerSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ agencySlug: null });
  }

  const { data } = await supabase
    .from("agency_whitelabel")
    .select("agency_slug")
    .ilike("custom_domain", host)
    .maybeSingle();

  return NextResponse.json({
    agencySlug: data?.agency_slug || null,
  });
}
