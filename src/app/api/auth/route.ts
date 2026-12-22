import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  attachSessionCookie,
  clearSessionCookie,
  createEmailVerificationToken,
  createPasswordResetToken,
  emptyMonthlyUsage,
  generateEmailVerificationCode,
  getCapabilitiesForUser,
  getSessionFromRequest,
  getUserByEmail,
  hashPassword,
  isEmailVerificationRequired,
  listRegisteredUsers,
  PlanTier,
  resolveEffectivePlan,
  StoredUserRecord,
  syncUserMetadataToSupabase,
  upsertUserRecord,
  validateEvaluationCode,
  verifyAdminRequest,
  verifyEmailVerificationCode,
  verifyEmailVerificationToken,
  verifyPassword,
  verifyPasswordResetToken,
} from "@/lib/auth/session";
import { sendPasswordResetEmail, sendVerificationEmail } from "@/lib/email/resend";
import { getBrowserSupabaseClient, getServerSupabaseAdmin } from "@/lib/supabase/client";

function toPublicUserDto(user: StoredUserRecord) {
  const effectivePlan = resolveEffectivePlan(user);
  const caps = getCapabilitiesForUser(user);
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    plan: effectivePlan,
    creditsUsed: user.usage?.audits || 0,
    creditsLimit: caps.audits,
    joined: new Date(user.createdAt).toLocaleDateString("en-US", {
      month: "short",
      year: "numeric",
    }),
    emailVerified: user.emailVerified,
    emailVerificationBypassUntil: user.emailVerificationBypassUntil || null,
    verificationRequired: isEmailVerificationRequired(user),
    onboardingComplete: user.onboardingComplete,
    heardFrom: user.heardFrom || undefined,
    primaryDomain: user.primaryDomain || undefined,
    companyName: user.companyName || undefined,
    userRoleType: user.userRoleType || undefined,
    trialCode: user.trialCode || null,
    trialSource: user.trialSource || null,
    trialEndsAt: user.trialEndsAt || null,
    usage: user.usage,
    capabilities: caps,
    authenticated: true,
  };
}

export async function GET(req: NextRequest) {
  const isMe = req.nextUrl.searchParams.get("me") === "1";

  if (isMe) {
    const session = getSessionFromRequest(req);
    if (!session) {
      return NextResponse.json({
        authenticated: false,
        user: null,
        capabilities: getCapabilitiesForUser(null),
      });
    }

    let record = getUserByEmail(session.email);
    if (!record) {
      record = upsertUserRecord({
        id: session.sub,
        email: session.email,
        name: session.name,
        passwordHash: "",
        role: session.role,
        plan: session.plan,
        emailVerified: session.emailVerified,
        onboardingComplete: session.onboardingComplete,
        trialSource: session.trialSource,
        trialEndsAt: session.trialEndsAt,
        usage: emptyMonthlyUsage(),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
    }

    return NextResponse.json({
      authenticated: true,
      user: toPublicUserDto(record),
      capabilities: getCapabilitiesForUser(record),
    });
  }

  // User list endpoint strictly reserved for authenticated Admins
  if (!verifyAdminRequest(req)) {
    return NextResponse.json(
      { error: "Administrator authentication required." },
      { status: 401 }
    );
  }

  const localUsers = listRegisteredUsers().map(toPublicUserDto);
  const supabase = getServerSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ users: localUsers, provider: "local-auth-store" });
  }

  try {
    const { data } = await supabase
      .from("profiles")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100);

    const seen = new Set(localUsers.map((u) => u.email.toLowerCase()));
    const merged = [...localUsers];

    for (const row of data || []) {
      const email = String(row.email || "").trim().toLowerCase();
      if (!email || seen.has(email)) continue;
      seen.add(email);
      const rawPlan = String(row.plan || "").toLowerCase();
      const plan: PlanTier = rawPlan.includes("agency")
        ? "agency"
        : rawPlan.includes("pro")
        ? "pro"
        : "starter";
      merged.push({
        id: String(row.id),
        name: String(row.full_name || email.split("@")[0]),
        email,
        role: row.role === "admin" ? "admin" : "user",
        plan,
        creditsUsed: Number(row.audits_used_this_month || 0),
        creditsLimit: Number(row.monthly_audit_quota || (plan === "agency" ? 999 : plan === "pro" ? 100 : 3)),
        joined: row.created_at
          ? new Date(String(row.created_at)).toLocaleDateString("en-US", {
              month: "short",
              year: "numeric",
            })
          : "Dec 2026",
        emailVerified: row.email_verified !== false,
        emailVerificationBypassUntil: null,
        verificationRequired: row.email_verified === false,
        onboardingComplete: true,
        heardFrom: undefined,
        primaryDomain: undefined,
        companyName: String(row.company_name || ""),
        userRoleType: undefined,
        trialCode: null,
        trialSource: null,
        trialEndsAt: null,
        usage: emptyMonthlyUsage(),
        capabilities: getCapabilitiesForUser(null),
        authenticated: true,
      });
    }

    return NextResponse.json({ users: merged, provider: "supabase-postgres" });
  } catch {
    return NextResponse.json({ users: localUsers, provider: "local-auth-store" });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const action = String(body?.action || "login");

    // --------------------------------------------------------
    // LOGOUT
    // --------------------------------------------------------
    if (action === "logout") {
      const res = NextResponse.json({ ok: true, authenticated: false });
      return clearSessionCookie(res);
    }

    // --------------------------------------------------------
    // OAUTH SESSION EXCHANGE (Verifies real Supabase JWT server-side)
    // --------------------------------------------------------
    if (action === "oauth_session") {
      const accessToken = String(body?.accessToken || "").trim();
      const supabaseUrl =
        process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
      const anonKey =
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
        process.env.SUPABASE_ANON_KEY;

      if (!accessToken || !supabaseUrl || !anonKey) {
        return NextResponse.json(
          { error: "Missing OAuth access token or Supabase config." },
          { status: 400 }
        );
      }

      const verifyRes = await fetch(`${supabaseUrl}/auth/v1/user`, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          apikey: anonKey,
        },
      }).catch(() => null);

      if (!verifyRes?.ok) {
        return NextResponse.json(
          { error: "Invalid or expired OAuth session token." },
          { status: 401 }
        );
      }

      const sbUser = (await verifyRes.json()) as {
        id?: string;
        email?: string;
        created_at?: string;
        user_metadata?: Record<string, unknown>;
        app_metadata?: Record<string, unknown>;
      };

      const rawEmail = sbUser?.email;
      if (!rawEmail || !sbUser?.id) {
        return NextResponse.json(
          { error: "Google account did not return an email address." },
          { status: 400 }
        );
      }

      const cleanEmail = rawEmail.trim().toLowerCase();
      const fullName = String(
        sbUser.user_metadata?.full_name ||
          sbUser.user_metadata?.name ||
          cleanEmail.split("@")[0]
      );
      const existing = getUserByEmail(cleanEmail);
      const appMeta = sbUser.app_metadata || {};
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
        email: cleanEmail,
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
        createdAt: existing?.createdAt || sbUser.created_at || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });

      await syncUserMetadataToSupabase(record);

      const res = NextResponse.json({
        ok: true,
        redirectTo: record.onboardingComplete ? "/dashboard" : "/onboarding",
        user: toPublicUserDto(record),
      });
      return attachSessionCookie(res, record);
    }

    // --------------------------------------------------------
    // ADMIN PLAN OVERRIDE (Admin cookie required)
    // --------------------------------------------------------
    if (action === "admin_update_plan") {
      if (!verifyAdminRequest(req)) {
        return NextResponse.json(
          { error: "Admin authorization required." },
          { status: 401 }
        );
      }
      const targetEmail = String(body?.email || "").trim().toLowerCase();
      const targetPlan: PlanTier =
        body?.plan === "agency" || body?.plan === "pro" || body?.plan === "starter"
          ? body.plan
          : "starter";
      const existing = getUserByEmail(targetEmail);
      if (!existing) {
        return NextResponse.json(
          { error: "User account not found." },
          { status: 404 }
        );
      }
      const updated = upsertUserRecord({
        ...existing,
        plan: targetPlan,
        trialSource: targetPlan === "starter" ? null : existing.trialSource,
        trialEndsAt: targetPlan === "starter" ? null : existing.trialEndsAt,
      });
      await syncUserMetadataToSupabase(updated);
      return NextResponse.json({ ok: true, user: toPublicUserDto(updated) });
    }

    // --------------------------------------------------------
    // VERIFY EMAIL (Token or 6-digit code)
    // --------------------------------------------------------
    if (action === "verify_email") {
      const token = String(body?.token || "").trim();
      const rawEmail = String(body?.email || "").trim().toLowerCase();
      const code = String(body?.code || "").trim();

      let verifiedEmail: string | null = null;
      if (token) {
        verifiedEmail = verifyEmailVerificationToken(token);
      } else if (rawEmail && code && verifyEmailVerificationCode(rawEmail, code)) {
        verifiedEmail = rawEmail;
      }

      if (!verifiedEmail) {
        return NextResponse.json(
          { error: "Invalid or expired verification code/link. Request a new one below." },
          { status: 400 }
        );
      }

      let record = getUserByEmail(verifiedEmail);
      const supabase = getServerSupabaseAdmin();
      if (!record && supabase) {
        const { data: profileRow } = await supabase
          .from("profiles")
          .select("*")
          .eq("email", verifiedEmail)
          .maybeSingle();
        if (profileRow?.id) {
          record = upsertUserRecord({
            id: String(profileRow.id),
            email: verifiedEmail,
            name: String(profileRow.full_name || verifiedEmail.split("@")[0]),
            passwordHash: "",
            role: profileRow.role === "admin" ? "admin" : "user",
            plan: "starter",
            emailVerified: true,
            emailVerificationBypassUntil: null,
            onboardingComplete: false,
            usage: emptyMonthlyUsage(),
            createdAt: String(profileRow.created_at || new Date().toISOString()),
            updatedAt: new Date().toISOString(),
          });
        }
      }

      if (!record) {
        return NextResponse.json(
          { error: "Account not found for this email address." },
          { status: 404 }
        );
      }

      const updated = upsertUserRecord({
        ...record,
        emailVerified: true,
        emailVerificationBypassUntil: null,
      });

      if (supabase && updated.id) {
        await supabase.auth.admin
          .updateUserById(updated.id, { email_confirm: true })
          .catch(() => {});
      }
      await syncUserMetadataToSupabase(updated);

      const res = NextResponse.json({
        ok: true,
        redirectTo: updated.onboardingComplete ? "/dashboard" : "/onboarding",
        user: toPublicUserDto(updated),
      });
      return attachSessionCookie(res, updated);
    }

    // --------------------------------------------------------
    // RESEND VERIFICATION EMAIL
    // --------------------------------------------------------
    if (action === "resend_verification") {
      const targetEmail = String(body?.email || "").trim().toLowerCase();
      if (!targetEmail || !targetEmail.includes("@")) {
        return NextResponse.json(
          { error: "Please enter a valid email address." },
          { status: 400 }
        );
      }
      const record = getUserByEmail(targetEmail);
      const code = generateEmailVerificationCode(targetEmail);
      const token = createEmailVerificationToken(targetEmail);
      const origin = req.nextUrl.origin;
      const verifyUrl = `${origin}/verify-email?token=${encodeURIComponent(token)}&email=${encodeURIComponent(targetEmail)}`;

      await sendVerificationEmail({
        to: targetEmail,
        name: record?.name || targetEmail.split("@")[0],
        code,
        verifyUrl,
        ownerId: record?.id,
      });

      return NextResponse.json({
        ok: true,
        message: "A fresh 6-digit verification code and confirmation link were sent.",
      });
    }

    // --------------------------------------------------------
    // APPLY FLIPPA / PARTNER EVAL CODE TO BYPASS VERIFICATION
    // --------------------------------------------------------
    if (action === "apply_eval_bypass") {
      const targetEmail = String(body?.email || "").trim().toLowerCase();
      const evalCode = String(body?.evalCode || "").trim();
      const grant = validateEvaluationCode(evalCode);
      if (!grant) {
        return NextResponse.json(
          { error: "Invalid evaluation code. Double-check the code from our Flippa listing." },
          { status: 400 }
        );
      }
      const record = getUserByEmail(targetEmail);
      if (!record) {
        return NextResponse.json(
          { error: "Account not found for that email address. Please sign up first." },
          { status: 404 }
        );
      }
      const trialEndsAt = new Date(
        Date.now() + grant.durationDays * 24 * 60 * 60 * 1000
      ).toISOString();

      const updated = upsertUserRecord({
        ...record,
        plan: grant.plan,
        trialCode: grant.code,
        trialSource: grant.trialSource,
        trialEndsAt,
        emailVerificationBypassUntil: trialEndsAt,
      });

      const supabase = getServerSupabaseAdmin();
      if (supabase && updated.id) {
        await supabase.auth.admin
          .updateUserById(updated.id, { email_confirm: true })
          .catch(() => {});
      }
      await syncUserMetadataToSupabase(updated);

      const res = NextResponse.json({
        ok: true,
        redirectTo: updated.onboardingComplete ? "/dashboard" : "/onboarding",
        user: toPublicUserDto(updated),
      });
      return attachSessionCookie(res, updated);
    }

    // --------------------------------------------------------
    // FORGOT PASSWORD (Send Resend reset link)
    // --------------------------------------------------------
    if (action === "forgot_password") {
      const targetEmail = String(body?.email || "").trim().toLowerCase();
      if (!targetEmail || !targetEmail.includes("@")) {
        return NextResponse.json(
          { error: "Please enter a valid email address." },
          { status: 400 }
        );
      }

      let record = getUserByEmail(targetEmail);
      if (!record) {
        const supabase = getServerSupabaseAdmin();
        if (supabase) {
          const { data: profileRow } = await supabase
            .from("profiles")
            .select("id, full_name")
            .eq("email", targetEmail)
            .maybeSingle();
          if (profileRow?.id) {
            record = {
              id: String(profileRow.id),
              email: targetEmail,
              name: String(profileRow.full_name || targetEmail.split("@")[0]),
              passwordHash: "",
              role: "user",
              plan: "starter",
              emailVerified: true,
              onboardingComplete: true,
              usage: emptyMonthlyUsage(),
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            };
          }
        }
      }

      if (record) {
        const token = createPasswordResetToken(targetEmail);
        const resetUrl = `${req.nextUrl.origin}/login?reset_token=${encodeURIComponent(token)}`;
        await sendPasswordResetEmail({
          to: targetEmail,
          name: record.name,
          resetUrl,
          ownerId: record.id,
        }).catch(() => {});
      }

      return NextResponse.json({
        ok: true,
        message: "If an account exists for that email, a password reset link has been sent.",
      });
    }

    // --------------------------------------------------------
    // RESET PASSWORD
    // --------------------------------------------------------
    if (action === "reset_password") {
      const token = String(body?.token || "").trim();
      const newPassword = String(body?.password || "");
      const verifiedEmail = verifyPasswordResetToken(token);
      if (!verifiedEmail) {
        return NextResponse.json(
          { error: "Invalid or expired password reset link." },
          { status: 400 }
        );
      }
      if (newPassword.length < 8) {
        return NextResponse.json(
          { error: "Password must be at least 8 characters long." },
          { status: 400 }
        );
      }

      let record = getUserByEmail(verifiedEmail);
      const supabase = getServerSupabaseAdmin();
      if (!record && supabase) {
        const { data: profileRow } = await supabase
          .from("profiles")
          .select("*")
          .eq("email", verifiedEmail)
          .maybeSingle();
        if (profileRow?.id) {
          record = upsertUserRecord({
            id: String(profileRow.id),
            email: verifiedEmail,
            name: String(profileRow.full_name || verifiedEmail.split("@")[0]),
            passwordHash: "",
            role: profileRow.role === "admin" ? "admin" : "user",
            plan: "starter",
            emailVerified: true,
            onboardingComplete: true,
            usage: emptyMonthlyUsage(),
            createdAt: String(profileRow.created_at || new Date().toISOString()),
            updatedAt: new Date().toISOString(),
          });
        }
      }

      if (!record) {
        return NextResponse.json({ error: "Account not found." }, { status: 404 });
      }

      const updated = upsertUserRecord({
        ...record,
        passwordHash: hashPassword(newPassword),
        emailVerified: true,
      });

      if (supabase && updated.id) {
        await supabase.auth.admin
          .updateUserById(updated.id, { password: newPassword, email_confirm: true })
          .catch(() => {});
      }

      return NextResponse.json({ ok: true });
    }

    const email = String(body?.email || "").trim().toLowerCase();
    const password = String(body?.password || "");
    const name = String(body?.name || "").trim();

    if (!email || !email.includes("@")) {
      return NextResponse.json(
        { error: "Please enter a valid work email address." },
        { status: 400 }
      );
    }

    if (password.length < 8) {
      return NextResponse.json(
        { error: "Password must be at least 8 characters long." },
        { status: 400 }
      );
    }

    const supabase = getServerSupabaseAdmin();

    // --------------------------------------------------------
    // SIGNUP (Strictly creates Starter account -> /onboarding)
    // --------------------------------------------------------
    if (action === "signup") {
      const cleanName =
        name ||
        email.split("@")[0].replace(/[^a-zA-Z0-9]/g, " ") ||
        "Seospace Member";

      const evalCode = String(body?.evalCode || "").trim();
      const evalGrant = evalCode ? validateEvaluationCode(evalCode) : null;
      if (evalCode && !evalGrant) {
        return NextResponse.json(
          {
            error:
              "Invalid evaluation code. Double-check the code from our Flippa listing or leave it blank.",
          },
          { status: 400 }
        );
      }

      const existingLocal = getUserByEmail(email);
      if (existingLocal) {
        return NextResponse.json(
          { error: "An account with this email already exists. Please sign in." },
          { status: 409 }
        );
      }

      const trialEndsAt = evalGrant
        ? new Date(
            Date.now() + evalGrant.durationDays * 24 * 60 * 60 * 1000
          ).toISOString()
        : null;

      let userId: string = crypto.randomUUID();
      if (supabase) {
        const { data: existingProfile } = await supabase
          .from("profiles")
          .select("id")
          .eq("email", email)
          .maybeSingle();

        if (existingProfile?.id) {
          return NextResponse.json(
            { error: "An account with this email already exists. Please sign in." },
            { status: 409 }
          );
        }

        const { data: createdAuth, error: createErr } =
          await supabase.auth.admin.createUser({
            email,
            password,
            email_confirm: Boolean(evalGrant),
            user_metadata: { full_name: cleanName },
            app_metadata: {
              plan: evalGrant ? evalGrant.plan : "starter",
              onboardingComplete: false,
            },
          });

        if (createErr) {
          if (createErr.message?.toLowerCase().includes("already")) {
            return NextResponse.json(
              { error: "An account with this email already exists. Please sign in." },
              { status: 409 }
            );
          }
        } else if (createdAuth?.user?.id) {
          userId = createdAuth.user.id;
        }
      }

      const newUser = upsertUserRecord({
        id: userId,
        email,
        name: cleanName,
        passwordHash: hashPassword(password),
        role: "user",
        plan: evalGrant ? evalGrant.plan : "starter",
        emailVerified: false,
        emailVerificationBypassUntil: trialEndsAt,
        trialCode: evalGrant ? evalGrant.code : null,
        trialSource: evalGrant ? evalGrant.trialSource : null,
        trialEndsAt,
        onboardingComplete: false,
        usage: emptyMonthlyUsage(),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });

      await syncUserMetadataToSupabase(newUser);

      if (evalGrant) {
        const res = NextResponse.json({
          ok: true,
          trialBypassGranted: true,
          redirectTo: "/onboarding",
          user: toPublicUserDto(newUser),
        });
        return attachSessionCookie(res, newUser);
      }

      const code = generateEmailVerificationCode(email);
      const token = createEmailVerificationToken(email);
      const verifyUrl = `${req.nextUrl.origin}/verify-email?token=${encodeURIComponent(token)}&email=${encodeURIComponent(email)}`;
      await sendVerificationEmail({
        to: email,
        name: cleanName,
        code,
        verifyUrl,
        ownerId: userId,
      }).catch(() => {});

      return NextResponse.json({
        ok: true,
        requiresVerification: true,
        email,
        redirectTo: `/verify-email?email=${encodeURIComponent(email)}`,
      });
    }

    // --------------------------------------------------------
    // LOGIN (Strict password verification)
    // --------------------------------------------------------
    if (action === "login") {
      let localUser = getUserByEmail(email);
      let passwordVerified = false;

      if (localUser && localUser.passwordHash) {
        passwordVerified = verifyPassword(password, localUser.passwordHash);
      }

      // If not verified locally (e.g., serverless cold start or existing Supabase Auth user), verify via Supabase Auth
      if (!passwordVerified && supabase) {
        const supabaseUrl =
          process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
        const anonKey =
          process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
          process.env.SUPABASE_ANON_KEY;

        if (supabaseUrl && anonKey) {
          const authRes = await fetch(
            `${supabaseUrl}/auth/v1/token?grant_type=password`,
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                apikey: anonKey,
              },
              body: JSON.stringify({ email, password }),
            }
          ).catch(() => null);

          if (authRes?.ok) {
            const authData = await authRes.json();
            if (authData?.user?.id) {
              passwordVerified = true;
              const sbUser = authData.user;
              const appMeta = (sbUser.app_metadata || {}) as Record<string, unknown>;
              const { data: profileRow } = await supabase
                .from("profiles")
                .select("*")
                .eq("email", email)
                .maybeSingle();

              const rawPlan = String(
                appMeta.plan || profileRow?.plan || "starter"
              ).toLowerCase();
              const resolvedPlan: PlanTier = rawPlan.includes("agency")
                ? "agency"
                : rawPlan.includes("pro")
                ? "pro"
                : "starter";

              localUser = upsertUserRecord({
                id: String(sbUser.id),
                email,
                name: String(
                  profileRow?.full_name ||
                    sbUser.user_metadata?.full_name ||
                    email.split("@")[0]
                ),
                passwordHash: hashPassword(password),
                role: profileRow?.role === "admin" ? "admin" : "user",
                plan: resolvedPlan,
                emailVerified: true,
                onboardingComplete:
                  typeof appMeta.onboardingComplete === "boolean"
                    ? appMeta.onboardingComplete
                    : Boolean(localUser?.onboardingComplete),
                heardFrom: (appMeta.heardFrom as string) || localUser?.heardFrom,
                trialCode: (appMeta.trialCode as string) || localUser?.trialCode,
                trialSource: (appMeta.trialSource as string) || localUser?.trialSource,
                trialEndsAt: (appMeta.trialEndsAt as string) || localUser?.trialEndsAt,
                usage: localUser?.usage || emptyMonthlyUsage(),
                createdAt:
                  localUser?.createdAt ||
                  String(sbUser.created_at || new Date().toISOString()),
                updatedAt: new Date().toISOString(),
              });
            }
          }
        }
      }

      if (!passwordVerified || !localUser) {
        return NextResponse.json(
          { error: "Invalid email or password." },
          { status: 401 }
        );
      }

      if (isEmailVerificationRequired(localUser)) {
        return NextResponse.json(
          {
            error:
              "Please verify your email address to sign in (or enter a Flippa evaluation code on the verification page).",
            requiresVerification: true,
            email,
          },
          { status: 403 }
        );
      }

      const res = NextResponse.json({
        ok: true,
        redirectTo: localUser.onboardingComplete ? "/dashboard" : "/onboarding",
        user: toPublicUserDto(localUser),
      });
      return attachSessionCookie(res, localUser);
    }

    return NextResponse.json(
      { error: "Unsupported authentication action." },
      { status: 400 }
    );
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Authentication failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// Keep unused reference guard clean
void getBrowserSupabaseClient;
