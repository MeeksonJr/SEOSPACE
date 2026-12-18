import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  attachAdminCookie,
  clearAdminCookie,
  getAdminPasskeySecret,
  verifyAdminRequest,
} from "@/lib/auth/session";

export async function GET(req: NextRequest) {
  const authenticated = verifyAdminRequest(req);
  return NextResponse.json({ authenticated });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const submitted = String(body?.passkey || "").trim();
    const expected = getAdminPasskeySecret();

    if (!submitted) {
      return NextResponse.json(
        { error: "Admin passkey is required." },
        { status: 400 }
      );
    }

    const a = Buffer.from(submitted, "utf8");
    const b = Buffer.from(expected, "utf8");
    const match = a.length === b.length && crypto.timingSafeEqual(a, b);

    if (!match) {
      return NextResponse.json(
        { error: "Invalid administrator passkey." },
        { status: 401 }
      );
    }

    const res = NextResponse.json({ ok: true, authenticated: true });
    return attachAdminCookie(res);
  } catch {
    return NextResponse.json(
      { error: "Failed to verify passkey." },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true, authenticated: false });
  return clearAdminCookie(res);
}
