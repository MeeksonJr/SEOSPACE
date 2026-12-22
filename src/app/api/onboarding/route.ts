import { NextRequest, NextResponse } from "next/server";
import { sendWelcomeEmail } from "@/lib/email/resend";
import {
  attachSessionCookie,
  emptyMonthlyUsage,
  getCapabilitiesForUser,
  getSessionFromRequest,
  getUserByEmail,
  resolveEffectivePlan,
  syncUserMetadataToSupabase,
  upsertUserRecord,
  validateEvaluationCode,
} from "@/lib/auth/session";

export async function POST(req: NextRequest) {
  try {
    const session = getSessionFromRequest(req);
    if (!session) {
      return NextResponse.json(
        { error: "Please sign in or create an account before completing onboarding." },
        { status: 401 }
      );
    }

    const body = await req.json();
    const companyName = String(body?.companyName || "").trim();
    const primaryDomain = String(body?.primaryDomain || "")
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, "")
      .replace(/^www\./, "")
      .split("/")[0];
    const heardFrom = String(body?.heardFrom || "").trim();
    const evalCode = String(body?.evalCode || "").trim();
    const userRoleType: "founder" | "agency" | "consultant" =
      body?.userRoleType === "agency" || body?.userRoleType === "consultant"
        ? body.userRoleType
        : "founder";

    if (primaryDomain && !primaryDomain.includes(".")) {
      return NextResponse.json(
        { error: "Please enter a valid primary website domain (e.g. yoursite.com) or leave blank." },
        { status: 400 }
      );
    }

    if (!heardFrom) {
      return NextResponse.json(
        { error: "Please tell us where you discovered Seospace." },
        { status: 400 }
      );
    }

    let existing = getUserByEmail(session.email);
    if (!existing) {
      existing = {
        id: session.sub,
        email: session.email,
        name: session.name,
        passwordHash: "",
        role: session.role,
        plan: session.plan,
        emailVerified: session.emailVerified,
        onboardingComplete: false,
        usage: emptyMonthlyUsage(),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
    }

    let nextPlan = existing.plan;
    let trialCode = existing.trialCode || null;
    let trialSource = existing.trialSource || null;
    let trialEndsAt = existing.trialEndsAt || null;
    let grantedLabel: string | null = null;

    if (evalCode) {
      const grant = validateEvaluationCode(evalCode);
      if (!grant) {
        return NextResponse.json(
          {
            error:
              "Invalid evaluation code. Double-check the code from our Flippa listing or leave this field blank for the free Starter plan.",
          },
          { status: 400 }
        );
      }

      nextPlan = grant.plan;
      trialCode = grant.code;
      trialSource = grant.trialSource;
      trialEndsAt = new Date(
        Date.now() + grant.durationDays * 24 * 60 * 60 * 1000
      ).toISOString();
      grantedLabel = grant.label;
    }

    const updated = upsertUserRecord({
      ...existing,
      companyName: companyName || existing.companyName || `${existing.name} Workspace`,
      primaryDomain: primaryDomain || existing.primaryDomain || undefined,
      userRoleType,
      heardFrom,
      plan: nextPlan,
      trialCode,
      trialSource,
      trialEndsAt,
      onboardingComplete: true,
    });

    await syncUserMetadataToSupabase(updated);

    // Non-blocking branded welcome email via Resend (skipped cleanly if RESEND_API_KEY is unset)
    void sendWelcomeEmail({
      to: updated.email,
      name: updated.name,
      primaryDomain: updated.primaryDomain,
      planLabel: grantedLabel
        ? "7-Day Agency Evaluation Trial"
        : "Starter (Free)",
      ownerId: updated.id,
    }).catch(() => {});

    const caps = getCapabilitiesForUser(updated);
    const effectivePlan = resolveEffectivePlan(updated);

    const res = NextResponse.json({
      ok: true,
      grantedTrial: grantedLabel,
      user: {
        id: updated.id,
        name: updated.name,
        email: updated.email,
        plan: effectivePlan,
        creditsUsed: updated.usage.audits,
        creditsLimit: caps.audits,
        onboardingComplete: true,
        heardFrom: updated.heardFrom,
        primaryDomain: updated.primaryDomain,
        companyName: updated.companyName,
        trialCode: updated.trialCode,
        trialSource: updated.trialSource,
        trialEndsAt: updated.trialEndsAt,
        usage: updated.usage,
        capabilities: caps,
        authenticated: true,
      },
    });

    return attachSessionCookie(res, updated);
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to save onboarding details.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
