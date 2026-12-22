import crypto from "crypto";
import fs from "fs";
import os from "os";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { getServerSupabaseAdmin } from "@/lib/supabase/client";

export type PlanTier = "starter" | "pro" | "agency";
export type QuotaFeature =
  | "audits"
  | "geoScans"
  | "sitemapCrawls"
  | "serpChecks"
  | "aiArticles"
  | "docxExport"
  | "whiteLabel"
  | "widgetCrm"
  | "byok";

export interface MonthlyUsage {
  monthKey: string;
  audits: number;
  geoScans: number;
  sitemapCrawls: number;
  serpChecks: number;
  aiArticles: number;
}

export interface PlanCapabilities {
  audits: number;
  geoScans: number;
  sitemapCrawls: number;
  sitemapMaxUrls: number;
  serpChecks: number;
  aiArticles: number;
  docxExport: boolean;
  whiteLabel: boolean;
  widgetCrm: boolean;
  byok: boolean;
}

export interface StoredUserRecord {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  role: "user" | "admin";
  plan: PlanTier;
  emailVerified: boolean;
  onboardingComplete: boolean;
  heardFrom?: string;
  primaryDomain?: string;
  companyName?: string;
  userRoleType?: "founder" | "agency" | "consultant";
  trialCode?: string | null;
  trialSource?: string | null;
  trialEndsAt?: string | null;
  emailVerificationBypassUntil?: string | null;
  usage: MonthlyUsage;
  createdAt: string;
  updatedAt: string;
}

export interface SessionPayload {
  sub: string;
  email: string;
  name: string;
  role: "user" | "admin";
  plan: PlanTier;
  emailVerified: boolean;
  onboardingComplete: boolean;
  trialSource?: string | null;
  trialEndsAt?: string | null;
  emailVerificationBypassUntil?: string | null;
  exp: number;
}

export const SESSION_COOKIE_NAME = "sp_session";
export const ADMIN_COOKIE_NAME = "sp_admin";
export const ANON_COOKIE_NAME = "sp_anon";

const LOCAL_USERS_FILE = path.join(process.cwd(), ".data", "seospace-users.json");
const TMP_USERS_FILE = path.join(os.tmpdir(), "seospace-users.json");

interface AuthDiskStore {
  users: Record<string, StoredUserRecord>;
  anonAudits: Record<string, { count: number; date: string }>;
}

declare global {
  // eslint-disable-next-line no-var
  var __SEOSPACE_AUTH_STORE__: AuthDiskStore | undefined;
}

function getSigningSecret(): string {
  return (
    process.env.SESSION_SECRET ||
    process.env.SUPABASE_JWT_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    "seospace-dev-hmac-secret-set-SESSION_SECRET-in-prod"
  );
}

export function getAdminPasskeySecret(): string {
  return (
    process.env.ADMIN_PASSKEY ||
    process.env.SEOSPACE_ADMIN_PASSKEY ||
    "SP-OPS-2026-PRIVATE"
  );
}

export function currentMonthKey(): string {
  const now = new Date();
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function emptyMonthlyUsage(): MonthlyUsage {
  return {
    monthKey: currentMonthKey(),
    audits: 0,
    geoScans: 0,
    sitemapCrawls: 0,
    serpChecks: 0,
    aiArticles: 0,
  };
}

function ensureFreshMonthlyUsage(usage?: MonthlyUsage): MonthlyUsage {
  const mk = currentMonthKey();
  if (!usage || usage.monthKey !== mk) {
    return emptyMonthlyUsage();
  }
  return usage;
}

// ---------------------------------------------------------------------------
// Password Hashing (Node crypto scrypt + constant-time verify)
// ---------------------------------------------------------------------------
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  if (!storedHash || !storedHash.includes(":")) return false;
  const [salt, expectedHex] = storedHash.split(":");
  if (!salt || !expectedHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHex, "hex");
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// HMAC-SHA256 Signed Cookies
// ---------------------------------------------------------------------------
function signPayload(payloadObj: object): string {
  const encoded = Buffer.from(JSON.stringify(payloadObj), "utf8").toString(
    "base64url"
  );
  const sig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

function verifySignedToken<T>(token: string | undefined): T | null {
  if (!token || !token.includes(".")) return null;
  const [encoded, sig] = token.split(".");
  if (!encoded || !sig) return null;
  try {
    const expectedSig = crypto
      .createHmac("sha256", getSigningSecret())
      .update(encoded)
      .digest("base64url");
    const sigBuf = Buffer.from(sig, "utf8");
    const expectedBuf = Buffer.from(expectedSig, "utf8");
    if (sigBuf.length !== expectedBuf.length) return null;
    if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

    const decoded = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as T & { exp?: number };
    if (decoded.exp && Date.now() > decoded.exp) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export function createSessionCookieToken(user: StoredUserRecord): string {
  const effectivePlan = resolveEffectivePlan(user);
  const payload: SessionPayload = {
    sub: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    plan: effectivePlan,
    emailVerified: user.emailVerified,
    onboardingComplete: user.onboardingComplete,
    trialSource: user.trialSource || null,
    trialEndsAt: user.trialEndsAt || null,
    emailVerificationBypassUntil: user.emailVerificationBypassUntil || null,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7, // 7 days
  };
  return signPayload(payload);
}

export function attachSessionCookie(
  res: NextResponse,
  user: StoredUserRecord
): NextResponse {
  const token = createSessionCookieToken(user);
  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  return res;
}

export function clearSessionCookie(res: NextResponse): NextResponse {
  res.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return res;
}

export function createAdminCookieToken(): string {
  return signPayload({
    admin: true,
    exp: Date.now() + 1000 * 60 * 60 * 4, // 4 hours
  });
}

export function attachAdminCookie(res: NextResponse): NextResponse {
  res.cookies.set(ADMIN_COOKIE_NAME, createAdminCookieToken(), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 4,
  });
  return res;
}

export function clearAdminCookie(res: NextResponse): NextResponse {
  res.cookies.set(ADMIN_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return res;
}

export function verifyAdminRequest(req: NextRequest): boolean {
  const adminToken = req.cookies.get(ADMIN_COOKIE_NAME)?.value;
  const adminDecoded = verifySignedToken<{ admin?: boolean }>(adminToken);
  if (adminDecoded?.admin === true) return true;

  const session = getSessionFromRequest(req);
  if (session?.role === "admin") return true;

  return false;
}

// ---------------------------------------------------------------------------
// Persistent Hybrid User Registry (Mem + Disk + Supabase Auth Sync)
// ---------------------------------------------------------------------------
function readAuthStore(): AuthDiskStore {
  if (globalThis.__SEOSPACE_AUTH_STORE__) {
    return globalThis.__SEOSPACE_AUTH_STORE__;
  }

  for (const file of [TMP_USERS_FILE, LOCAL_USERS_FILE]) {
    try {
      if (fs.existsSync(file)) {
        const raw = fs.readFileSync(file, "utf8");
        const parsed = JSON.parse(raw) as AuthDiskStore;
        if (parsed && parsed.users) {
          globalThis.__SEOSPACE_AUTH_STORE__ = parsed;
          return parsed;
        }
      }
    } catch {
      // continue
    }
  }

  const fresh: AuthDiskStore = { users: {}, anonAudits: {} };
  globalThis.__SEOSPACE_AUTH_STORE__ = fresh;
  return fresh;
}

function writeAuthStore(store: AuthDiskStore): void {
  globalThis.__SEOSPACE_AUTH_STORE__ = store;
  const json = JSON.stringify(store, null, 2);
  try {
    fs.writeFileSync(TMP_USERS_FILE, json, "utf8");
  } catch {
    // ignore
  }
  try {
    if (!process.env.VERCEL) {
      const dir = path.dirname(LOCAL_USERS_FILE);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(LOCAL_USERS_FILE, json, "utf8");
    }
  } catch {
    // ignore
  }
}

export function getUserByEmail(email: string): StoredUserRecord | null {
  const clean = email.trim().toLowerCase();
  const store = readAuthStore();
  return store.users[clean] || null;
}

export function listRegisteredUsers(): StoredUserRecord[] {
  const store = readAuthStore();
  return Object.values(store.users).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export function upsertUserRecord(record: StoredUserRecord): StoredUserRecord {
  const clean = record.email.trim().toLowerCase();
  const store = readAuthStore();
  const next: StoredUserRecord = {
    ...record,
    email: clean,
    usage: ensureFreshMonthlyUsage(record.usage),
    updatedAt: new Date().toISOString(),
  };
  store.users[clean] = next;
  writeAuthStore(store);
  return next;
}

export async function syncUserMetadataToSupabase(
  user: StoredUserRecord
): Promise<void> {
  const supabase = getServerSupabaseAdmin();
  if (!supabase) return;

  try {
    const effectivePlan = resolveEffectivePlan(user);
    const caps = getCapabilitiesForUser(user);
    await supabase
      .from("profiles")
      .upsert(
        {
          id: user.id,
          email: user.email,
          full_name: user.name,
          company_name: user.companyName || `${user.name} Workspace`,
          role: effectivePlan === "agency" ? "agency" : user.role,
          plan:
            effectivePlan === "agency"
              ? "Agency White-Label ($49/mo)"
              : effectivePlan === "pro"
              ? "Pro Growth ($19/mo)"
              : "Starter Audit (Free)",
          monthly_audit_quota: caps.audits,
          audits_used_this_month: user.usage.audits,
          email_verified: user.emailVerified,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "email" }
      );

    await supabase.auth.admin
      .updateUserById(user.id, {
        app_metadata: {
          plan: user.plan,
          onboardingComplete: user.onboardingComplete,
          heardFrom: user.heardFrom || null,
          trialCode: user.trialCode || null,
          trialSource: user.trialSource || null,
          trialEndsAt: user.trialEndsAt || null,
        },
      })
      .catch(() => {});
  } catch {
    // Non-fatal sync error
  }
}

// ---------------------------------------------------------------------------
// Resolve Session & Active Plan / Trial
// ---------------------------------------------------------------------------
export function getSessionFromRequest(req: NextRequest): SessionPayload | null {
  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  const decoded = verifySignedToken<SessionPayload>(token);
  if (!decoded || !decoded.email) return null;

  // Hydrate latest server record if present so plan/onboarding updates reflect immediately
  const latest = getUserByEmail(decoded.email);
  if (latest) {
    return {
      ...decoded,
      sub: latest.id,
      name: latest.name,
      role: latest.role,
      plan: resolveEffectivePlan(latest),
      emailVerified: latest.emailVerified,
      onboardingComplete: latest.onboardingComplete,
      trialSource: latest.trialSource || null,
      trialEndsAt: latest.trialEndsAt || null,
    };
  }
  return decoded;
}

export function resolveEffectivePlan(user: StoredUserRecord): PlanTier {
  if (user.trialEndsAt) {
    const expired = Date.now() > new Date(user.trialEndsAt).getTime();
    if (expired && user.trialSource) {
      return "starter";
    }
  }
  return user.plan || "starter";
}

export function getCapabilitiesForUser(
  user?: StoredUserRecord | null
): PlanCapabilities {
  if (!user) {
    return {
      audits: 1,
      geoScans: 0,
      sitemapCrawls: 0,
      sitemapMaxUrls: 0,
      serpChecks: 0,
      aiArticles: 0,
      docxExport: false,
      whiteLabel: false,
      widgetCrm: false,
      byok: false,
    };
  }

  const effective = resolveEffectivePlan(user);
  const isFlippaTrial =
    user.trialSource === "flippa_eval" &&
    user.trialEndsAt &&
    Date.now() <= new Date(user.trialEndsAt).getTime();

  // Flippa buyer evaluation codes unlock full agency toolkit, tightly rate-limited
  if (isFlippaTrial) {
    return {
      audits: 15,
      geoScans: 10,
      sitemapCrawls: 5,
      sitemapMaxUrls: 25,
      serpChecks: 10,
      aiArticles: 5,
      docxExport: true,
      whiteLabel: true,
      widgetCrm: true,
      byok: true,
    };
  }

  if (effective === "agency") {
    return {
      audits: 999,
      geoScans: 999,
      sitemapCrawls: 999,
      sitemapMaxUrls: 50,
      serpChecks: 999,
      aiArticles: 999,
      docxExport: true,
      whiteLabel: true,
      widgetCrm: true,
      byok: true,
    };
  }

  if (effective === "pro") {
    return {
      audits: 100,
      geoScans: 50,
      sitemapCrawls: 20,
      sitemapMaxUrls: 50,
      serpChecks: 50,
      aiArticles: 50,
      docxExport: true,
      whiteLabel: false,
      widgetCrm: false,
      byok: true,
    };
  }

  // Starter ($0 Free Registered Account)
  return {
    audits: 3,
    geoScans: 2,
    sitemapCrawls: 1,
    sitemapMaxUrls: 10,
    serpChecks: 3,
    aiArticles: 1,
    docxExport: false,
    whiteLabel: false,
    widgetCrm: false,
    byok: false,
  };
}

// ---------------------------------------------------------------------------
// Evaluation / Invite Code Validation (For Onboarding Wizard)
// ---------------------------------------------------------------------------
export interface EvalCodeGrant {
  code: string;
  plan: PlanTier;
  trialSource: string;
  durationDays: number;
  label: string;
}

export function validateEvaluationCode(rawCode: string): EvalCodeGrant | null {
  const clean = (rawCode || "").trim().toUpperCase();
  if (!clean) return null;

  const customEnvCodes = (process.env.FLIPPA_EVAL_CODES || "")
    .split(",")
    .map((c) => c.trim().toUpperCase())
    .filter(Boolean);

  const flippaCodes = new Set([
    "FLIPPA-EVAL-2026",
    "FLIPPA350",
    "SEOSPACE-VIP",
    ...customEnvCodes,
  ]);

  if (flippaCodes.has(clean)) {
    return {
      code: clean,
      plan: "agency",
      trialSource: "flippa_eval",
      durationDays: 7,
      label: "Flippa 7-Day Agency Evaluation (15 audits • 10 GEO scans • DOCX/PDF)",
    };
  }

  if (clean === "LAUNCH-PRO-7") {
    return {
      code: clean,
      plan: "pro",
      trialSource: "promo_code",
      durationDays: 7,
      label: "7-Day Pro Trial",
    };
  }

  return null;
}

// ---------------------------------------------------------------------------
// Server-Side Quota & Auth Gate Check + Consumption
// ---------------------------------------------------------------------------
export interface QuotaCheckResult {
  allowed: boolean;
  status: number;
  error?: string;
  code?: "AUTH_REQUIRED" | "QUOTA_EXCEEDED" | "FEATURE_LOCKED";
  session: SessionPayload | null;
  user: StoredUserRecord | null;
  capabilities: PlanCapabilities;
  used: number;
  limit: number;
  anonCookieToSet?: string;
}

export function checkAndConsumeServerQuota(
  req: NextRequest,
  feature: QuotaFeature,
  options?: { allowAnonymousPreview?: boolean; consume?: boolean }
): QuotaCheckResult {
  const consume = options?.consume !== false;
  const session = getSessionFromRequest(req);

  // 1. Unauthenticated request
  if (!session) {
    if (options?.allowAnonymousPreview && feature === "audits") {
      const store = readAuthStore();
      const today = new Date().toISOString().slice(0, 10);
      const ip =
        req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
        req.headers.get("x-real-ip") ||
        "local";
      const anonId =
        req.cookies.get(ANON_COOKIE_NAME)?.value ||
        crypto.createHash("sha256").update(ip).digest("hex").slice(0, 16);

      const rec = store.anonAudits[anonId];
      const usedToday = rec && rec.date === today ? rec.count : 0;

      if (usedToday >= 1) {
        return {
          allowed: false,
          status: 401,
          code: "AUTH_REQUIRED",
          error:
            "Free preview audit limit reached. Create a free Seospace account to run more audits and unlock full fixes.",
          session: null,
          user: null,
          capabilities: getCapabilitiesForUser(null),
          used: usedToday,
          limit: 1,
        };
      }

      if (consume) {
        store.anonAudits[anonId] = { count: usedToday + 1, date: today };
        writeAuthStore(store);
      }

      return {
        allowed: true,
        status: 200,
        session: null,
        user: null,
        capabilities: getCapabilitiesForUser(null),
        used: usedToday + (consume ? 1 : 0),
        limit: 1,
        anonCookieToSet: anonId,
      };
    }

    return {
      allowed: false,
      status: 401,
      code: "AUTH_REQUIRED",
      error: "Authentication required. Please sign in or create an account.",
      session: null,
      user: null,
      capabilities: getCapabilitiesForUser(null),
      used: 0,
      limit: 0,
    };
  }

  // 2. Authenticated user: hydrate or initialize record
  let user = getUserByEmail(session.email);
  if (!user) {
    user = upsertUserRecord({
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

  user.usage = ensureFreshMonthlyUsage(user.usage);
  const caps = getCapabilitiesForUser(user);

  // Boolean feature gates
  if (feature === "docxExport" || feature === "whiteLabel" || feature === "widgetCrm" || feature === "byok") {
    const enabled = caps[feature];
    if (!enabled) {
      return {
        allowed: false,
        status: 403,
        code: "FEATURE_LOCKED",
        error: `This feature requires a ${
          feature === "docxExport" ? "Professional ($19/mo)" : "Agency ($49/mo)"
        } plan or an active evaluation code.`,
        session,
        user,
        capabilities: caps,
        used: 0,
        limit: 0,
      };
    }
    return {
      allowed: true,
      status: 200,
      session,
      user,
      capabilities: caps,
      used: 0,
      limit: 1,
    };
  }

  // Numeric metered features
  const limit = caps[feature];
  const used = user.usage[feature] || 0;

  if (used >= limit) {
    return {
      allowed: false,
      status: 403,
      code: "QUOTA_EXCEEDED",
      error: `Monthly ${feature} limit reached (${used}/${limit}). Upgrade your plan to continue.`,
      session,
      user,
      capabilities: caps,
      used,
      limit,
    };
  }

  if (consume) {
    user.usage[feature] = used + 1;
    upsertUserRecord(user);
    void syncUserMetadataToSupabase(user);
  }

  return {
    allowed: true,
    status: 200,
    session,
    user,
    capabilities: caps,
    used: used + (consume ? 1 : 0),
    limit,
  };
}

// ---------------------------------------------------------------------------
// Stateless HMAC Email Verification & Password Reset Helpers
// ---------------------------------------------------------------------------
export function generateEmailVerificationCode(email: string, bucketOffset = 0): string {
  const bucket = Math.floor(Date.now() / (15 * 60 * 1000)) + bucketOffset;
  const hmac = crypto
    .createHmac("sha256", getSigningSecret())
    .update(`verify-code:${email.trim().toLowerCase()}:${bucket}`)
    .digest();
  const num = hmac.readUInt32BE(0) % 1000000;
  return String(num).padStart(6, "0");
}

export function verifyEmailVerificationCode(email: string, code: string): boolean {
  const cleanCode = code.trim();
  if (!/^\d{6}$/.test(cleanCode)) return false;
  for (const offset of [0, -1]) {
    const expected = generateEmailVerificationCode(email, offset);
    try {
      if (
        crypto.timingSafeEqual(
          Buffer.from(cleanCode, "utf8"),
          Buffer.from(expected, "utf8")
        )
      ) {
        return true;
      }
    } catch {
      // continue
    }
  }
  return false;
}

export function createEmailVerificationToken(email: string): string {
  return signPayload({
    purpose: "verify_email",
    email: email.trim().toLowerCase(),
    exp: Date.now() + 24 * 60 * 60 * 1000,
  });
}

export function verifyEmailVerificationToken(token: string): string | null {
  const decoded = verifySignedToken<{ purpose?: string; email?: string }>(token);
  if (!decoded || decoded.purpose !== "verify_email" || !decoded.email) {
    return null;
  }
  return decoded.email.trim().toLowerCase();
}

export function createPasswordResetToken(email: string): string {
  return signPayload({
    purpose: "reset_password",
    email: email.trim().toLowerCase(),
    exp: Date.now() + 30 * 60 * 1000,
  });
}

export function verifyPasswordResetToken(token: string): string | null {
  const decoded = verifySignedToken<{ purpose?: string; email?: string }>(token);
  if (!decoded || decoded.purpose !== "reset_password" || !decoded.email) {
    return null;
  }
  return decoded.email.trim().toLowerCase();
}

export function isEmailVerificationRequired(
  user: Pick<StoredUserRecord, "emailVerified" | "emailVerificationBypassUntil">
): boolean {
  if (user.emailVerified) return false;
  if (user.emailVerificationBypassUntil) {
    const ts = Date.parse(user.emailVerificationBypassUntil);
    if (Number.isFinite(ts) && ts > Date.now()) {
      return false;
    }
  }
  return true;
}
