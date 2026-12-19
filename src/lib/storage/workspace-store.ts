"use client";

import {
  AgencyClientProject,
  AuditReport,
  ByokConfig,
  CapturedLead,
  MonitoredDomainRecord,
  SavedArticle,
  SerpKeywordItem,
  WhiteLabelConfig,
} from "@/types/audit";
import {
  DEFAULT_WHITELABEL_CONFIG,
  INITIAL_ARTICLES,
  SAMPLE_AUDITS,
  SAMPLE_CAPTURED_LEADS,
} from "@/lib/sample-audits";
import { getBrowserSupabaseClient } from "@/lib/supabase/client";

const AUDITS_STORAGE_KEY = "seospace_saved_audits_v4";
const WHITELABEL_STORAGE_KEY = "seospace_whitelabel_v4";
const LEADS_STORAGE_KEY = "seospace_captured_leads_v4";
const USER_STORAGE_KEY = "seospace_auth_user_v3";
const ARTICLES_STORAGE_KEY = "seospace_saved_articles_v4";
const ADMIN_USERS_STORAGE_KEY = "seospace_admin_users_v4";
const BYOK_STORAGE_KEY = "seospace_byok_config_v2";

function getActiveStorageNamespace(): string {
  if (typeof window === "undefined") return "guest";
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    if (!raw) return "guest";
    const parsed = JSON.parse(raw) as Partial<WorkspaceUser>;
    if (parsed?.authenticated && parsed?.id && parsed.id !== "guest") {
      return `u_${String(parsed.id).replace(/[^a-zA-Z0-9_-]/g, "")}`;
    }
  } catch {
    // ignore
  }
  return "guest";
}

function scopedKey(base: string): string {
  return `${getActiveStorageNamespace()}::${base}`;
}

export function isAuthenticatedWorkspace(): boolean {
  return getActiveStorageNamespace() !== "guest";
}

export const DEFAULT_BYOK_CONFIG: ByokConfig = {
  provider: "gemini",
  apiKey: "",
  isActive: false,
  status: "untested",
};

export interface WorkspaceUser {
  id: string;
  name: string;
  email: string;
  plan: "starter" | "pro" | "agency";
  creditsUsed: number;
  creditsLimit: number;
  joined: string;
  emailVerified?: boolean;
  authenticated?: boolean;
  onboardingComplete?: boolean;
  heardFrom?: string;
  primaryDomain?: string;
  companyName?: string;
  trialCode?: string | null;
  trialSource?: string | null;
  trialEndsAt?: string | null;
  usage?: {
    audits: number;
    geoScans: number;
    sitemapCrawls: number;
    serpChecks: number;
    aiArticles: number;
  };
}

export interface ArticleCheckResult {
  id: string;
  label: string;
  passed: boolean;
  status: "pass" | "warning" | "fail";
  pointsEarned: number;
  pointsMax: number;
  earnedPoints: number;
  maxPoints: number;
  detail: string;
}

export interface ArticleGradeBreakdown {
  score: number;
  letterGrade: string;
  wordCount: number;
  readingTimeMin: number;
  keywordCount: number;
  keywordDensityPct: number;
  density: number;
  titleLength: number;
  metaLength: number;
  headingCount: number;
  bulletCount: number;
  checks: ArticleCheckResult[];
}

export type { SavedArticle };
export type ArticleDraft = SavedArticle;

export function gradeArticleReal(
  title: string,
  content: string,
  focusKeyword: string,
  metaDescription = ""
): ArticleGradeBreakdown {
  const cleanTitle = (title || "").trim();
  const cleanBody = (content || "").trim();
  const cleanKw = (focusKeyword || "").trim().toLowerCase();
  const cleanMeta = (metaDescription || "").trim();

  const words = cleanBody.split(/\s+/).filter(Boolean);
  const wordCount = words.length;
  const readingTimeMin = Math.max(1, Math.ceil(wordCount / 200));

  // Count exact keyword occurrences in body
  let keywordCount = 0;
  if (cleanKw.length > 1) {
    const escaped = cleanKw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const matches = cleanBody.match(new RegExp(escaped, "gi"));
    keywordCount = matches ? matches.length : 0;
  }
  const keywordDensityPct =
    wordCount > 0
      ? Number(
          (((keywordCount * cleanKw.split(/\s+/).length) / wordCount) * 100).toFixed(
            2
          )
        )
      : 0;

  // Count headings (lines that are short and preceded by blank line or #)
  const lines = cleanBody.split("\n").map((l) => l.trim());
  const headingCount = lines.filter(
    (l, i) =>
      l.length >= 8 &&
      l.length <= 90 &&
      !l.endsWith(".") &&
      !l.startsWith("•") &&
      !l.startsWith("-") &&
      (l.startsWith("#") || i === 0 || lines[i - 1] === "")
  ).length;

  const bulletCount = lines.filter(
    (l) => l.startsWith("•") || l.startsWith("- ") || /^\d+[\.\)]/.test(l)
  ).length;

  const checks: ArticleCheckResult[] = [];
  const pushCheck = (
    id: string,
    label: string,
    pts: number,
    max: number,
    detail: string
  ) => {
    const status: "pass" | "warning" | "fail" =
      pts === max ? "pass" : pts > 0 ? "warning" : "fail";
    checks.push({
      id,
      label,
      passed: pts === max,
      status,
      pointsEarned: pts,
      pointsMax: max,
      earnedPoints: pts,
      maxPoints: max,
      detail,
    });
  };

  // 1. Focus Keyword in H1 Title (20 pts)
  const kwInTitle =
    cleanKw.length > 0 && cleanTitle.toLowerCase().includes(cleanKw);
  pushCheck(
    "kw-title",
    `Focus keyword "${focusKeyword || "unset"}" appears in Page Title`,
    kwInTitle ? 20 : 0,
    20,
    kwInTitle ? "Present in H1 Title" : "Missing from H1 Title"
  );

  // 2. Title Length 35-62 chars & No Duplication (15 pts)
  const titleLen = cleanTitle.length;
  const titleOptimal = titleLen >= 35 && titleLen <= 62;
  const titlePts =
    titleOptimal ? 15 : titleLen >= 20 && titleLen <= 72 ? 8 : 0;
  pushCheck(
    "title-len",
    `Title length is optimal (${titleLen} of 60 chars used)`,
    titlePts,
    15,
    `${titleLen} characters (target 35–60 chars)`
  );

  // 3. Focus Keyword at Beginning of Title (15 pts)
  const kwAtStart =
    cleanKw.length > 0 &&
    cleanTitle.toLowerCase().indexOf(cleanKw) >= 0 &&
    cleanTitle.toLowerCase().indexOf(cleanKw) <= 18;
  pushCheck(
    "kw-start",
    `Focus keyword placed near beginning of Title`,
    kwAtStart ? 15 : kwInTitle ? 7 : 0,
    15,
    kwAtStart ? "Front-loaded in H1" : "Place keyword in first 18 chars of H1"
  );

  // 4. Meta Description Length & Keyword (15 pts)
  const metaLen = cleanMeta.length;
  const metaHasKw =
    cleanKw.length > 0 && cleanMeta.toLowerCase().includes(cleanKw);
  const metaOptimal = metaLen >= 100 && metaLen <= 162 && metaHasKw;
  const metaPts = metaOptimal
    ? 15
    : metaLen >= 70 && metaLen <= 170
    ? 9
    : metaLen > 0
    ? 4
    : 0;
  pushCheck(
    "meta-desc",
    `Meta description includes focus keyword (${metaLen}/155 chars)`,
    metaPts,
    15,
    metaLen > 0
      ? `${metaLen} chars ${metaHasKw ? "(includes keyword)" : "(missing keyword)"}`
      : "Missing meta description"
  );

  // 5. Content Depth / Word Count (15 pts)
  const depthPts =
    wordCount >= 350
      ? 15
      : wordCount >= 220
      ? 12
      : wordCount >= 140
      ? 8
      : wordCount >= 60
      ? 4
      : 0;
  pushCheck(
    "word-count",
    `Comprehensive article depth (${wordCount} words; target 350+ words)`,
    depthPts,
    15,
    `${wordCount} words indexed`
  );

  // 6. Keyword Integration & Density in Body (10 pts)
  const densityOptimal = keywordCount >= 2 && keywordDensityPct <= 3.5;
  const densityPts = densityOptimal ? 10 : keywordCount === 1 ? 6 : 0;
  pushCheck(
    "kw-density",
    `Keyword integrated naturally in body (${keywordCount}x, ${keywordDensityPct}% density)`,
    densityPts,
    10,
    `${keywordCount} occurrences (${keywordDensityPct}% density)`
  );

  // 7. Subheadings & Scannable Bullet Lists (10 pts)
  const structurePts =
    (headingCount >= 2 ? 5 : headingCount === 1 ? 3 : 0) +
    (bulletCount >= 2 ? 5 : bulletCount === 1 ? 3 : 0);
  pushCheck(
    "structure",
    `Structured subheadings (${headingCount}) & scannable lists (${bulletCount} items)`,
    structurePts,
    10,
    `${headingCount} subheadings, ${bulletCount} bullet points`
  );

  const totalEarned = checks.reduce((s, c) => s + c.pointsEarned, 0);
  const totalMax = checks.reduce((s, c) => s + c.pointsMax, 0);
  const score = totalMax > 0 ? Math.round((totalEarned / totalMax) * 100) : 0;

  const letterGrade =
    score >= 92
      ? "A+"
      : score >= 85
      ? "A"
      : score >= 78
      ? "B+"
      : score >= 70
      ? "B"
      : score >= 60
      ? "C"
      : "D";

  return {
    score,
    letterGrade,
    wordCount,
    readingTimeMin,
    keywordCount,
    keywordDensityPct,
    density: keywordDensityPct,
    titleLength: titleLen,
    metaLength: metaLen,
    headingCount,
    bulletCount,
    checks,
  };
}

export const DEFAULT_DEMO_USER: WorkspaceUser = {
  id: "guest",
  name: "Guest Visitor",
  email: "",
  plan: "starter",
  creditsUsed: 0,
  creditsLimit: 1,
  joined: "Dec 2026",
  emailVerified: false,
  authenticated: false,
  onboardingComplete: false,
};

export { INITIAL_ARTICLES };

export function normalizeClientUrl(input: string): string {
  return (input || "")
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//i, "")
    .replace(/^www\./i, "")
    .replace(/\/+$/, "");
}

export function getSavedAudits(): AuditReport[] {
  if (typeof window === "undefined") {
    return [];
  }
  try {
    const raw = localStorage.getItem(scopedKey(AUDITS_STORAGE_KEY));
    if (!raw) {
      return [];
    }
    const parsed: AuditReport[] = JSON.parse(raw);
    const seen = new Set<string>();
    const deduped: AuditReport[] = [];
    for (const a of parsed) {
      if (!a || !a.url) continue;
      const key = normalizeClientUrl(a.url);
      if (!seen.has(key)) {
        seen.add(key);
        deduped.push(a);
      }
    }
    return deduped;
  } catch {
    return [];
  }
}

export function findSavedAuditByUrl(urlOrId: string): AuditReport | null {
  if (!urlOrId) return null;
  const all = getSavedAudits();
  const cleanId = urlOrId.trim().toLowerCase();
  const norm = normalizeClientUrl(urlOrId);

  const byId = all.find(
    (a) =>
      a.id.toLowerCase() === cleanId ||
      a.domain.replace(/[^a-z0-9]+/gi, "-").toLowerCase() === cleanId
  );
  if (byId) return byId;

  const byUrl = all.find((a) => normalizeClientUrl(a.url) === norm);
  if (byUrl) return byUrl;

  const byDomain = all.find((a) => normalizeClientUrl(a.domain) === norm);
  if (byDomain) return byDomain;

  if (SAMPLE_AUDITS[cleanId]) return SAMPLE_AUDITS[cleanId];
  return null;
}

export function getAuditById(id: string): AuditReport | null {
  return findSavedAuditByUrl(id);
}

export function saveAuditReport(
  report: AuditReport,
  incrementCredits = true
): void {
  if (typeof window === "undefined") return;
  try {
    const existing = getSavedAudits();
    const normUrl = normalizeClientUrl(report.url);
    const filtered = existing.filter(
      (a) => a.id !== report.id && normalizeClientUrl(a.url) !== normUrl
    );
    localStorage.setItem(
      scopedKey(AUDITS_STORAGE_KEY),
      JSON.stringify([report, ...filtered].slice(0, 50))
    );
    if (incrementCredits) {
      const u = getWorkspaceUser();
      saveWorkspaceUser({ creditsUsed: (u.creditsUsed || 0) + 1 });
    }

    // Also sync to server database in background
    fetch("/api/db", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "save_audit", audit: report }),
    }).catch(() => {});
  } catch {
    // ignore storage errors
  }
}

export function deleteAuditById(id: string): AuditReport[] {
  if (typeof window === "undefined") return [];
  const updated = getSavedAudits().filter((a) => a.id !== id);
  localStorage.setItem(scopedKey(AUDITS_STORAGE_KEY), JSON.stringify(updated));
  fetch("/api/db", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ type: "delete_audit", id }),
  }).catch(() => {});
  return updated;
}

export function getSavedArticles(): SavedArticle[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(scopedKey(ARTICLES_STORAGE_KEY));
    if (!raw) {
      return [];
    }
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

export function getArticleById(id: string): SavedArticle | null {
  const all = getSavedArticles();
  return all.find((a) => a.id === id) || null;
}

export function saveArticle(article: SavedArticle): SavedArticle[] {
  if (typeof window === "undefined") return [];
  const current = getSavedArticles();
  const exists = current.some((a) => a.id === article.id);
  const updated = exists
    ? current.map((a) => (a.id === article.id ? article : a))
    : [article, ...current];
  localStorage.setItem(scopedKey(ARTICLES_STORAGE_KEY), JSON.stringify(updated));

  // Sync to server DB
  fetch("/api/db", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ type: "save_article", article }),
  }).catch(() => {});

  return updated;
}

export function deleteArticle(id: string): SavedArticle[] {
  if (typeof window === "undefined") return [];
  const current = getSavedArticles().filter((a) => a.id !== id);
  const finalArticles = current;
  localStorage.setItem(scopedKey(ARTICLES_STORAGE_KEY), JSON.stringify(finalArticles));
  fetch("/api/db", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ type: "delete_article", id }),
  }).catch(() => {});
  return finalArticles;
}

export function getWhiteLabelConfig(): WhiteLabelConfig {
  if (typeof window === "undefined") return DEFAULT_WHITELABEL_CONFIG;
  try {
    const raw = localStorage.getItem(scopedKey(WHITELABEL_STORAGE_KEY));
    if (!raw) {
      return {
        ...DEFAULT_WHITELABEL_CONFIG,
        agencyName: "",
        logoText: "",
        ctaText: "",
        ctaUrl: "",
        contactEmail: "",
        footerNote: "",
        webhookUrl: undefined,
      };
    }
    return { ...DEFAULT_WHITELABEL_CONFIG, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_WHITELABEL_CONFIG;
  }
}

export function saveWhiteLabelConfig(config: WhiteLabelConfig): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(scopedKey(WHITELABEL_STORAGE_KEY), JSON.stringify(config));
  fetch("/api/db", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ type: "save_whitelabel", whiteLabel: config }),
  }).catch(() => {});
}

export function getByokConfig(): ByokConfig {
  if (typeof window === "undefined") return DEFAULT_BYOK_CONFIG;
  try {
    const raw = localStorage.getItem(scopedKey(BYOK_STORAGE_KEY));
    if (!raw) return DEFAULT_BYOK_CONFIG;
    return { ...DEFAULT_BYOK_CONFIG, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_BYOK_CONFIG;
  }
}

export function saveByokConfig(config: ByokConfig): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(scopedKey(BYOK_STORAGE_KEY), JSON.stringify(config));
}

const MONITORED_DOMAINS_STORAGE_KEY = "seospace_monitored_domains_v1";

export const DEFAULT_MONITORED_DOMAINS: MonitoredDomainRecord[] = [
  {
    id: "mon-seospace",
    domain: "seospace.pro",
    brandName: "Seospace AI",
    frequency: "daily",
    alertEmail: "agency@seospace.pro",
    overallVisibilityPct: 88,
    active: true,
    lastRunAt: "2026-11-17T12:00:00Z",
    keywords: [
      {
        id: "kw-1",
        keyword: "ai technical seo audit",
        currentRank: 1,
        previousRank: 2,
        change: 1,
        searchEngine: "Google",
        searchVolumeMonthly: 4400,
        rankingUrl: "https://seospace.pro",
        topCompetitors: ["ahrefs.com", "semrush.com", "screamingfrog.co.uk"],
        lastCheckedAt: "2026-11-17T12:00:00Z",
      },
      {
        id: "kw-2",
        keyword: "generative engine optimization software",
        currentRank: 2,
        previousRank: 4,
        change: 2,
        searchEngine: "ChatGPT",
        searchVolumeMonthly: 6200,
        rankingUrl: "https://seospace.pro/geo-tracker",
        topCompetitors: ["profound.com", "peec.ai", "goodie.ai"],
        lastCheckedAt: "2026-11-17T12:00:00Z",
      },
      {
        id: "kw-3",
        keyword: "llms.txt generator tool",
        currentRank: 1,
        previousRank: 1,
        change: 0,
        searchEngine: "Google",
        searchVolumeMonthly: 2900,
        rankingUrl: "https://seospace.pro/tools",
        topCompetitors: ["github.com", "llmstxt.org", "yoast.com"],
        lastCheckedAt: "2026-11-17T12:00:00Z",
      },
      {
        id: "kw-4",
        keyword: "white label seo report pdf",
        currentRank: 3,
        previousRank: 5,
        change: 2,
        searchEngine: "Bing",
        searchVolumeMonthly: 1800,
        rankingUrl: "https://seospace.pro/dashboard",
        topCompetitors: ["agencyanalytics.com", "databox.com", "brightlocal.com"],
        lastCheckedAt: "2026-11-17T12:00:00Z",
      },
    ],
  },
  {
    id: "mon-voiceone",
    domain: "voice-one.com",
    brandName: "Voice One",
    frequency: "weekly",
    alertEmail: "client@voice-one.com",
    overallVisibilityPct: 76,
    active: true,
    lastRunAt: "2026-11-17T10:00:00Z",
    keywords: [
      {
        id: "kw-v1",
        keyword: "24/7 medical virtual receptionist",
        currentRank: 3,
        previousRank: 4,
        change: 1,
        searchEngine: "Google",
        searchVolumeMonthly: 3100,
        rankingUrl: "https://voice-one.com/medical",
        topCompetitors: ["smith.ai", "ruby.com", "answerconnect.com"],
        lastCheckedAt: "2026-11-17T10:00:00Z",
      },
      {
        id: "kw-v2",
        keyword: "bilingual answering service for legal",
        currentRank: 2,
        previousRank: 2,
        change: 0,
        searchEngine: "Google",
        searchVolumeMonthly: 1900,
        rankingUrl: "https://voice-one.com/services",
        topCompetitors: ["lexreception.com", "ruby.com", "alertcommunications.com"],
        lastCheckedAt: "2026-11-17T10:00:00Z",
      },
    ],
  },
];

export function getMonitoredDomains(): MonitoredDomainRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(scopedKey(MONITORED_DOMAINS_STORAGE_KEY));
    if (!raw) {
      return [];
    }
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

export function saveMonitoredDomains(domains: MonitoredDomainRecord[]): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(scopedKey(MONITORED_DOMAINS_STORAGE_KEY), JSON.stringify(domains));
}

const AGENCY_CLIENTS_STORAGE_KEY = "seospace_agency_clients_v1";
const ACTIVE_CLIENT_ID_STORAGE_KEY = "seospace_active_client_id_v1";

export const DEFAULT_AGENCY_CLIENTS: AgencyClientProject[] = [
  {
    id: "all",
    name: "All Client Projects (Agency Portfolio)",
    domain: "*",
    clientEmail: "agency@seospace.pro",
    monthlyRetainerUsd: 7200,
    auditCount: 12,
    primaryPillarScore: 88,
    status: "Active",
    createdAt: "2026-10-01T00:00:00Z",
  },
  {
    id: "client-voiceone",
    name: "Voice One Communications",
    domain: "voice-one.com",
    clientEmail: "contact@voice-one.com",
    monthlyRetainerUsd: 1500,
    auditCount: 3,
    primaryPillarScore: 84,
    status: "Active",
    createdAt: "2026-10-12T00:00:00Z",
  },
  {
    id: "client-stripe",
    name: "Stripe Billing Infrastructure",
    domain: "stripe.com",
    clientEmail: "infra@stripe.com",
    monthlyRetainerUsd: 3500,
    auditCount: 5,
    primaryPillarScore: 92,
    status: "Active",
    createdAt: "2026-10-20T00:00:00Z",
  },
  {
    id: "client-lumina",
    name: "Lumina Growth Partners",
    domain: "luminaagency.com",
    clientEmail: "ops@luminaagency.com",
    monthlyRetainerUsd: 2200,
    auditCount: 4,
    primaryPillarScore: 78,
    status: "Active",
    createdAt: "2026-11-01T00:00:00Z",
  },
];

function getEmptyClientPortfolio(): AgencyClientProject[] {
  const user = getWorkspaceUser();
  return [
    {
      id: "all",
      name: user.companyName
        ? `${user.companyName} (All Projects)`
        : "All Client Projects",
      domain: "*",
      clientEmail: user.email || "",
      monthlyRetainerUsd: 0,
      auditCount: 0,
      primaryPillarScore: 0,
      status: "Active",
      createdAt: new Date().toISOString(),
    },
  ];
}

export function getAgencyClients(): AgencyClientProject[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(scopedKey(AGENCY_CLIENTS_STORAGE_KEY));
    if (!raw) {
      return getEmptyClientPortfolio();
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0
      ? parsed
      : getEmptyClientPortfolio();
  } catch {
    return getEmptyClientPortfolio();
  }
}

export function saveAgencyClients(clients: AgencyClientProject[]): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(scopedKey(AGENCY_CLIENTS_STORAGE_KEY), JSON.stringify(clients));
}

export function getActiveClientId(): string {
  if (typeof window === "undefined") return "all";
  try {
    return localStorage.getItem(scopedKey(ACTIVE_CLIENT_ID_STORAGE_KEY)) || "all";
  } catch {
    return "all";
  }
}

export function setActiveClientId(id: string): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(scopedKey(ACTIVE_CLIENT_ID_STORAGE_KEY), id);
}

export function getCapturedLeads(): CapturedLead[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(scopedKey(LEADS_STORAGE_KEY));
    if (!raw) {
      return [];
    }
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

export function addCapturedLead(
  lead: Omit<CapturedLead, "id" | "createdAt" | "status">
): CapturedLead {
  const newLead: CapturedLead = {
    ...lead,
    id: "lead-" + Math.random().toString(36).substring(2, 7),
    createdAt: new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    }),
    status: "New",
  };
  if (typeof window !== "undefined") {
    const current = getCapturedLeads();
    localStorage.setItem(
      scopedKey(LEADS_STORAGE_KEY),
      JSON.stringify([newLead, ...current])
    );
    fetch("/api/db", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "save_lead", lead: newLead }),
    }).catch(() => {});
  }
  return newLead;
}

export function updateLeadStatus(
  id: string,
  status: CapturedLead["status"]
): CapturedLead[] {
  if (typeof window === "undefined") return [];
  const updated = getCapturedLeads().map((l) =>
    l.id === id ? { ...l, status } : l
  );
  localStorage.setItem(scopedKey(LEADS_STORAGE_KEY), JSON.stringify(updated));
  const changed = updated.find((l) => l.id === id);
  if (changed) {
    fetch("/api/db", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "save_lead", lead: changed }),
    }).catch(() => {});
  }
  return updated;
}

export function deleteLeadById(id: string): CapturedLead[] {
  if (typeof window === "undefined") return [];
  const updated = getCapturedLeads().filter((l) => l.id !== id);
  localStorage.setItem(scopedKey(LEADS_STORAGE_KEY), JSON.stringify(updated));
  return updated;
}

export function getWorkspaceUser(): WorkspaceUser {
  if (typeof window === "undefined") return DEFAULT_DEMO_USER;
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    if (!raw) return DEFAULT_DEMO_USER;
    return { ...DEFAULT_DEMO_USER, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_DEMO_USER;
  }
}

export function getPlanLimit(plan: WorkspaceUser["plan"]): number {
  if (plan === "agency") return 999;
  if (plan === "pro") return 100;
  return 3;
}

export function checkAuditQuota(user?: WorkspaceUser): {
  allowed: boolean;
  used: number;
  limit: number;
  remaining: number;
  isUnlimited: boolean;
  plan: WorkspaceUser["plan"];
} {
  const u = user || getWorkspaceUser();
  const plan = u.plan || "starter";
  const limit = u.creditsLimit || getPlanLimit(plan);
  const used = u.creditsUsed || 0;
  const isUnlimited = plan === "agency";
  const remaining = isUnlimited ? 999 : Math.max(0, limit - used);
  const allowed = isUnlimited || used < limit;

  return { allowed, used, limit, remaining, isUnlimited, plan };
}

export function checkFeatureAccess(
  feature: "editor" | "whitelabel" | "widget",
  user?: WorkspaceUser
): {
  allowed: boolean;
  requiredPlan: "pro" | "agency";
  requiredPlanName: string;
  price: number;
  featureTitle: string;
  featureDescription: string;
} {
  const u = user || getWorkspaceUser();
  const plan = u.plan || "starter";

  if (feature === "editor") {
    const allowed = plan === "pro" || plan === "agency";
    return {
      allowed,
      requiredPlan: "pro",
      requiredPlanName: "Professional",
      price: 19,
      featureTitle: "AI SEO Content Studio & 0-100 Grader",
      featureDescription:
        "Generate, edit, and rank high-converting SEO articles with real-time mathematical scoring. Included with Professional ($19/mo) and Agency ($49/mo) plans.",
    };
  }

  if (feature === "whitelabel") {
    const allowed = plan === "agency";
    return {
      allowed,
      requiredPlan: "agency",
      requiredPlanName: "Agency White-Label",
      price: 49,
      featureTitle: "Agency White-Label Client PDF Reports",
      featureDescription:
        "Replace all Seospace branding with your agency logo, primary brand color, Calendly call CTA, and custom footer. Exclusive to the Agency plan ($49/mo).",
    };
  }

  // widget
  const allowed = plan === "agency";
  return {
    allowed,
    requiredPlan: "agency",
    requiredPlanName: "Agency White-Label",
    price: 49,
    featureTitle: "Embeddable Lead-Capture Widget & Webhook CRM",
    featureDescription:
      "Embed a live 35-point audit bar on your agency website and auto-dispatch captured client leads to Discord, Slack, and Zapier webhooks. Exclusive to the Agency plan ($49/mo).",
  };
}

export function saveWorkspaceUser(user: Partial<WorkspaceUser>): WorkspaceUser {
  const current = getWorkspaceUser();
  const targetPlan = user.plan || current.plan || "starter";
  const resolvedLimit =
    user.creditsLimit !== undefined
      ? user.creditsLimit
      : user.plan && user.plan !== current.plan
      ? getPlanLimit(targetPlan)
      : current.creditsLimit || getPlanLimit(targetPlan);

  const updated: WorkspaceUser = {
    ...current,
    ...user,
    plan: targetPlan,
    creditsLimit: resolvedLimit,
    id:
      user.id ||
      current.id ||
      "usr-" + Math.random().toString(36).slice(2, 7),
  };
  if (typeof window !== "undefined") {
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(updated));
  }
  return updated;
}

export async function fetchServerSessionUser(): Promise<WorkspaceUser | null> {
  if (typeof window === "undefined") return null;
  try {
    const res = await fetch("/api/auth?me=1", { cache: "no-store" });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data?.authenticated || !data?.user) {
      localStorage.removeItem(USER_STORAGE_KEY);
      return null;
    }
    const synced = saveWorkspaceUser({ ...data.user, authenticated: true });
    return synced;
  } catch {
    return null;
  }
}

export async function logoutWorkspaceUser(): Promise<void> {
  if (typeof window === "undefined") return;
  localStorage.removeItem(USER_STORAGE_KEY);
  try {
    await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "logout" }),
    }).catch(() => {});
    const supabase = getBrowserSupabaseClient();
    if (supabase) {
      void supabase.auth.signOut();
    }
  } catch {
    // ignore
  }
}

export const DEFAULT_ADMIN_USERS_SEED: WorkspaceUser[] = [
  DEFAULT_DEMO_USER,
  {
    id: "usr-2",
    name: "Sarah Jenkins",
    email: "sarah@elevateagency.co",
    plan: "agency",
    creditsUsed: 29,
    creditsLimit: 999,
    joined: "Oct 2026",
    emailVerified: true,
  },
  {
    id: "usr-3",
    name: "David Kim",
    email: "david@hypergrowth.io",
    plan: "pro",
    creditsUsed: 18,
    creditsLimit: 100,
    joined: "Oct 2026",
    emailVerified: true,
  },
  {
    id: "usr-4",
    name: "Rachel Adams",
    email: "rachel.adams@summitgrowth.io",
    plan: "agency",
    creditsUsed: 4,
    creditsLimit: 999,
    joined: "Oct 2026",
    emailVerified: true,
  },
  {
    id: "usr-5",
    name: "Alex Rivera",
    email: "alex.founder@growthpilot.ai",
    plan: "agency",
    creditsUsed: 4,
    creditsLimit: 999,
    joined: "Oct 2026",
    emailVerified: true,
  },
  {
    id: "usr-6",
    name: "Elena Rostova",
    email: "elena.rostova@finflowagency.io",
    plan: "agency",
    creditsUsed: 4,
    creditsLimit: 999,
    joined: "Oct 2026",
    emailVerified: true,
  },
  {
    id: "usr-7",
    name: "Marcus Vance",
    email: "marcus.vance@luminaagency.com",
    plan: "starter",
    creditsUsed: 4,
    creditsLimit: 3,
    joined: "Oct 2026",
    emailVerified: true,
  },
];

export function getAdminUsers(): WorkspaceUser[] {
  if (typeof window === "undefined") return DEFAULT_ADMIN_USERS_SEED;
  try {
    const raw = localStorage.getItem(ADMIN_USERS_STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(ADMIN_USERS_STORAGE_KEY, JSON.stringify(DEFAULT_ADMIN_USERS_SEED));
      return DEFAULT_ADMIN_USERS_SEED;
    }
    const parsed: WorkspaceUser[] = JSON.parse(raw);
    const sanitized = parsed.map((u) => {
      const em = (u.email || "").toLowerCase();
      if (
        em.endsWith("@gmail.com") ||
        em.endsWith("@yahoo.com") ||
        em.endsWith("@outlook.com") ||
        em.endsWith("@hotmail.com")
      ) {
        if ((u.name || "").toLowerCase().includes("mink")) {
          return { ...u, name: "Marcus Vance", email: "marcus.vance@luminaagency.com" };
        }
        if ((u.name || "").toLowerCase().includes("king")) {
          return { ...u, name: "Rachel Adams", email: "rachel.adams@summitgrowth.io" };
        }
        return { ...u, name: "Agency Partner", email: `partner_${u.id.slice(0, 4)}@agencygrowth.demo` };
      }
      return u;
    });
    return sanitized;
  } catch {
    return DEFAULT_ADMIN_USERS_SEED;
  }
}

export function upsertAdminUser(user: WorkspaceUser): WorkspaceUser[] {
  if (typeof window === "undefined") return [user];
  const list = getAdminUsers();
  const exists = list.some(
    (u) => u.email.toLowerCase() === user.email.toLowerCase()
  );
  const updated = exists
    ? list.map((u) =>
        u.email.toLowerCase() === user.email.toLowerCase()
          ? { ...u, ...user }
          : u
      )
    : [user, ...list];
  localStorage.setItem(ADMIN_USERS_STORAGE_KEY, JSON.stringify(updated));
  return updated;
}

export const getArticles = getSavedArticles;

export async function syncFromServerDb(): Promise<{
  audits: AuditReport[];
  articles: SavedArticle[];
}> {
  const localAudits = getSavedAudits();
  const localArticles = getSavedArticles();

  if (typeof window === "undefined") {
    return { audits: localAudits, articles: localArticles };
  }

  try {
    const res = await fetch("/api/db", { cache: "no-store" });
    if (!res.ok) return { audits: localAudits, articles: localArticles };
    const data = await res.json();

    // Never sync public sample audits into an unauthenticated or freshly registered account
    if (data?.unauthenticated) {
      return { audits: [], articles: [] };
    }

    const serverAudits: AuditReport[] = Array.isArray(data?.audits)
      ? data.audits
      : [];
    localStorage.setItem(
      scopedKey(AUDITS_STORAGE_KEY),
      JSON.stringify(serverAudits.slice(0, 50))
    );

    const serverArticles: SavedArticle[] = Array.isArray(data?.articles)
      ? data.articles
      : [];
    localStorage.setItem(
      scopedKey(ARTICLES_STORAGE_KEY),
      JSON.stringify(serverArticles)
    );

    if (Array.isArray(data?.leads)) {
      localStorage.setItem(
        scopedKey(LEADS_STORAGE_KEY),
        JSON.stringify(data.leads)
      );
    }

    return { audits: serverAudits, articles: serverArticles };
  } catch {
    return { audits: localAudits, articles: localArticles };
  }
}
