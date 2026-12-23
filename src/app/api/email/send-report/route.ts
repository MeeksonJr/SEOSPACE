import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/auth/session";
import { sendAuditReportEmail } from "@/lib/email/resend";

export async function POST(req: NextRequest) {
  try {
    const session = getSessionFromRequest(req);
    if (!session) {
      return NextResponse.json(
        { error: "Please sign in before emailing an audit report." },
        { status: 401 }
      );
    }

    const body = await req.json();
    const to = typeof body.to === "string" ? body.to.trim() : "";
    const domain = typeof body.domain === "string" ? body.domain.trim() : "";
    const reportUrl =
      typeof body.reportUrl === "string" ? body.reportUrl.trim() : "";
    const score = Number(body.score || 0);
    const letterGrade =
      typeof body.letterGrade === "string" ? body.letterGrade.trim() : "B";
    const agencyName =
      typeof body.agencyName === "string" ? body.agencyName.trim() : undefined;
    const primaryColor =
      typeof body.primaryColor === "string" ? body.primaryColor.trim() : undefined;
    const hidePoweredBy = Boolean(body.hidePoweredBy);

    if (!to || !to.includes("@")) {
      return NextResponse.json(
        { error: "Please enter a valid recipient email address." },
        { status: 400 }
      );
    }

    if (!domain || !reportUrl.startsWith("https://")) {
      return NextResponse.json(
        { error: "Missing valid domain or report URL." },
        { status: 400 }
      );
    }

    const result = await sendAuditReportEmail({
      to,
      domain,
      score,
      letterGrade,
      reportUrl,
      agencyName,
      primaryColor,
      hidePoweredBy,
      ownerId: session.sub,
    });

    if (result.skipped) {
      return NextResponse.json(
        {
          error:
            "Resend email sending is not configured yet (missing RESEND_API_KEY).",
          code: "RESEND_NOT_CONFIGURED",
        },
        { status: 503 }
      );
    }

    if (!result.ok) {
      return NextResponse.json(
        { error: result.error || "Failed to send report email." },
        { status: 502 }
      );
    }

    return NextResponse.json({ ok: true, id: result.id });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Unexpected email send error.",
      },
      { status: 500 }
    );
  }
}
