import crypto from "crypto";

function getStateSecret(): string {
  return (
    process.env.SESSION_SECRET ||
    process.env.SUPABASE_JWT_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    "seospace-google-oauth-state"
  );
}

export function signOAuthState(ownerId: string): string {
  const payload = Buffer.from(
    JSON.stringify({ sub: ownerId, exp: Date.now() + 15 * 60 * 1000 }),
    "utf8"
  ).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getStateSecret())
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

export function verifyOAuthState(state: string): string | null {
  if (!state || !state.includes(".")) return null;
  const [payload, sig] = state.split(".");
  if (!payload || !sig) return null;
  try {
    const expected = crypto
      .createHmac("sha256", getStateSecret())
      .update(payload)
      .digest("base64url");
    if (sig.length !== expected.length) return null;
    if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
      return null;
    }
    const decoded = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    ) as { sub?: string; exp?: number };
    if (!decoded.sub || (decoded.exp && Date.now() > decoded.exp)) return null;
    return decoded.sub;
  } catch {
    return null;
  }
}
