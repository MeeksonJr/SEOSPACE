import { NextRequest, NextResponse } from "next/server";
import {
  findAuditInServerDbAsync,
  getUserScopedDb,
  readServerDb,
  readServerDbWithSupabase,
  saveArticleToServerDb,
  saveAuditToServerDb,
  saveComparisonToServerDb,
  saveLeadToServerDb,
  saveWhiteLabelToServerDb,
  upsertArticleToSupabase,
  upsertAuditToSupabase,
  upsertComparisonToSupabase,
  upsertLeadToSupabase,
  upsertWhiteLabelToSupabase,
  writeServerDb,
} from "@/lib/db/server-db";
import { getServerSupabaseAdmin } from "@/lib/supabase/client";
import { checkAndConsumeServerQuota, getSessionFromRequest } from "@/lib/auth/session";
import { SAMPLE_AUDITS } from "@/lib/sample-audits";
import { sendLeadAlertEmail } from "@/lib/email/resend";

export async function GET(req: NextRequest) {
  const session = getSessionFromRequest(req);
  const db = await readServerDbWithSupabase();
  const auditId = req.nextUrl.searchParams.get("auditId");
  const articleId = req.nextUrl.searchParams.get("articleId");

  if (auditId) {
    // Allow public sample audits (e.g. stripe-com) or audits owned by the caller
    const sampleHit = Object.values(SAMPLE_AUDITS).find(
      (a) =>
        a.id === auditId ||
        a.domain.replace(/[^a-z0-9]+/gi, "-").toLowerCase() === auditId
    );
    if (sampleHit) {
      return NextResponse.json({ audit: sampleHit });
    }
    const found =
      (await findAuditInServerDbAsync(auditId)) ||
      db.audits.find(
        (a) =>
          a.id === auditId ||
          a.domain.replace(/[^a-z0-9]+/gi, "-").toLowerCase() === auditId
      );
    if (!found) {
      return NextResponse.json({ audit: null });
    }
    const ownerId = (found as { ownerId?: string }).ownerId;
    if (ownerId && (!session || session.sub !== ownerId)) {
      return NextResponse.json({ error: "Access denied." }, { status: 403 });
    }
    return NextResponse.json({ audit: found });
  }

  if (articleId) {
    if (!session) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    const scoped = getUserScopedDb(session.sub, db);
    const found = scoped.articles.find((a) => a.id === articleId);
    return NextResponse.json({ article: found || null });
  }

  // Never expose captured leads, white-label webhooks, or private workspaces to unauthenticated visitors
  if (!session) {
    return NextResponse.json({
      audits: Object.values(SAMPLE_AUDITS),
      articles: [],
      leads: [],
      comparisons: [],
      whiteLabel: null,
      unauthenticated: true,
    });
  }

  // Strict per-user isolation: return ONLY records belonging to this authenticated user
  const scoped = getUserScopedDb(session.sub, db);

  const sanitizedWhiteLabel = scoped.whiteLabel
    ? {
        ...scoped.whiteLabel,
        webhookUrl: scoped.whiteLabel.webhookUrl
          ? scoped.whiteLabel.webhookUrl.split("/").slice(0, 5).join("/") + "/••••••••"
          : undefined,
      }
    : undefined;

  return NextResponse.json({
    ...scoped,
    whiteLabel: sanitizedWhiteLabel,
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const session = getSessionFromRequest(req);
    const supabase = getServerSupabaseAdmin();

    // Public embeddable lead capture widget can submit leads, but never receives full workspace DB back
    if (body.type === "save_lead" && body.lead) {
      const targetOwnerId = session?.sub || (typeof body.agencyId === "string" ? body.agencyId : undefined);
      const saved = saveLeadToServerDb(body.lead, targetOwnerId);
      await upsertLeadToSupabase(saved);

      const currentDb = readServerDb();
      const ownerWl = targetOwnerId
        ? currentDb.whiteLabelsByOwner?.[targetOwnerId]
        : undefined;
      const webhookUrl = ownerWl?.webhookUrl;

      // Optional non-blocking Resend lead alert email to the agency owner
      if (ownerWl?.contactEmail && ownerWl.contactEmail.includes("@")) {
        void sendLeadAlertEmail({
          to: ownerWl.contactEmail,
          leadName: saved.name || "Website Visitor",
          leadEmail: saved.email || "unknown",
          websiteUrl: saved.websiteUrl || "",
          auditScore: saved.auditScore || 0,
          ownerId: targetOwnerId,
        }).catch(() => {});
      }
      let isAllowedWebhook = false;
      if (webhookUrl && /^https?:\/\//i.test(webhookUrl)) {
        try {
          const parsed = new URL(webhookUrl);
          const host = parsed.hostname.toLowerCase();
          if (
            host !== "localhost" &&
            host !== "127.0.0.1" &&
            host !== "0.0.0.0" &&
            host !== "::1" &&
            !host.endsWith(".local") &&
            !host.endsWith(".internal") &&
            !/^10\./.test(host) &&
            !/^192\.168\./.test(host) &&
            !/^172\.(1[6-9]|2[0-9]|3[0-1])\./.test(host) &&
            !/^169\.254\./.test(host)
          ) {
            isAllowedWebhook = true;
          }
        } catch {
          // ignore
        }
      }
      if (isAllowedWebhook && webhookUrl) {
        const isDiscord = /discord(?:app)?\.com\/api\/webhooks/i.test(webhookUrl);
        const isSlack = /hooks\.slack\.com/i.test(webhookUrl);
        let payload: Record<string, unknown>;
        if (isDiscord) {
          payload = {
            username: "Seospace Lead Engine",
            embeds: [
              {
                title: "🎯 New Inbound Agency Lead Captured!",
                color: 0xff4d14,
                fields: [
                  { name: "Prospect Name", value: saved.name || "Anonymous", inline: true },
                  { name: "Work Email", value: saved.email || "None", inline: true },
                  { name: "Website URL", value: saved.websiteUrl || "None", inline: false },
                  { name: "Score", value: `${saved.auditScore || 0}/100`, inline: true },
                ],
                timestamp: new Date().toISOString(),
              },
            ],
          };
        } else if (isSlack) {
          payload = {
            text: `🎯 *New Inbound Agency Lead Captured!*\n*Prospect:* ${saved.name} (${saved.email})\n*Website:* ${saved.websiteUrl}\n*Score:* ${saved.auditScore}/100`,
          };
        } else {
          payload = {
            event: "lead.created",
            timestamp: new Date().toISOString(),
            lead: saved,
          };
        }
        fetch(webhookUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }).catch(() => {});
      }

      return NextResponse.json({ ok: true, lead: saved });
    }

    // All workspace state mutations require an authenticated session
    if (!session) {
      return NextResponse.json(
        { error: "Authentication required to modify workspace data." },
        { status: 401 }
      );
    }

    if (body.type === "save_whitelabel" && body.whiteLabel) {
      const gate = checkAndConsumeServerQuota(req, "whiteLabel", { consume: false });
      if (!gate.allowed) {
        return NextResponse.json({ error: gate.error, code: gate.code }, { status: gate.status });
      }
      const rawSlug = String(body.whiteLabel.agencySlug || body.whiteLabel.agencyName || "agency")
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 60);
      const saved = saveWhiteLabelToServerDb(
        { ...body.whiteLabel, agencySlug: rawSlug || "agency" },
        session.sub
      );
      await upsertWhiteLabelToSupabase(saved, session.sub);
      return NextResponse.json({
        ok: true,
        whiteLabel: saved,
        db: getUserScopedDb(session.sub, readServerDb()),
      });
    }

    if (body.type === "save_audit" && body.audit) {
      const saved = saveAuditToServerDb(body.audit, session.sub);
      await upsertAuditToSupabase(saved);
      return NextResponse.json({
        ok: true,
        audit: saved,
        db: getUserScopedDb(session.sub, readServerDb()),
      });
    }

    if (body.type === "save_article" && body.article) {
      const saved = saveArticleToServerDb(body.article, session.sub);
      await upsertArticleToSupabase(saved);
      return NextResponse.json({
        ok: true,
        article: saved,
        db: getUserScopedDb(session.sub, readServerDb()),
      });
    }

    if (body.type === "save_comparison" && body.comparison) {
      const saved = saveComparisonToServerDb(body.comparison, session.sub);
      await upsertComparisonToSupabase(saved);
      return NextResponse.json({
        ok: true,
        comparison: saved,
        db: getUserScopedDb(session.sub, readServerDb()),
      });
    }

    if (body.type === "delete_audit" && body.id) {
      const db = readServerDb();
      const target = db.audits.find((a) => a.id === body.id);
      if (target && target.ownerId && target.ownerId !== session.sub) {
        return NextResponse.json({ error: "Access denied." }, { status: 403 });
      }
      db.audits = db.audits.filter(
        (a) => !(a.id === body.id && a.ownerId === session.sub)
      );
      writeServerDb(db);
      if (supabase && target?.ownerId === session.sub) {
        await supabase.from("audits").delete().eq("id", body.id);
      }
      return NextResponse.json({ ok: true, db: getUserScopedDb(session.sub, db) });
    }

    if (body.type === "delete_article" && body.id) {
      const db = readServerDb();
      const target = db.articles.find((a) => a.id === body.id);
      if (target && target.ownerId && target.ownerId !== session.sub) {
        return NextResponse.json({ error: "Access denied." }, { status: 403 });
      }
      db.articles = db.articles.filter(
        (a) => !(a.id === body.id && a.ownerId === session.sub)
      );
      writeServerDb(db);
      if (supabase && target?.ownerId === session.sub) {
        await supabase.from("articles").delete().eq("id", body.id);
      }
      return NextResponse.json({ ok: true, db: getUserScopedDb(session.sub, db) });
    }

    return NextResponse.json({ error: "Invalid operation" }, { status: 400 });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Database write failed";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
