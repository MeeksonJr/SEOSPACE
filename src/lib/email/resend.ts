import { getServerSupabaseAdmin } from "@/lib/supabase/client";

const RESEND_ENDPOINT = "https://api.resend.com/emails";

export interface SendEmailResult {
  ok: boolean;
  id?: string;
  skipped?: boolean;
  error?: string;
}

function getFromAddress(): string {
  return process.env.RESEND_FROM_EMAIL || "Seospace AI <noreply@seospace.pro>";
}

function escapeHtml(input: string): string {
  return (input || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function wrapEmailLayout(
  title: string,
  bodyHtml: string,
  options?: { brandLabel?: string; hidePoweredBy?: boolean }
): string {
  const brandHtml = options?.brandLabel
    ? `<span style="font-size:18px;font-weight:800;letter-spacing:-0.02em;">${escapeHtml(options.brandLabel)}</span>`
    : `<span style="font-size:18px;font-weight:800;letter-spacing:-0.02em;">seospace<span style="color:#ff4d14;">+</span></span>`;
  const footerHtml = options?.hidePoweredBy
    ? `Prepared by ${escapeHtml(options.brandLabel || "Your Agency")}`
    : `Sent by Seospace AI • <a href="https://seospace.pro" style="color:#ff4d14;text-decoration:none;">seospace.pro</a> • <a href="https://seospace.pro/legal/privacy" style="color:#58544c;">Privacy</a>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:0;background:#efece4;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#141413;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#efece4;padding:24px 16px;">
    <tr>
      <td align="center">
        <div style="width:100%;max-width:680px;margin:0 auto;background:#faf8f3;border:1px solid #d3cec1;border-radius:20px;overflow:hidden;text-align:left;">
          <div style="background:#101011;padding:20px 32px;color:#f3f0e8;">
            ${brandHtml}
          </div>
          <div style="padding:32px;">
            ${bodyHtml}
          </div>
          <div style="padding:16px 32px;border-top:1px solid #d3cec1;font-size:11px;color:#58544c;">
            ${footerHtml}
          </div>
        </div>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export async function sendResendEmail(params: {
  to: string | string[];
  subject: string;
  html: string;
  replyTo?: string;
  ownerId?: string;
  templateType?: string;
  relatedSlug?: string;
}): Promise<SendEmailResult> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return {
      ok: false,
      skipped: true,
      error: "RESEND_API_KEY is not configured.",
    };
  }

  try {
    const recipients = Array.isArray(params.to) ? params.to : [params.to];
    const res = await fetch(RESEND_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: getFromAddress(),
        to: recipients,
        subject: params.subject,
        html: params.html,
        ...(params.replyTo ? { reply_to: params.replyTo } : {}),
      }),
    });

    const data = (await res.json().catch(() => ({}))) as {
      id?: string;
      message?: string;
    };

    if (!res.ok) {
      return {
        ok: false,
        error: data?.message || `Resend returned HTTP ${res.status}`,
      };
    }

    // Non-blocking audit log in Supabase email_logs
    if (params.ownerId) {
      try {
        const supabase = getServerSupabaseAdmin();
        if (supabase) {
          await supabase.from("email_logs").insert({
            id: `eml-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            owner_id: params.ownerId,
            resend_id: data?.id || null,
            to_email: recipients.join(", "),
            subject: params.subject,
            template_type: params.templateType || "transactional",
            related_slug: params.relatedSlug || null,
            status: "sent",
          });
        }
      } catch {
        // non-blocking
      }
    }

    return { ok: true, id: data?.id };
  } catch (err: unknown) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to send email.",
    };
  }
}

export async function sendWelcomeEmail(params: {
  to: string;
  name: string;
  primaryDomain?: string;
  planLabel?: string;
  ownerId?: string;
}): Promise<SendEmailResult> {
  const safeName = escapeHtml(params.name || "there");
  const safeDomain = params.primaryDomain ? escapeHtml(params.primaryDomain) : null;
  const safePlan = escapeHtml(params.planLabel || "Starter (Free)");

  const html = wrapEmailLayout(
    "Welcome to Seospace AI",
    `<h1 style="margin:0 0 12px;font-size:22px;color:#141413;">Welcome to Seospace, ${safeName}!</h1>
     <p style="font-size:14px;line-height:1.6;color:#58544c;margin:0 0 16px;">
       Your private workspace is live on the <strong>${safePlan}</strong> plan${
         safeDomain ? ` and ready to audit <strong>${safeDomain}</strong>` : ""
       }.
     </p>
     <p style="margin:24px 0;">
       <a href="https://seospace.pro/dashboard" style="display:inline-block;background:#ff4d14;color:#141413;font-weight:700;font-size:13px;padding:12px 22px;border-radius:999px;text-decoration:none;">
         Open Your Dashboard →
       </a>
     </p>`
  );

  return sendResendEmail({
    to: params.to,
    subject: "Welcome to Seospace AI — Your workspace is ready",
    html,
    ownerId: params.ownerId,
    templateType: "welcome",
    relatedSlug: params.primaryDomain,
  });
}

export async function sendAuditReportEmail(params: {
  to: string;
  domain: string;
  score: number;
  letterGrade: string;
  reportUrl: string;
  agencyName?: string;
  primaryColor?: string;
  hidePoweredBy?: boolean;
  ownerId?: string;
}): Promise<SendEmailResult> {
  const senderLabel = escapeHtml(params.agencyName || "Seospace AI");
  const safeDomain = escapeHtml(params.domain);
  const safeUrl = escapeHtml(params.reportUrl);
  const btnColor = escapeHtml(params.primaryColor || "#ff4d14");
  const ctaLabel = params.agencyName
    ? "Open Branded Client Portal →"
    : "View Full Interactive Report →";

  const html = wrapEmailLayout(
    `SEO Audit Report: ${params.domain}`,
    `<h1 style="margin:0 0 10px;font-size:22px;color:#141413;">Audit Report for ${safeDomain}</h1>
     <p style="font-size:14px;line-height:1.6;color:#58544c;margin:0 0 16px;">
       Prepared by <strong>${senderLabel}</strong>. Here is your latest 5-pillar technical SEO, CRO, GEO, Accessibility, and DNS score:
     </p>
     <div style="background:#e4e0d5;border:1px solid #d3cec1;border-radius:16px;padding:18px;text-align:center;margin:16px 0;">
       <div style="font-size:36px;font-weight:800;color:#141413;">${Number(params.score)}/100</div>
       <div style="font-size:12px;font-family:monospace;color:#58544c;margin-top:4px;">Grade ${escapeHtml(params.letterGrade)}</div>
     </div>
     <p style="margin:24px 0;">
       <a href="${safeUrl}" style="display:inline-block;background:${btnColor};color:#ffffff;font-weight:700;font-size:13px;padding:12px 22px;border-radius:999px;text-decoration:none;">
         ${ctaLabel}
       </a>
     </p>`,
    {
      brandLabel: params.hidePoweredBy ? params.agencyName : undefined,
      hidePoweredBy: params.hidePoweredBy,
    }
  );

  return sendResendEmail({
    to: params.to,
    subject: `${senderLabel}: ${params.domain} scored ${params.score}/100 (${params.letterGrade})`,
    html,
    ownerId: params.ownerId,
    templateType: "audit_report",
    relatedSlug: params.domain,
  });
}

export async function sendLeadAlertEmail(params: {
  to: string;
  leadName: string;
  leadEmail: string;
  websiteUrl: string;
  auditScore: number;
  ownerId?: string;
}): Promise<SendEmailResult> {
  const html = wrapEmailLayout(
    `New Lead: ${params.websiteUrl}`,
    `<h1 style="margin:0 0 10px;font-size:20px;color:#141413;">New Inbound Audit Lead Captured</h1>
     <table style="width:100%;font-size:13px;border-collapse:collapse;margin:14px 0;">
       <tr><td style="padding:6px 0;color:#58544c;">Name</td><td style="padding:6px 0;font-weight:700;">${escapeHtml(params.leadName)}</td></tr>
       <tr><td style="padding:6px 0;color:#58544c;">Email</td><td style="padding:6px 0;font-weight:700;">${escapeHtml(params.leadEmail)}</td></tr>
       <tr><td style="padding:6px 0;color:#58544c;">Website</td><td style="padding:6px 0;font-weight:700;">${escapeHtml(params.websiteUrl)}</td></tr>
       <tr><td style="padding:6px 0;color:#58544c;">Score</td><td style="padding:6px 0;font-weight:700;">${Number(params.auditScore)}/100</td></tr>
     </table>
     <p style="margin:20px 0;">
       <a href="https://seospace.pro/dashboard?tab=widget" style="display:inline-block;background:#141413;color:#f3f0e8;font-weight:700;font-size:13px;padding:10px 20px;border-radius:999px;text-decoration:none;">
         Open Lead CRM →
       </a>
     </p>`
  );

  return sendResendEmail({
    to: params.to,
    subject: `New Seospace Lead: ${params.leadName} (${params.websiteUrl})`,
    html,
    replyTo: params.leadEmail || undefined,
    ownerId: params.ownerId,
    templateType: "lead_alert",
    relatedSlug: params.websiteUrl,
  });
}

export async function sendVerificationEmail(params: {
  to: string;
  name: string;
  code: string;
  verifyUrl: string;
  ownerId?: string;
}): Promise<SendEmailResult> {
  const safeName = escapeHtml(params.name || "there");
  const safeCode = escapeHtml(params.code);
  const safeUrl = escapeHtml(params.verifyUrl);

  const html = wrapEmailLayout(
    "Verify your Seospace AI email",
    `<h1 style="margin:0 0 12px;font-size:22px;color:#141413;">Confirm your email address, ${safeName}</h1>
     <p style="font-size:14px;line-height:1.6;color:#58544c;margin:0 0 16px;">
       Enter the 6-digit verification code below or click the button to activate your Seospace AI workspace.
     </p>
     <div style="background:#e4e0d5;border:1px solid #d3cec1;border-radius:16px;padding:18px;text-align:center;margin:16px 0;">
       <div style="font-size:11px;font-family:monospace;text-transform:uppercase;letter-spacing:0.12em;color:#58544c;margin-bottom:6px;">Verification Code</div>
       <div style="font-size:32px;font-weight:800;font-family:monospace;letter-spacing:0.22em;color:#141413;">${safeCode}</div>
     </div>
     <p style="margin:24px 0;">
       <a href="${safeUrl}" style="display:inline-block;background:#ff4d14;color:#141413;font-weight:700;font-size:13px;padding:12px 22px;border-radius:999px;text-decoration:none;">
         Verify Email Address →
       </a>
     </p>
     <p style="font-size:12px;color:#58544c;margin:0;">
       This code expires in 30 minutes. If you didn&apos;t create a Seospace account, you can safely ignore this email.
     </p>`
  );

  return sendResendEmail({
    to: params.to,
    subject: `${params.code} is your Seospace AI verification code`,
    html,
    ownerId: params.ownerId,
    templateType: "email_verification",
    relatedSlug: params.to,
  });
}

export async function sendPasswordResetEmail(params: {
  to: string;
  name?: string;
  resetUrl: string;
  ownerId?: string;
}): Promise<SendEmailResult> {
  const safeName = escapeHtml(params.name || "there");
  const safeUrl = escapeHtml(params.resetUrl);

  const html = wrapEmailLayout(
    "Reset your Seospace AI password",
    `<h1 style="margin:0 0 12px;font-size:22px;color:#141413;">Reset your password, ${safeName}</h1>
     <p style="font-size:14px;line-height:1.6;color:#58544c;margin:0 0 16px;">
       We received a request to reset the password for your Seospace AI account. Click the button below to choose a new password.
     </p>
     <p style="margin:24px 0;">
       <a href="${safeUrl}" style="display:inline-block;background:#ff4d14;color:#141413;font-weight:700;font-size:13px;padding:12px 22px;border-radius:999px;text-decoration:none;">
         Reset Password →
       </a>
     </p>
     <p style="font-size:12px;color:#58544c;margin:0;">
       This link is valid for 30 minutes. If you did not request a password reset, you can ignore this message.
     </p>`
  );

  return sendResendEmail({
    to: params.to,
    subject: "Reset your Seospace AI password",
    html,
    ownerId: params.ownerId,
    templateType: "password_reset",
    relatedSlug: params.to,
  });
}

export async function sendWeeklyDigestEmail(params: {
  to: string;
  domain: string;
  agencyName?: string;
  primaryColor?: string;
  latestScore: number;
  previousScore?: number | null;
  letterGrade: string;
  tasksDone: number;
  tasksOpen: number;
  portalUrl: string;
  ownerId?: string;
}): Promise<SendEmailResult> {
  const senderLabel = escapeHtml(params.agencyName || "Seospace AI");
  const safeDomain = escapeHtml(params.domain);
  const safeUrl = escapeHtml(params.portalUrl);
  const btnColor = escapeHtml(params.primaryColor || "#ff4d14");
  const delta =
    typeof params.previousScore === "number"
      ? params.latestScore - params.previousScore
      : null;
  const deltaBadge =
    delta === null
      ? ""
      : delta >= 0
      ? `<span style="display:inline-block;margin-left:8px;padding:3px 10px;border-radius:999px;background:#dcfce7;color:#166534;font-size:11px;font-weight:700;">+${delta} pts</span>`
      : `<span style="display:inline-block;margin-left:8px;padding:3px 10px;border-radius:999px;background:#fee2e2;color:#991b1b;font-size:11px;font-weight:700;">${delta} pts</span>`;

  const html = wrapEmailLayout(
    `SEO Performance Digest: ${params.domain}`,
    `<h1 style="margin:0 0 10px;font-size:22px;color:#141413;">Performance Digest for ${safeDomain}</h1>
     <p style="font-size:14px;line-height:1.6;color:#58544c;margin:0 0 16px;">
       Prepared by <strong>${senderLabel}</strong>. Here is your latest website health snapshot and remediation progress:
     </p>
     <div style="background:#e4e0d5;border:1px solid #d3cec1;border-radius:16px;padding:18px;text-align:center;margin:16px 0;">
       <div style="font-size:36px;font-weight:800;color:#141413;">${Number(params.latestScore)}/100 ${deltaBadge}</div>
       <div style="font-size:12px;font-family:monospace;color:#58544c;margin-top:4px;">Grade ${escapeHtml(params.letterGrade)}</div>
     </div>
     <div style="display:flex;gap:12px;margin:16px 0;font-size:13px;">
       <div style="flex:1;background:#f3f0e8;border:1px solid #d3cec1;border-radius:12px;padding:12px;">
         <div style="font-size:11px;font-family:monospace;color:#58544c;">TASKS COMPLETED</div>
         <div style="font-size:20px;font-weight:800;color:#166534;margin-top:2px;">${Number(params.tasksDone)}</div>
       </div>
       <div style="flex:1;background:#f3f0e8;border:1px solid #d3cec1;border-radius:12px;padding:12px;">
         <div style="font-size:11px;font-family:monospace;color:#58544c;">OPEN ITEMS</div>
         <div style="font-size:20px;font-weight:800;color:#141413;margin-top:2px;">${Number(params.tasksOpen)}</div>
       </div>
     </div>
     <p style="margin:24px 0;">
       <a href="${safeUrl}" style="display:inline-block;background:${btnColor};color:#ffffff;font-weight:700;font-size:13px;padding:12px 22px;border-radius:999px;text-decoration:none;">
         Open Client Portal →
       </a>
     </p>`
  );

  return sendResendEmail({
    to: params.to,
    subject: `${senderLabel}: ${params.domain} Digest — ${params.latestScore}/100 (${params.letterGrade})`,
    html,
    ownerId: params.ownerId,
    templateType: "weekly_digest",
    relatedSlug: params.domain,
  });
}

export async function sendRegressionAlertEmail(params: {
  to: string;
  domain: string;
  agencyName?: string;
  previousScore: number;
  newScore: number;
  dropAmount: number;
  reportUrl: string;
  ownerId?: string;
}): Promise<SendEmailResult> {
  const senderLabel = escapeHtml(params.agencyName || "Seospace AI");
  const safeDomain = escapeHtml(params.domain);
  const safeUrl = escapeHtml(params.reportUrl);

  const html = wrapEmailLayout(
    `Score Drop Alert: ${params.domain}`,
    `<div style="background:#fee2e2;border:1px solid #fca5a5;border-radius:14px;padding:14px 18px;margin-bottom:16px;color:#991b1b;font-size:13px;font-weight:700;">
       ⚠️ Score Regression Detected (-${Number(params.dropAmount)} pts)
     </div>
     <h1 style="margin:0 0 10px;font-size:22px;color:#141413;">${safeDomain} dropped from ${Number(params.previousScore)} to ${Number(params.newScore)}/100</h1>
     <p style="font-size:14px;line-height:1.6;color:#58544c;margin:0 0 16px;">
       ${senderLabel} detected a technical SEO, CRO, GEO, or DNS score drop exceeding your configured alert threshold.
     </p>
     <p style="margin:24px 0;">
       <a href="${safeUrl}" style="display:inline-block;background:#dc2626;color:#ffffff;font-weight:700;font-size:13px;padding:12px 22px;border-radius:999px;text-decoration:none;">
         Inspect Failing Checks →
       </a>
     </p>`
  );

  return sendResendEmail({
    to: params.to,
    subject: `⚠️ Score Drop Alert: ${params.domain} fell -${params.dropAmount} pts (${params.newScore}/100)`,
    html,
    ownerId: params.ownerId,
    templateType: "regression_alert",
    relatedSlug: params.domain,
  });
}

export async function sendTeamInviteEmail(params: {
  to: string;
  inviterName: string;
  agencyName?: string;
  role: string;
  inviteUrl: string;
  ownerId?: string;
}): Promise<SendEmailResult> {
  const senderLabel = escapeHtml(params.agencyName || "Seospace AI");
  const safeInviter = escapeHtml(params.inviterName || "Your teammate");
  const safeRole = escapeHtml(params.role || "strategist");
  const safeUrl = escapeHtml(params.inviteUrl);

  const html = wrapEmailLayout(
    `Invitation to join ${params.agencyName || "Seospace AI"}`,
    `<h1 style="margin:0 0 12px;font-size:22px;color:#141413;">You&apos;re invited to ${senderLabel}</h1>
     <p style="font-size:14px;line-height:1.6;color:#58544c;margin:0 0 16px;">
       <strong>${safeInviter}</strong> invited you to join their Seospace workspace as a <span style="display:inline-block;padding:2px 8px;border-radius:999px;background:#e4e0d5;font-family:monospace;font-size:12px;font-weight:700;color:#141413;">${safeRole}</span>.
     </p>
     <p style="margin:24px 0;">
       <a href="${safeUrl}" style="display:inline-block;background:#ff4d14;color:#ffffff;font-weight:700;font-size:13px;padding:12px 22px;border-radius:999px;text-decoration:none;">
         Accept Workspace Invite →
       </a>
     </p>`
  );

  return sendResendEmail({
    to: params.to,
    subject: `${senderLabel}: ${params.inviterName} invited you to collaborate`,
    html,
    ownerId: params.ownerId,
    templateType: "team_invite",
    relatedSlug: params.to,
  });
}

export async function sendTaskCommentNotificationEmail(params: {
  to: string;
  domain: string;
  taskTitle: string;
  authorName: string;
  commentBody: string;
  approved: boolean;
  reportUrl: string;
  ownerId?: string;
}): Promise<SendEmailResult> {
  const safeDomain = escapeHtml(params.domain);
  const safeTask = escapeHtml(params.taskTitle);
  const safeAuthor = escapeHtml(params.authorName);
  const safeBody = escapeHtml(params.commentBody);
  const safeUrl = escapeHtml(params.reportUrl);

  const badge = params.approved
    ? `<div style="display:inline-block;padding:4px 10px;border-radius:999px;background:#dcfce7;color:#166534;font-size:11px;font-weight:700;margin-bottom:12px;">✓ Client Approved Deliverable</div>`
    : "";

  const html = wrapEmailLayout(
    `Client Feedback on ${params.domain}`,
    `${badge}
     <h1 style="margin:0 0 10px;font-size:20px;color:#141413;">${safeAuthor} commented on ${safeDomain}</h1>
     <p style="font-size:12px;font-family:monospace;color:#58544c;margin:0 0 12px;">
       Task: <strong>${safeTask}</strong>
     </p>
     <div style="background:#e4e0d5;border:1px solid #d3cec1;border-radius:14px;padding:14px;font-size:13px;line-height:1.5;color:#141413;margin-bottom:20px;">
       &ldquo;${safeBody}&rdquo;
     </div>
     <p style="margin:20px 0;">
       <a href="${safeUrl}" style="display:inline-block;background:#141413;color:#f3f0e8;font-weight:700;font-size:13px;padding:10px 20px;border-radius:999px;text-decoration:none;">
         View &amp; Reply on Report →
       </a>
     </p>`
  );

  return sendResendEmail({
    to: params.to,
    subject: `${params.approved ? "✓ Approved: " : "New Client Comment: "}${params.domain} — ${params.authorName}`,
    html,
    ownerId: params.ownerId,
    templateType: "task_comment",
    relatedSlug: params.domain,
  });
}
