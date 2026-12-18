import { NextRequest, NextResponse } from "next/server";
import { getServerSupabaseAdmin } from "@/lib/supabase/client";
import {
  attachSessionCookie,
  emptyMonthlyUsage,
  getUserByEmail,
  PlanTier,
  syncUserMetadataToSupabase,
  upsertUserRecord,
} from "@/lib/auth/session";

export async function GET(req: NextRequest) {
  const requestUrl = new URL(req.url);
  const code = requestUrl.searchParams.get("code");
  const errorDescription =
    requestUrl.searchParams.get("error_description") ||
    requestUrl.searchParams.get("error");

  if (errorDescription) {
    return NextResponse.redirect(
      new URL(
        `/login?error=${encodeURIComponent(errorDescription)}`,
        requestUrl.origin
      )
    );
  }

  if (!code) {
    return NextResponse.redirect(
      new URL("/login?error=missing_oauth_code", requestUrl.origin)
    );
  }

  const supabase = getServerSupabaseAdmin();
  if (!supabase) {
    return NextResponse.redirect(
      new URL("/login?error=auth_unavailable", requestUrl.origin)
    );
  }

  try {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (error || !data?.user?.email) {
      return NextResponse.redirect(
        new URL("/login?error=oauth_exchange_failed", requestUrl.origin)
      );
    }

    const sbUser = data.user;
    const rawEmail = sbUser.email;
    if (!rawEmail) {
      return NextResponse.redirect(
        new URL("/login?error=missing_email", requestUrl.origin)
      );
    }
    const email = rawEmail.trim().toLowerCase();
    const fullName =
      sbUser.user_metadata?.full_name ||
      sbUser.user_metadata?.name ||
      email.split("@")[0] ||
      "Seospace Member";

    const existing = getUserByEmail(email);
    const appMeta = (sbUser.app_metadata || {}) as Record<string, unknown>;
    const rawPlan = String(appMeta.plan || existing?.plan || "starter").toLowerCase();
    const plan: PlanTier = rawPlan.includes("agency")
      ? "agency"
      : rawPlan.includes("pro")
      ? "pro"
      : "starter";

    const onboardingComplete =
      typeof appMeta.onboardingComplete === "boolean"
        ? appMeta.onboardingComplete
        : Boolean(existing?.onboardingComplete);

    const record = upsertUserRecord({
      id: sbUser.id,
      email,
      name: fullName,
      passwordHash: existing?.passwordHash || "",
      role: existing?.role || "user",
      plan,
      emailVerified: true,
      onboardingComplete,
      heardFrom: (appMeta.heardFrom as string) || existing?.heardFrom,
      trialCode: (appMeta.trialCode as string) || existing?.trialCode,
      trialSource: (appMeta.trialSource as string) || existing?.trialSource,
      trialEndsAt: (appMeta.trialEndsAt as string) || existing?.trialEndsAt,
      usage: existing?.usage || emptyMonthlyUsage(),
      createdAt: existing?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    await syncUserMetadataToSupabase(record);

    const destination = record.onboardingComplete ? "/dashboard" : "/onboarding";
    const response = NextResponse.redirect(new URL(destination, requestUrl.origin));
    return attachSessionCookie(response, record);
  } catch {
    return NextResponse.redirect(
      new URL("/login?error=oauth_callback_error", requestUrl.origin)
    );
  }
}
