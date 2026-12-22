import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getServerSupabaseAdmin } from "@/lib/supabase/client";

function verifySvixIfConfigured(req: NextRequest, rawBody: string): boolean {
  const secret = process.env.RESEND_WEBHOOK_SECRET;
  if (!secret) return true;

  const svixId = req.headers.get("svix-id");
  const svixTimestamp = req.headers.get("svix-timestamp");
  const svixSignature = req.headers.get("svix-signature");

  if (!svixId || !svixTimestamp || !svixSignature) {
    return false;
  }

  try {
    const cleanSecret = secret.startsWith("whsec_")
      ? Buffer.from(secret.slice(6), "base64")
      : Buffer.from(secret, "utf8");
    const signedContent = `${svixId}.${svixTimestamp}.${rawBody}`;
    const expected = crypto
      .createHmac("sha256", cleanSecret)
      .update(signedContent)
      .digest("base64");

    const signatures = svixSignature
      .split(" ")
      .map((part) => part.split(",")[1])
      .filter(Boolean);

    return signatures.some((sig) => {
      try {
        const a = Buffer.from(sig, "utf8");
        const b = Buffer.from(expected, "utf8");
        return a.length === b.length && crypto.timingSafeEqual(a, b);
      } catch {
        return false;
      }
    });
  } catch {
    return false;
  }
}

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();
    if (!verifySvixIfConfigured(req, rawBody)) {
      return NextResponse.json({ error: "Invalid webhook signature." }, { status: 401 });
    }

    const payload = JSON.parse(rawBody || "{}") as {
      type?: string;
      data?: { email_id?: string };
    };

    const eventType = String(payload?.type || "");
    const emailId = String(payload?.data?.email_id || "").trim();

    if (!emailId) {
      return NextResponse.json({ ok: true, ignored: true });
    }

    const now = new Date().toISOString();
    let patch: Record<string, string> | null = null;

    if (eventType === "email.delivered") {
      patch = { status: "delivered", delivered_at: now };
    } else if (eventType === "email.opened") {
      patch = { status: "opened", opened_at: now };
    } else if (eventType === "email.clicked") {
      patch = { status: "clicked", clicked_at: now };
    } else if (eventType === "email.bounced") {
      patch = { status: "bounced", bounced_at: now };
    } else if (eventType === "email.complained") {
      patch = { status: "complained", bounced_at: now };
    }

    if (patch) {
      const supabase = getServerSupabaseAdmin();
      if (supabase) {
        await supabase
          .from("email_logs")
          .update(patch)
          .eq("resend_id", emailId);
      }
    }

    return NextResponse.json({ ok: true, eventType, emailId });
  } catch {
    return NextResponse.json({ ok: true, parsed: false });
  }
}
