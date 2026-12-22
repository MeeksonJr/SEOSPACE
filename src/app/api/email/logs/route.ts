import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/auth/session";
import { getServerSupabaseAdmin } from "@/lib/supabase/client";

export async function GET(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 }
    );
  }

  const supabase = getServerSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ logs: [] });
  }

  try {
    const { data, error } = await supabase
      .from("email_logs")
      .select("id, resend_id, to_email, subject, template_type, related_slug, status, created_at")
      .eq("owner_id", session.sub)
      .order("created_at", { ascending: false })
      .limit(30);

    if (error) {
      return NextResponse.json({ logs: [], error: error.message });
    }
    return NextResponse.json({ logs: data || [] });
  } catch {
    return NextResponse.json({ logs: [] });
  }
}
