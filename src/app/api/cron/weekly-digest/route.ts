import { NextRequest, NextResponse } from "next/server";
import { getServerSupabaseAdmin } from "@/lib/supabase/client";
import { dispatchDigestForSchedule } from "@/lib/email/digest-runner";

export async function GET(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret) {
    const authHeader = req.headers.get("authorization");
    if (authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: "Unauthorized cron trigger." }, { status: 401 });
    }
  }

  const supabase = getServerSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ ok: true, processed: 0, sent: 0 });
  }

  const { data: schedules } = await supabase
    .from("digest_schedules")
    .select("*")
    .eq("enabled", true)
    .limit(50);

  const now = Date.now();
  const due = (schedules || []).filter((s) => {
    if (!s.last_sent_at) return true;
    const elapsedDays = (now - Date.parse(s.last_sent_at)) / (1000 * 60 * 60 * 24);
    return s.cadence === "monthly" ? elapsedDays >= 27 : elapsedDays >= 6;
  });

  const origin =
    process.env.NEXT_PUBLIC_SITE_URL || "https://www.seospace.pro";

  let sent = 0;
  for (const schedule of due) {
    const res = await dispatchDigestForSchedule({ schedule, origin }).catch(() => ({
      ok: false,
    }));
    if (res.ok) sent += 1;
  }

  return NextResponse.json({
    ok: true,
    processed: due.length,
    sent,
  });
}
