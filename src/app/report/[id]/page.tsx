"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  Code2,
  Copy,
  Database,
  Download,
  ExternalLink,
  Eye,
  Globe,
  Loader2,
  Mail,
  Menu,
  PanelLeftOpen,
  Printer,
  RefreshCw,
  Share2,
  Sparkles,
  X,
} from "lucide-react";
import { SeospaceLogo } from "@/components/ui/SeospaceLogo";
import { SegmentedGauge } from "@/components/ui/SegmentedGauge";
import { OpenSiteNavigatorButton } from "@/components/ui/SiteNavigatorDrawer";
import { usePublicTheme, ThemeToggleButton } from "@/components/ui/PublicChrome";
import { PlanUpgradeModal } from "@/components/dashboard/PlanUpgradeModal";
import { WorkspaceSidebar } from "@/components/dashboard/WorkspaceSidebar";
import {
  checkAuditQuota,
  fetchServerSessionUser,
  getAuditById,
  getSavedArticles,
  getWhiteLabelConfig,
  getWorkspaceUser,
  gradeArticleReal,
  logoutWorkspaceUser,
  saveAuditReport,
  SavedArticle,
  syncFromServerDb,
  WorkspaceUser,
} from "@/lib/storage/workspace-store";
import { SAMPLE_AUDITS } from "@/lib/sample-audits";
import { AuditReport, PillarKey, WhiteLabelConfig } from "@/types/audit";

function ReportContent() {
  const { isDark, toggleTheme } = usePublicTheme(false);
  const router = useRouter();
  const params = useParams();
  const searchParams = useSearchParams();
  const reportId = (params?.id as string) || "stripe-com";
  const wlQuery = searchParams.get("whitelabel");
  const agencyQuery = searchParams.get("agency");
  const colorQuery = searchParams.get("color");

  const [report, setReport] = useState<AuditReport>(
    SAMPLE_AUDITS[reportId] || SAMPLE_AUDITS["stripe-com"]
  );
  const [articles, setArticles] = useState<SavedArticle[]>([]);
  const [whiteLabel, setWhiteLabel] = useState<WhiteLabelConfig>(
    getWhiteLabelConfig()
  );
  const [user, setUser] = useState<WorkspaceUser>(() => getWorkspaceUser());
  const [whiteLabelPreview, setWhiteLabelPreview] = useState(() => {
    if (typeof window !== "undefined") {
      const sp = new URLSearchParams(window.location.search);
      if (sp.get("whitelabel") === "1" || sp.get("agency")) return true;
    }
    return getWorkspaceUser().plan === "agency";
  });
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [upgradeReason, setUpgradeReason] = useState<"audit_limit" | "feature_locked">("feature_locked");
  const [filterSeverity, setFilterSeverity] = useState<
    "all" | "critical" | "warning" | "pass"
  >("all");
  const [showAllMetaTags, setShowAllMetaTags] = useState(true);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedIndex, setCopiedIndex] = useState<string | null>(null);
  const [rescanning, setRescanning] = useState(false);
  const [freshlyFetched, setFreshlyFetched] = useState(false);
  const [activePatchTab, setActivePatchTab] = useState<"schema" | "llms" | "robots" | "nextjs">("schema");
  const [copiedPatch, setCopiedPatch] = useState<string | null>(null);
  const [previewLocked, setPreviewLocked] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [emailModalOpen, setEmailModalOpen] = useState(false);
  const [emailRecipient, setEmailRecipient] = useState("");
  const [emailSending, setEmailSending] = useState(false);
  const [emailFeedback, setEmailFeedback] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);
  const [actionTasks, setActionTasks] = useState<
    Array<{
      id: string;
      title: string;
      pillar: string;
      severity: string;
      status: "todo" | "in_progress" | "done";
    }>
  >([]);
  const [generatingTasks, setGeneratingTasks] = useState(false);
  const [taskComments, setTaskComments] = useState<
    Array<{
      id: string;
      task_id: string;
      author_name: string;
      author_role: string;
      body: string;
      approved: boolean;
      created_at: string;
    }>
  >([]);
  const [replyTaskId, setReplyTaskId] = useState<string | null>(null);
  const [replyBody, setReplyBody] = useState("");
  const [postingReply, setPostingReply] = useState(false);
  const [publishConnections, setPublishConnections] = useState<
    Array<{ id: string; provider: string; label: string }>
  >([]);
  const [selectedPublishConnId, setSelectedPublishConnId] = useState("");
  const [publishingFix, setPublishingFix] = useState(false);
  const [publishResult, setPublishResult] = useState<{
    ok: boolean;
    text: string;
    url?: string;
  } | null>(null);

  useEffect(() => {
    if (!user.authenticated || !reportId) return;
    Promise.all([
      fetch(`/api/tasks?auditId=${encodeURIComponent(reportId)}`, { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null)),
      fetch(`/api/tasks/comments?auditId=${encodeURIComponent(reportId)}`, { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null)),
      fetch("/api/publish/connections", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([tasksData, commentsData, pubData]) => {
        if (Array.isArray(tasksData?.tasks)) setActionTasks(tasksData.tasks);
        if (Array.isArray(commentsData?.comments)) setTaskComments(commentsData.comments);
        if (Array.isArray(pubData?.connections) && pubData.connections.length > 0) {
          setPublishConnections(pubData.connections);
          setSelectedPublishConnId(pubData.connections[0].id);
        }
      })
      .catch(() => {});
  }, [user.authenticated, reportId]);

  async function handlePublishFix(
    patchType: "schema" | "llms" | "robots" | "nextjs",
    code: string
  ) {
    if (!selectedPublishConnId) return;
    setPublishingFix(true);
    setPublishResult(null);
    const targetType =
      patchType === "schema"
        ? "json_ld"
        : patchType === "llms"
        ? "llms_txt"
        : patchType === "robots"
        ? "robots_txt"
        : "nextjs";
    try {
      const res = await fetch("/api/publish/deploy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          connectionId: selectedPublishConnId,
          targetType,
          title: `${report.domain} ${patchType} update`,
          content: code,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPublishResult({ ok: false, text: data?.error || "Publish failed." });
      } else {
        setPublishResult({
          ok: true,
          text:
            data.provider === "github"
              ? `Opened GitHub Pull Request #${data.prNumber || ""}!`
              : "Created WordPress Draft!",
          url: data.url,
        });
      }
    } catch {
      setPublishResult({ ok: false, text: "Network error publishing fix." });
    } finally {
      setPublishingFix(false);
    }
  }

  async function handlePostAgencyReply(taskId: string) {
    if (!replyBody.trim()) return;
    setPostingReply(true);
    try {
      const res = await fetch("/api/tasks/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          taskId,
          auditId: report.id,
          authorName: user.name || "Agency Team",
          body: replyBody.trim(),
          approved: false,
        }),
      });
      const data = await res.json();
      if (res.ok && data?.comment) {
        setTaskComments((prev) => [...prev, data.comment]);
        setReplyBody("");
        setReplyTaskId(null);
      }
    } finally {
      setPostingReply(false);
    }
  }

  async function handleGenerateTasksFromChecks() {
    if (!user.authenticated) {
      window.location.href = `/signup?next=${encodeURIComponent(`/report/${reportId}`)}`;
      return;
    }
    const failing = (report.checks || [])
      .filter((c) => c.severity !== "pass")
      .slice(0, 12)
      .map((c) => ({
        title: c.title,
        pillar: c.pillar || "Technical SEO",
        severity: c.severity || "warning",
      }));
    if (failing.length === 0) return;
    setGeneratingTasks(true);
    try {
      const res = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          auditId: report.id,
          domain: report.domain,
          tasks: failing,
        }),
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data?.tasks)) {
        setActionTasks((prev) => [...data.tasks, ...prev]);
      }
    } finally {
      setGeneratingTasks(false);
    }
  }

  async function handleCycleTaskStatus(
    taskId: string,
    currentStatus: "todo" | "in_progress" | "done"
  ) {
    const nextStatus =
      currentStatus === "todo"
        ? "in_progress"
        : currentStatus === "in_progress"
        ? "done"
        : "todo";
    setActionTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, status: nextStatus } : t))
    );
    await fetch("/api/tasks", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: taskId, status: nextStatus }),
    }).catch(() => {});
  }

  useEffect(() => {
    if (!exportMenuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setExportMenuOpen(false);
    };
    const onClick = () => setExportMenuOpen(false);
    window.addEventListener("keydown", onKey);
    window.addEventListener("click", onClick);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("click", onClick);
    };
  }, [exportMenuOpen]);

  useEffect(() => {
    const curUser = getWorkspaceUser();
    setUser(curUser);
    fetchServerSessionUser().then((srvUser) => {
      if (srvUser) {
        setUser(srvUser);
        if (srvUser.plan === "agency") {
          setWhiteLabelPreview(true);
        }
      } else if (!SAMPLE_AUDITS[reportId]) {
        setPreviewLocked(true);
      }
    });
    const baseWl = getWhiteLabelConfig();
    if (agencyQuery) baseWl.agencyName = agencyQuery;
    if (colorQuery) baseWl.primaryColor = colorQuery;
    setWhiteLabel(baseWl);
    setArticles(getSavedArticles());
    setFreshlyFetched(false);

    if (wlQuery === "1" || wlQuery === "true" || agencyQuery) {
      setWhiteLabelPreview(true);
    } else if (curUser.plan === "agency" && curUser.authenticated) {
      setWhiteLabelPreview(true);
    }

    const found = getAuditById(reportId);
    if (found) {
      setReport(found);
    }

    syncFromServerDb().then(({ audits: srvAudits, articles: srvArticles }) => {
      setArticles(srvArticles);
      const srvFound = srvAudits.find(
        (a) =>
          a.id === reportId ||
          a.domain.replace(/[^a-z0-9]/gi, "-").toLowerCase() ===
            reportId.toLowerCase()
      );
      if (srvFound) {
        setReport(srvFound);
      } else if (!found) {
        const guessedDomain = reportId
          .replace(/-[a-z0-9]{4}$/i, "")
          .replace(/-/g, ".");
        handleLiveRescan(guessedDomain, false);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reportId]);

  async function handleLiveRescan(targetUrl?: string, forceRefresh = true) {
    if (forceRefresh && !user.authenticated) {
      window.location.href = `/signup?next=${encodeURIComponent(`/report/${reportId}`)}`;
      return;
    }
    const quota = checkAuditQuota(user);
    if (!quota.allowed && forceRefresh) {
      setUpgradeReason("audit_limit");
      setShowUpgradeModal(true);
      return;
    }
    setRescanning(true);
    try {
      const res = await fetch("/api/audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: targetUrl || report.url,
          existingId: report.id,
          forceRefresh,
        }),
      });
      if (res.status === 401) {
        window.location.href = `/signup?next=${encodeURIComponent(`/report/${reportId}`)}`;
        return;
      }
      if (res.status === 403) {
        setUpgradeReason("audit_limit");
        setShowUpgradeModal(true);
        return;
      }
      const data = await res.json();
      if (data?.report) {
        const updatedReport: AuditReport = {
          ...data.report,
          id: report.id || data.report.id,
        };
        saveAuditReport(updatedReport, !data.cached);
        setReport(updatedReport);
        if (forceRefresh) {
          setFreshlyFetched(true);
        }
      }
    } finally {
      setRescanning(false);
    }
  }

  async function handleDownloadDocx() {
    if (!user.authenticated) {
      window.location.href = `/signup?next=${encodeURIComponent(`/report/${reportId}`)}`;
      return;
    }
    try {
      const res = await fetch(`/api/report/${encodeURIComponent(reportId)}/docx`);
      if (res.status === 401) {
        window.location.href = `/login?next=${encodeURIComponent(`/report/${reportId}`)}`;
        return;
      }
      if (res.status === 403) {
        setUpgradeReason("feature_locked");
        setShowUpgradeModal(true);
        return;
      }
      if (!res.ok) return;
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Seospace-Audit-${report.domain}.docx`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      // ignore
    }
  }

  function handleExportJson() {
    const blob = new Blob([JSON.stringify(report, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `seospace-audit-${report.domain}-${new Date()
      .toISOString()
      .slice(0, 10)}.json`;
    a.click();
  }

  function handleExportCsv() {
    const headers =
      "Check_ID,Pillar,Check_Name,Status,Points_Earned,Points_Max,Severity,Impact_Score,Recommendation\n";
    const rows = (report.checks || [])
      .map(
        (c) =>
          `"${c.id}","${c.pillar}","${c.title}","${c.severity}",${
            c.pointsEarned
          },${c.pointsMax},"${c.severity}",${c.impactScore},"${(
            c.recommendedValue ||
            c.description ||
            ""
          ).replace(/"/g, '""')}"`
      )
      .join("\n");
    const blob = new Blob([headers + rows], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `seospace-diagnostic-${report.domain}-${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;
    a.click();
  }

  const filteredChecks = report.checks.filter((c) =>
    filterSeverity === "all" ? true : c.severity === filterSeverity
  );

  // Connected AI Articles for this audited domain
  const connectedArticles = useMemo(() => {
    return articles.filter(
      (art) =>
        art.linkedAuditId === report.id ||
        (art.linkedDomain &&
          art.linkedDomain.toLowerCase() === report.domain.toLowerCase())
    );
  }, [articles, report.id, report.domain]);

  const rawMetaEntries = useMemo(() => {
    const raw = report.metadata?.rawMetaTags || {};
    return Object.entries(raw);
  }, [report.metadata]);

  function getClientPortalUrl() {
    const slug =
      whiteLabel.agencySlug ||
      (whiteLabel.agencyName || "agency")
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, "-")
        .replace(/^-+|-+$/g, "") ||
      "agency";
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : "https://www.seospace.pro";
    return `${origin}/p/${encodeURIComponent(slug)}/${encodeURIComponent(
      report.id
    )}`;
  }

  function handleCopyShareLink() {
    if (typeof window === "undefined") return;
    try {
      if (whiteLabelPreview) {
        navigator.clipboard.writeText(getClientPortalUrl());
      } else {
        const url = new URL(window.location.href);
        url.searchParams.delete("whitelabel");
        url.searchParams.delete("agency");
        url.searchParams.delete("color");
        navigator.clipboard.writeText(url.toString());
      }
    } catch {
      navigator.clipboard.writeText(window.location.href);
    }
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  }

  function handleCopyText(id: string, text: string) {
    navigator.clipboard.writeText(text);
    setCopiedIndex(id);
    setTimeout(() => setCopiedIndex(null), 2000);
  }

  async function handleSendReportEmail(e: React.FormEvent) {
    e.preventDefault();
    if (!emailRecipient.trim()) return;
    setEmailSending(true);
    setEmailFeedback(null);
    try {
      const origin =
        typeof window !== "undefined"
          ? window.location.origin
          : "https://www.seospace.pro";
      const targetReportUrl = whiteLabelPreview
        ? getClientPortalUrl()
        : `${origin}/report/${encodeURIComponent(report.id)}`;

      const res = await fetch("/api/email/send-report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          to: emailRecipient.trim(),
          domain: report.domain,
          score: report.overallScore,
          letterGrade: report.letterGrade,
          reportUrl: targetReportUrl,
          agencyName:
            whiteLabelPreview && whiteLabel.agencyName?.trim()
              ? whiteLabel.agencyName.trim()
              : undefined,
          primaryColor:
            whiteLabelPreview && whiteLabel.primaryColor
              ? whiteLabel.primaryColor
              : undefined,
          hidePoweredBy: whiteLabelPreview && Boolean(whiteLabel.hidePoweredBy),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setEmailFeedback({
          ok: false,
          text: data?.error || "Could not send email report.",
        });
        return;
      }
      setEmailFeedback({
        ok: true,
        text: `Audit report emailed to ${emailRecipient.trim()}!`,
      });
      setEmailRecipient("");
    } catch {
      setEmailFeedback({
        ok: false,
        text: "Network error while sending report email.",
      });
    } finally {
      setEmailSending(false);
    }
  }

  return (
    <div className="min-h-screen bg-paper text-ink font-sans flex flex-col lg:flex-row">
      {/* Persistent Left Sidebar for Authenticated Users (Hidden when printing) */}
      {user.authenticated && desktopSidebarOpen && (
        <aside className="no-print hidden lg:flex lg:w-64 lg:h-screen lg:sticky lg:top-0 bg-card border-r border-line flex-col p-4 shrink-0 overflow-hidden text-ink">
          <WorkspaceSidebar
            user={user}
            activeTab="report"
            onSelectTab={(tab) => router.push(`/dashboard?tab=${tab}`)}
            latestAuditId={report.id}
            articlesCount={articles.length}
            onOpenUpgrade={() => {
              setUpgradeReason("feature_locked");
              setShowUpgradeModal(true);
            }}
            onSignOut={async () => {
              await logoutWorkspaceUser();
              router.push("/login");
            }}
            onClose={() => setDesktopSidebarOpen(false)}
          />
        </aside>
      )}

      {/* Mobile Sidebar Drawer */}
      {user.authenticated && mobileSidebarOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div
            onClick={() => setMobileSidebarOpen(false)}
            className="fixed inset-0 bg-night/60 backdrop-blur-xs"
          />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full bg-card border-r border-line p-4 flex flex-col overflow-hidden shadow-2xl text-ink">
            <WorkspaceSidebar
              user={user}
              activeTab="report"
              onSelectTab={(tab) => router.push(`/dashboard?tab=${tab}`)}
              latestAuditId={report.id}
              articlesCount={articles.length}
              onOpenUpgrade={() => {
                setUpgradeReason("feature_locked");
                setShowUpgradeModal(true);
              }}
              onSignOut={async () => {
                await logoutWorkspaceUser();
                router.push("/login");
              }}
              isMobile
              onClose={() => setMobileSidebarOpen(false)}
            />
          </aside>
        </div>
      )}

      <div className="flex-1 min-w-0 pb-20">
      {/* Unified Workspace Top Bar (Matches /dashboard header; hidden when printing) */}
      <header className="no-print sticky top-0 z-30 bg-card/95 backdrop-blur-md border-b border-line px-4 sm:px-6 h-14 flex items-center justify-between gap-2 text-xs text-ink">
        <div className="flex items-center gap-2.5 min-w-0">
          {user.authenticated && (
            <>
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(true)}
                aria-label="Open Workspace Sidebar"
                className="lg:hidden px-2.5 py-1.5 rounded-xl bg-stage hover:bg-stage/80 text-ink border border-line text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Menu className="w-4 h-4 text-accent" />
                <span>Sidebar</span>
              </button>
              {!desktopSidebarOpen && (
                <button
                  type="button"
                  onClick={() => setDesktopSidebarOpen(true)}
                  className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-stage hover:bg-stage/80 text-ink border border-line text-xs font-bold cursor-pointer transition"
                >
                  <PanelLeftOpen className="w-3.5 h-3.5 text-accent" />
                  <span>Open Sidebar</span>
                </button>
              )}
            </>
          )}

          {(!user.authenticated || !desktopSidebarOpen) && (
            <Link href="/" className="shrink-0">
              <SeospaceLogo size="sm" auto />
            </Link>
          )}

          <Link
            href="/dashboard"
            className="text-mute hover:text-ink inline-flex items-center gap-1 font-semibold transition shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Overview</span>
          </Link>
          <span className="text-line shrink-0">|</span>
          <strong className="text-ink font-mono truncate max-w-[160px] sm:max-w-[260px]">
            {report.domain}
          </strong>
          <span className="hidden xl:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 text-[10px] font-mono shrink-0">
            <Database className="w-3 h-3" />
            {freshlyFetched ? "Live Scan" : "Saved Snapshot"}
          </span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <Link
            href={
              user.authenticated
                ? `/dashboard?tab=compare&primary=${encodeURIComponent(report.url)}`
                : `/compare?primary=${encodeURIComponent(report.url)}`
            }
            className="hidden sm:inline-flex px-2.5 py-1.5 rounded-xl bg-cobalt hover:opacity-90 text-white font-semibold items-center gap-1.5 cursor-pointer transition"
          >
            <span>Compare</span>
          </Link>

          <button
            type="button"
            onClick={() => handleLiveRescan(undefined, true)}
            disabled={rescanning}
            className="px-2.5 py-1.5 rounded-xl bg-accent text-[#141413] hover:opacity-90 font-bold inline-flex items-center gap-1.5 cursor-pointer transition"
            title="Fetch latest live audit data"
          >
            {rescanning ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5" />
            )}
            <span className="hidden sm:inline">{rescanning ? "Scanning..." : "Refresh"}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (user.plan !== "agency") {
                setUpgradeReason("feature_locked");
                setShowUpgradeModal(true);
                return;
              }
              setWhiteLabelPreview(!whiteLabelPreview);
            }}
            className={`hidden lg:inline-flex px-2.5 py-1.5 rounded-xl font-semibold border transition cursor-pointer text-xs ${
              user.plan !== "agency"
                ? "bg-accent/10 border-accent/30 text-accent"
                : whiteLabelPreview
                ? "bg-accent/20 border-accent/40 text-accent font-bold"
                : "bg-stage border-line text-ink hover:bg-card"
            }`}
          >
            {user.plan !== "agency"
              ? "White-Label"
              : whiteLabelPreview
              ? "White-Label: ON"
              : "White-Label: OFF"}
          </button>

          {/* Combined Export Dropdown */}
          <div className="relative" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              aria-expanded={exportMenuOpen}
              aria-haspopup="menu"
              onClick={() => setExportMenuOpen((v) => !v)}
              className="px-2.5 py-1.5 rounded-xl bg-stage hover:bg-card border border-line text-ink font-semibold inline-flex items-center gap-1.5 cursor-pointer transition"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{copiedLink ? "Copied!" : "Export"}</span>
              <ChevronDown className="w-3.5 h-3.5 opacity-75" />
            </button>

              {exportMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-48 rounded-2xl bg-card border border-line shadow-2xl p-1.5 text-ink z-50"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setExportMenuOpen(false);
                      if (!user.authenticated) {
                        window.location.href = `/signup?next=${encodeURIComponent(`/report/${reportId}`)}`;
                        return;
                      }
                      setEmailFeedback(null);
                      setEmailModalOpen(true);
                    }}
                    className="w-full px-3 py-2 rounded-xl text-left text-xs font-medium hover:bg-stage flex items-center gap-2 cursor-pointer"
                  >
                    <Mail className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Email Report</span>
                  </button>
                  <Link
                    href={`/p/${
                      whiteLabel.agencySlug ||
                      (whiteLabel.agencyName || "agency")
                        .toLowerCase()
                        .replace(/[^a-z0-9-]+/g, "-")
                        .replace(/^-+|-+$/g, "") ||
                      "agency"
                    }/${encodeURIComponent(report.id)}`}
                    target="_blank"
                    role="menuitem"
                    onClick={() => setExportMenuOpen(false)}
                    className="w-full px-3 py-2 rounded-xl text-left text-xs font-medium hover:bg-stage flex items-center gap-2 cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-accent" />
                    <span>Open Client Portal</span>
                  </Link>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      handleCopyShareLink();
                      setExportMenuOpen(false);
                    }}
                    className="w-full px-3 py-2 rounded-xl text-left text-xs font-medium hover:bg-stage flex items-center gap-2 cursor-pointer"
                  >
                    <Share2 className="w-3.5 h-3.5 text-accent" />
                    <span>{copiedLink ? "Link Copied!" : "Copy Share Link"}</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setExportMenuOpen(false);
                      if (!user.authenticated) {
                        window.location.href = `/signup?next=${encodeURIComponent(`/report/${reportId}`)}`;
                        return;
                      }
                      window.print();
                    }}
                    className="w-full px-3 py-2 rounded-xl text-left text-xs font-medium hover:bg-stage flex items-center gap-2 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5 text-ink" />
                    <span>Print / Save PDF</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setExportMenuOpen(false);
                      handleDownloadDocx();
                    }}
                    className="w-full px-3 py-2 rounded-xl text-left text-xs font-medium hover:bg-stage flex items-center gap-2 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-cobalt" />
                    <span>Download DOCX</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setExportMenuOpen(false);
                      if (!user.authenticated) {
                        window.location.href = `/signup?next=${encodeURIComponent(`/report/${reportId}`)}`;
                        return;
                      }
                      handleExportCsv();
                    }}
                    className="w-full px-3 py-2 rounded-xl text-left text-xs font-medium hover:bg-stage flex items-center gap-2 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-accent" />
                    <span>Download CSV</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setExportMenuOpen(false);
                      if (!user.authenticated) {
                        window.location.href = `/signup?next=${encodeURIComponent(`/report/${reportId}`)}`;
                        return;
                      }
                      handleExportJson();
                    }}
                    className="w-full px-3 py-2 rounded-xl text-left text-xs font-medium hover:bg-stage flex items-center gap-2 cursor-pointer"
                  >
                    <Code2 className="w-3.5 h-3.5 text-amber-500" />
                    <span>Download JSON</span>
                  </button>
                </div>
              )}
            </div>

            <ThemeToggleButton isDark={isDark} onToggle={toggleTheme} size="sm" />
            <OpenSiteNavigatorButton variant="light" label="All Pages" />
          </div>
      </header>

      {/* Branded Report Header (only visible when white-label agency name is configured, or when printing) */}
      <div className={`${whiteLabelPreview && whiteLabel.agencyName?.trim() ? "block" : "hidden print:block"} bg-card border-b border-line text-ink`}>
        <div className="w-full max-w-[116rem] mx-auto px-4 sm:px-6 py-3 min-h-[4.5rem] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {whiteLabelPreview ? (
              <div className="flex items-center gap-2.5">
                <div
                  style={{ backgroundColor: whiteLabel.primaryColor }}
                  className="w-10 h-10 rounded-2xl text-white font-extrabold text-sm flex items-center justify-center shadow-xs"
                >
                  {whiteLabel.agencyName.charAt(0)}
                </div>
                <div>
                  <div className="text-base font-bold tracking-tight text-ink font-display">
                    {whiteLabel.agencyName}
                  </div>
                  <div className="text-[11px] text-mute font-mono">
                    Official Technical SEO, CRO &amp; AI Search Diagnostic
                  </div>
                </div>
              </div>
            ) : (
              <Link href="/">
                <SeospaceLogo auto />
              </Link>
            )}
          </div>

          <div className="flex items-center gap-3">
            <a
              href={whiteLabelPreview ? whiteLabel.ctaUrl : "/#pricing"}
              target="_blank"
              rel="noreferrer"
              style={
                whiteLabelPreview
                  ? { backgroundColor: whiteLabel.primaryColor }
                  : undefined
              }
              className={`px-4 py-2.5 rounded-xl bg-accent text-[#141413] hover:opacity-90 text-xs font-bold inline-flex items-center gap-1.5 shadow-xs transition ${
                whiteLabelPreview && !whiteLabel.ctaText?.trim() ? "no-print" : ""
              }`}
            >
              <span>
                {whiteLabelPreview
                  ? whiteLabel.ctaText
                  : "Unlock Full Agency Suite"}
              </span>
              <ArrowRight className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </div>

      {/* Main Report Container */}
      <div className="w-full max-w-[116rem] mx-auto px-4 sm:px-8 lg:px-12 xl:px-16 pt-8 space-y-8">
        {previewLocked && (
          <div className="rounded-2xl border border-accent/40 bg-accent/10 p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs font-mono font-bold uppercase text-accent">
                Free Preview Mode
              </div>
              <div className="text-sm font-bold text-ink font-display">
                Create a free Seospace account to save audits, download DOCX reports &amp; unlock 1-click fixes.
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Link
                href={`/signup?next=${encodeURIComponent(`/report/${reportId}`)}`}
                className="sp-btn sp-btn-accent text-xs font-bold !py-2 !px-4"
              >
                Create Free Account →
              </Link>
              <Link
                href={`/login?next=${encodeURIComponent(`/report/${reportId}`)}`}
                className="sp-btn sp-btn-ghost text-xs !py-2 !px-3"
              >
                Sign In
              </Link>
            </div>
          </div>
        )}
        {/* Executive Overview Card */}
        <div className="bg-card rounded-3xl border border-line p-6 sm:p-8 sp-card-shadow text-ink">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-4 flex flex-col items-center justify-center p-6 rounded-2xl bg-stage border border-line">
              <div className="text-xs font-mono font-bold uppercase tracking-wider text-mute mb-2">
                UNINFLATED MATHEMATICAL SCORE
              </div>
              <SegmentedGauge
                score={report.overallScore}
                sublabel={`Grade ${report.letterGrade} — ${report.statusLabel}`}
                size="lg"
                theme={isDark ? "dark" : "light"}
              />
              <div className="mt-4 flex items-center gap-3 text-xs">
                <span className="px-2.5 py-1 rounded-full font-mono bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 font-bold">
                  {report.estimatedConversionLift}
                </span>
                <span className="text-mute font-mono">
                  TTFB: <strong className="text-ink">{report.responseTimeMs}ms</strong>
                </span>
              </div>
            </div>

            <div className="lg:col-span-8 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-accent/15 text-accent border border-accent/25">
                    <Sparkles className="w-3.5 h-3.5" /> Seospace Neural Engine
                    + Live DOM Diagnostic
                  </span>
                  <h1 className="text-2xl sm:text-3xl font-bold text-ink mt-2 font-display">
                    {report.domain} — Growth &amp; Technical SEO Audit
                  </h1>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-mute bg-stage border border-line px-3 py-1.5 rounded-xl font-mono font-medium">
                    Saved Snapshot:{" "}
                    {new Date(report.createdAt).toLocaleDateString()}{" "}
                    {new Date(report.createdAt).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
              </div>

              <p className="text-sm text-mute leading-relaxed bg-stage p-4 rounded-2xl border border-line">
                {report.executiveSummary}
              </p>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                <div className="p-3.5 rounded-2xl border border-line bg-stage">
                  <div className="text-[11px] text-mute font-mono">
                    Indexed Words
                  </div>
                  <div className="text-sm font-bold text-ink mt-0.5 font-display">
                    {report.wordCount.toLocaleString()} words
                  </div>
                </div>
                <div className="p-3.5 rounded-2xl border border-line bg-stage">
                  <div className="text-[11px] text-mute font-mono">
                    Internal / Ext Links
                  </div>
                  <div className="text-sm font-bold text-ink mt-0.5 font-mono">
                    {report.metadata.internalLinks} /{" "}
                    {report.metadata.externalLinks}
                  </div>
                </div>
                <div className="p-3.5 rounded-2xl border border-line bg-stage">
                  <div className="text-[11px] text-mute font-mono">
                    JSON-LD Schema
                  </div>
                  <div
                    className={`text-sm font-bold mt-0.5 ${
                      report.metadata.hasJsonLd
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-rose-600 dark:text-rose-400"
                    }`}
                  >
                    {report.metadata.hasJsonLd ? "✓ Verified" : "✕ Missing"}
                  </div>
                </div>
                <div className="p-3.5 rounded-2xl border border-line bg-stage">
                  <div className="text-[11px] text-mute font-mono">
                    AI Search /llms.txt
                  </div>
                  <div
                    className={`text-sm font-bold mt-0.5 ${
                      report.metadata.hasLlmsTxt
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-amber-600 dark:text-amber-400"
                    }`}
                  >
                    {report.metadata.hasLlmsTxt ? "✓ Active" : "⚠ Missing"}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 5 Pillar Score Cards Row */}
          <div className="mt-8 pt-6 border-t border-line grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {(Object.keys(report.pillars) as PillarKey[]).map((key) => {
              const p = report.pillars[key];
              return (
                <div
                  key={key}
                  className="p-4 rounded-2xl border border-line bg-stage flex flex-col justify-between text-ink"
                >
                  <div>
                    <div className="flex items-center justify-between text-xs font-bold text-ink">
                      <span>{p.label}</span>
                      <span
                        className={`px-2 py-0.5 rounded-full font-mono text-[11px] border ${
                          p.score >= 80
                            ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                            : p.score >= 60
                            ? "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30"
                            : "bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30"
                        }`}
                      >
                        {p.grade}
                      </span>
                    </div>
                    <div className="mt-3 flex items-baseline gap-1">
                      <span className="text-2xl font-extrabold text-ink font-display">
                        {p.score}
                      </span>
                      <span className="text-xs text-mute font-mono">/100</span>
                    </div>
                    <div className="mt-2 w-full h-2 rounded-full bg-card border border-line overflow-hidden">
                      <div
                        style={{ width: `${p.score}%` }}
                        className={`h-full rounded-full ${
                          p.score >= 80
                            ? "bg-emerald-500"
                            : p.score >= 60
                            ? "bg-amber-500"
                            : "bg-rose-500"
                        }`}
                      />
                    </div>
                  </div>
                  <p className="mt-3 text-[11px] text-mute leading-relaxed">
                    {p.summary}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* ============================================================
            LIVE EXTRACTED METADATA & DOM INSPECTOR SECTION
           ============================================================ */}
        <div className={`bg-card rounded-3xl border border-line p-6 sm:p-8 sp-card-shadow space-y-6 text-ink ${connectedArticles.length === 0 ? "no-print" : ""}`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="text-xs font-mono font-bold uppercase tracking-wider text-accent">
                REAL-TIME EDGE DOM &amp; METADATA EXTRACTION
              </span>
              <h2 className="text-xl sm:text-2xl font-bold text-ink mt-0.5 font-display">
                Live Extracted Website Metadata &amp; OpenGraph Tags
              </h2>
              <p className="text-xs text-mute mt-0.5">
                Authentic metadata payload extracted directly from{" "}
                <strong className="text-ink">{report.url}</strong> and stored in your server
                database.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowAllMetaTags(!showAllMetaTags)}
              className="no-print px-3.5 py-2 rounded-xl border border-line bg-stage hover:bg-stage/80 text-xs font-semibold text-ink inline-flex items-center gap-1.5 cursor-pointer self-start sm:self-center transition"
            >
              <Code2 className="w-3.5 h-3.5 text-accent" />
              <span>
                {showAllMetaTags
                  ? "Hide Raw Meta Tag Table"
                  : `Inspect All Raw Meta Tags (${rawMetaEntries.length})`}
              </span>
            </button>
          </div>

          {/* Core Extracted Fields Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-2xl bg-stage border border-line text-ink">
              <div className="text-[11px] font-mono font-bold uppercase text-mute">
                Extracted &lt;title&gt; ({report.metadata.title.length} chars)
              </div>
              <div className="text-xs font-semibold text-ink mt-1 break-words">
                {report.metadata.title || "Missing <title>"}
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-stage border border-line text-ink">
              <div className="text-[11px] font-mono font-bold uppercase text-mute">
                Meta Description ({report.metadata.description.length} chars)
              </div>
              <div className="text-xs text-mute mt-1 line-clamp-3 leading-relaxed">
                {report.metadata.description || "Missing meta description"}
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-stage border border-line text-ink">
              <div className="text-[11px] font-mono font-bold uppercase text-mute">
                Language / CMS Generator
              </div>
              <div className="text-xs font-semibold text-ink mt-1">
                Lang: {report.metadata.language || "en"} • Generator:{" "}
                {report.metadata.generator || "Custom / Next.js"}
              </div>
              {report.metadata.modifiedTime && (
                <div className="text-[11px] text-amber-600 dark:text-amber-400 font-mono mt-1">
                  Last Modified: {report.metadata.modifiedTime.slice(0, 10)}
                </div>
              )}
            </div>

            <div className="p-4 rounded-2xl bg-stage border border-line text-ink">
              <div className="text-[11px] font-mono font-bold uppercase text-mute">
                Viewport &amp; OpenGraph Image
              </div>
              <div className="text-xs font-semibold text-ink mt-1 truncate">
                {report.metadata.viewport || "width=device-width, initial-scale=1"}
              </div>
              <div
                className={`text-[11px] font-mono font-bold mt-1 ${
                  report.metadata.ogImage ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"
                }`}
              >
                og:image: {report.metadata.ogImage ? "✓ Present" : "✕ Missing"}
              </div>
            </div>
          </div>

          {/* Raw Meta Tags Key-Value Inspector Table */}
          {showAllMetaTags && rawMetaEntries.length > 0 && (
            <div className="rounded-2xl border border-line overflow-hidden">
              <div className="bg-night text-[#f3f0e8] px-4 py-2.5 flex items-center justify-between text-xs border-b border-[#2a2a2c]">
                <span className="font-mono font-semibold text-accent">
                  Live DOM Extraction → metaTags ({rawMetaEntries.length}{" "}
                  extracted keys)
                </span>
                <span className="text-[11px] text-[#8a8984] font-mono">
                  Saved to Server DB
                </span>
              </div>
              <div className="max-h-72 overflow-y-auto divide-y divide-line bg-card">
                {rawMetaEntries.map(([k, v]) => {
                  const isDefect =
                    (k === "viewport" &&
                      (v.includes("user-scalable=0") ||
                        v.includes("maximum-scale=1"))) ||
                    (k === "article:modified_time" &&
                      /201[0-9]|202[0-2]/.test(v));
                  return (
                    <div
                      key={k}
                      className={`px-4 py-2.5 grid grid-cols-1 sm:grid-cols-12 gap-2 text-xs transition ${
                        isDefect ? "bg-rose-500/10" : "hover:bg-stage/60"
                      }`}
                    >
                      <div className="sm:col-span-4 font-mono font-bold text-ink flex items-center gap-2">
                        <span>{k}</span>
                        {isDefect && (
                          <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-600 dark:text-rose-400 text-[10px] font-sans">
                            SEO/WCAG Defect
                          </span>
                        )}
                      </div>
                      <div className="sm:col-span-8 font-mono text-mute break-all">
                        {v}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Live Cloudflare 1.1.1.1 DNS, Email Security, Wayback & AI Crawler Intelligence */}
          {report.metadata?.dns && (
            <div className="pt-4 border-t border-line space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-mono font-bold uppercase tracking-wider text-accent">
                  CLOUDFLARE 1.1.1.1 DNS-OVER-HTTPS • EMAIL SECURITY &amp; AI CRAWLER ACCESS
                </div>
                <span className="text-[11px] font-mono text-mute">
                  Zero-Key Public Intelligence Layer
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                <div className="p-3.5 rounded-2xl bg-stage border border-line text-ink">
                  <div className="text-[11px] font-mono font-bold uppercase text-mute">
                    Mail Provider &amp; SPF
                  </div>
                  <div className="font-bold text-ink mt-1 font-display">
                    {report.metadata.dns.mailProvider}
                  </div>
                  <div
                    className={`mt-1 font-semibold ${
                      report.metadata.dns.hasSpf
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-rose-600 dark:text-rose-400"
                    }`}
                  >
                    SPF: {report.metadata.dns.hasSpf ? "✓ Configured" : "✕ Missing"}
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-stage border border-line text-ink">
                  <div className="text-[11px] font-mono font-bold uppercase text-mute">
                    DMARC Anti-Spoofing Policy
                  </div>
                  <div
                    className={`font-bold mt-1 ${
                      report.metadata.dns.hasDmarc
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-rose-600 dark:text-rose-400"
                    }`}
                  >
                    {report.metadata.dns.hasDmarc
                      ? `✓ Active (p=${report.metadata.dns.dmarcPolicy})`
                      : "✕ Missing _dmarc TXT"}
                  </div>
                  <div className="text-[11px] font-mono text-mute mt-1 truncate">
                    {report.metadata.dns.dmarcRecord ||
                      `_dmarc.${report.domain} not set`}
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-stage border border-line text-ink">
                  <div className="text-[11px] font-mono font-bold uppercase text-mute">
                    A Records &amp; Nameservers
                  </div>
                  <div className="font-mono font-semibold text-ink mt-1 truncate">
                    IP: {report.metadata.dns.aRecords?.[0] || "Edge Anycast"}
                  </div>
                  <div className="text-[11px] text-mute font-mono mt-1 truncate">
                    NS: {report.metadata.dns.nameservers?.slice(0, 2).join(", ") || "Cloudflare"}
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-stage border border-line text-ink">
                  <div className="text-[11px] font-mono font-bold uppercase text-mute">
                    Domain Age &amp; AI Crawlers
                  </div>
                  <div className="font-bold text-ink mt-1">
                    {report.metadata.domainHistory?.firstSeenYear
                      ? `Since ${report.metadata.domainHistory.firstSeenYear} (${report.metadata.domainHistory.domainAgeYears} yrs)`
                      : "Active Domain"}
                  </div>
                  <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold mt-1">
                    GPTBot:{" "}
                    {report.metadata.robotsAnalysis?.allowsGptBot !== false
                      ? "✓ Allowed"
                      : "Blocked"}{" "}
                    • ClaudeBot:{" "}
                    {report.metadata.robotsAnalysis?.allowsClaudeBot !== false
                      ? "✓ Allowed"
                      : "Blocked"}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ============================================================
            CONNECTED AI ARTICLES & CONTENT FIXES FOR THIS DOMAIN
           ============================================================ */}
        <div className={`bg-card rounded-3xl border border-line p-6 sm:p-8 sp-card-shadow space-y-6 text-ink ${connectedArticles.length === 0 ? "no-print" : ""}`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="text-xs font-mono font-bold uppercase tracking-wider text-accent">
                AUDIT-TO-ARTICLE PIPELINE • SEOSPACE NEURAL ENGINE
              </span>
              <h2 className="text-xl sm:text-2xl font-bold text-ink mt-0.5 font-display">
                Connected AI SEO Articles &amp; Content Fixes for{" "}
                {report.domain} ({connectedArticles.length})
              </h2>
              <p className="text-xs text-mute mt-0.5">
                Articles generated to fix keyword gaps and content deficits
                discovered on <strong className="text-ink">{report.domain}</strong>. Each article is
                viewable, shareable, and mathematically graded.
              </p>
            </div>

            <Link
              href={`/dashboard?tab=editor&domain=${encodeURIComponent(
                report.domain
              )}&auditId=${encodeURIComponent(
                report.id
              )}&keyword=${encodeURIComponent(
                report.keywords?.[0]?.keyword || report.domain
              )}&autoGenerate=1`}
              className="no-print px-4 py-2.5 rounded-xl bg-accent text-[#141413] hover:opacity-90 text-xs font-bold inline-flex items-center gap-1.5 shadow-xs transition shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>+ Generate New AI Fix Article for {report.domain}</span>
            </Link>
          </div>

          {connectedArticles.length === 0 ? (
            <div className="p-6 rounded-2xl bg-stage border border-line flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-ink">
              <div>
                <h4 className="text-sm font-bold text-ink">
                  No AI Articles connected to {report.domain} yet
                </h4>
                <p className="text-xs text-mute mt-0.5">
                  Click any failed check or keyword below to generate a complete,
                  mathematically graded SEO article tailored to {report.domain}.
                </p>
              </div>
              <Link
                href={`/dashboard?tab=editor&domain=${encodeURIComponent(
                  report.domain
                )}&auditId=${encodeURIComponent(
                  report.id
                )}&keyword=${encodeURIComponent(
                  report.keywords?.[0]?.keyword || report.domain
                )}&autoGenerate=1`}
                className="px-4 py-2 rounded-xl bg-ink text-paper hover:bg-ink/90 text-xs font-bold shrink-0 transition"
              >
                Generate First Article →
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {connectedArticles.map((art) => {
                const g = gradeArticleReal(
                  art.title,
                  art.content,
                  art.focusKeyword,
                  art.metaDescription
                );
                return (
                  <div
                    key={art.id}
                    className="p-5 rounded-2xl border border-line bg-stage flex flex-col justify-between gap-4 hover:border-accent/40 transition text-ink"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2.5">
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-ink bg-card border border-line px-2.5 py-0.5 rounded-full">
                          <Globe className="w-3 h-3 text-accent" />
                          Target KW: {art.focusKeyword}
                        </span>
                        <span
                          className={`text-xs font-mono font-bold px-2.5 py-0.5 rounded-full border ${
                            g.score >= 85
                              ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                              : "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30"
                          }`}
                        >
                          SEO Score: {g.score}/100 ({g.letterGrade})
                        </span>
                      </div>

                      <h3 className="text-base font-bold text-ink mb-1.5 font-display">
                        {art.title}
                      </h3>
                      <p className="text-xs text-mute line-clamp-2 leading-relaxed">
                        {art.metaDescription || art.content.slice(0, 150)}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-line flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] text-mute font-mono">
                        {g.wordCount} words • {g.keywordCount}x keyword hits (
                        {g.density}%)
                      </span>
                      <div className="flex items-center gap-2">
                        <Link
                          href={`/article/${art.id}`}
                          className="px-3 py-1.5 rounded-xl bg-ink text-paper hover:bg-ink/90 text-xs font-bold inline-flex items-center gap-1.5 transition"
                        >
                          <Eye className="w-3.5 h-3.5 text-accent" />
                          <span>Live Article &amp; SERP Preview ↗</span>
                        </Link>
                        <Link
                          href={`/dashboard?tab=editor&articleId=${art.id}`}
                          className="px-3 py-1.5 rounded-xl border border-line bg-card hover:bg-stage text-ink text-xs font-semibold inline-flex items-center gap-1 transition"
                        >
                          <BookOpen className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </Link>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* 1-Click AI & GEO Code Patches */}
        <div className="no-print bg-card rounded-3xl border border-line p-6 sm:p-8 sp-card-shadow text-ink space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-line pb-5">
            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25 mb-1.5">
                <Code2 className="w-3.5 h-3.5" />
                <span>1-CLICK DEPLOYABLE CODE PATCHES</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-bold font-display text-ink">
                Autonomous AI &amp; GEO Fixes for {report.domain}
              </h2>
              <p className="text-xs text-mute mt-0.5">
                Copy and deploy machine-readable schema and crawler rules to instantly resolve audit warnings and maximize ChatGPT &amp; Gemini citations.
              </p>
            </div>

            <Link
              href={`/geo-tracker?domain=${encodeURIComponent(report.domain)}`}
              className="sp-btn sp-btn-ghost !py-2 !px-4 text-xs font-semibold flex items-center gap-2 shrink-0 self-start sm:self-auto"
            >
              <Sparkles className="w-3.5 h-3.5 text-brand" />
              <span>Test in Live GEO Tracker →</span>
            </Link>
          </div>

          {/* Code Patch Tabs */}
          <div className="flex flex-wrap gap-2">
            {[
              { id: "schema", label: "JSON-LD @graph Schema" },
              { id: "llms", label: "/llms.txt AI Index" },
              { id: "robots", label: "robots.txt Directives" },
              { id: "nextjs", label: "Next.js 15 Metadata" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActivePatchTab(tab.id as typeof activePatchTab)}
                className={`text-xs px-3.5 py-2 rounded-xl font-medium transition-all cursor-pointer ${
                  activePatchTab === tab.id
                    ? "bg-ink text-card font-bold shadow-xs"
                    : "bg-stage text-mute hover:text-ink border border-line"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Code Patch Output */}
          {(() => {
            let code = "";
            let filename = "";
            let desc = "";

            if (activePatchTab === "schema") {
              filename = "JSON-LD Entity Graph (Paste into document <head>)";
              desc = "Structured entity schema connects your domain to knowledge graphs parsed by Google Gemini, SearchGPT, and Bing.";
              code = `<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": "https://${report.domain}/#website",
      "url": "https://${report.domain}/",
      "name": "${report.domain.replace(/\\.[a-z]+$/i, '')}",
      "description": "${report.executiveSummary.replace(/"/g, "'").slice(0, 160)}",
      "publisher": { "@id": "https://${report.domain}/#organization" }
    },
    {
      "@type": "Organization",
      "@id": "https://${report.domain}/#organization",
      "name": "${report.domain.replace(/\\.[a-z]+$/i, '')}",
      "url": "https://${report.domain}/",
      "logo": "https://${report.domain}/logo.png",
      "sameAs": []
    },
    {
      "@type": "SoftwareApplication",
      "@id": "https://${report.domain}/#software",
      "name": "${report.domain.replace(/\\.[a-z]+$/i, '')}",
      "applicationCategory": "BusinessApplication",
      "operatingSystem": "All"
    }
  ]
}
</script>`;
            } else if (activePatchTab === "llms") {
              filename = "/llms.txt (Serve at root public/llms.txt)";
              desc = "Standardized markdown specification read by ChatGPT Search and Claude 3.7 to discover product facts accurately.";
              code = `# ${report.domain} LLM Index
> Autonomous generative summary index for AI agents and search answer engines.

## Overview
- Homepage: https://${report.domain}
- Primary Services: https://${report.domain}/#services
- Documentation: https://${report.domain}/docs
- Contact & Booking: https://${report.domain}/#contact

## Capabilities & Architecture
- Performance grade: ${report.letterGrade} (${report.overallScore}/100)
- Verified TTFB: ${report.responseTimeMs}ms
- Entity Type: Digital SaaS & Service Platform`;
            } else if (activePatchTab === "robots") {
              filename = "robots.txt (Allow AI agents, block scrapers)";
              desc = "Allows generative crawlers to index your content while preventing bandwidth-draining scraping bots.";
              code = `# Allow Generative Search Answer Engines
User-agent: GPTBot
Allow: /

User-agent: ClaudeBot
Allow: /

User-agent: PerplexityBot
Allow: /

User-agent: Google-Extended
Allow: /

# Block Aggressive Scrapers
User-agent: CCBot
Disallow: /

User-agent: Bytespider
Disallow: /

Sitemap: https://${report.domain}/sitemap.xml`;
            } else {
              filename = "app/layout.tsx (Next.js 15 App Router)";
              desc = "Production TypeScript metadata export formatted to avoid SERP title truncation and missing OpenGraph previews.";
              code = `import type { Metadata } from "next";

export const metadata: Metadata = {
  metadataBase: new URL("https://${report.domain}"),
  title: {
    default: "${report.domain.replace(/\\.[a-z]+$/i, '')} — Official Site",
    template: "%s | ${report.domain.replace(/\\.[a-z]+$/i, '')}",
  },
  description: "${report.executiveSummary.replace(/"/g, "'").slice(0, 155)}",
  alternates: {
    canonical: "https://${report.domain}",
  },
  openGraph: {
    title: "${report.domain.replace(/\\.[a-z]+$/i, '')}",
    description: "${report.executiveSummary.replace(/"/g, "'").slice(0, 155)}",
    url: "https://${report.domain}",
    siteName: "${report.domain}",
    locale: "en_US",
    type: "website",
  },
  robots: {
    index: true,
    follow: true,
  },
};`;
            }

            return (
              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-mono font-bold text-ink">{filename}</span>
                    <p className="text-xs text-mute mt-0.5">{desc}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                    {publishConnections.length > 0 ? (
                      <div className="flex items-center gap-1.5">
                        <select
                          value={selectedPublishConnId}
                          onChange={(e) => setSelectedPublishConnId(e.target.value)}
                          className="px-2.5 py-1.5 rounded-xl border border-line bg-stage text-ink text-xs font-mono"
                        >
                          {publishConnections.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.provider === "github" ? "GitHub: " : "WP: "}
                              {c.label}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          disabled={publishingFix}
                          onClick={() => handlePublishFix(activePatchTab, code)}
                          className="sp-btn sp-btn-primary !py-1.5 !px-3 text-xs font-bold cursor-pointer disabled:opacity-60"
                        >
                          {publishingFix ? "Deploying..." : "1-Click Publish →"}
                        </button>
                      </div>
                    ) : user.authenticated ? (
                      <Link
                        href="/dashboard?tab=whitelabel"
                        className="text-[11px] font-semibold text-accent hover:underline px-2"
                      >
                        Connect GitHub / WordPress ↗
                      </Link>
                    ) : null}

                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(code);
                        setCopiedPatch(activePatchTab);
                        setTimeout(() => setCopiedPatch(null), 2000);
                      }}
                      className="sp-btn sp-btn-ghost !py-1.5 !px-3 text-xs font-mono font-medium flex items-center gap-1.5 cursor-pointer"
                    >
                      {copiedPatch === activePatchTab ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-500" />
                          <span className="text-emerald-600 dark:text-emerald-400">Copied!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy Code</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
                {publishResult && (
                  <div
                    className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center justify-between gap-2 ${
                      publishResult.ok
                        ? "bg-emerald-500/15 text-emerald-700 border border-emerald-500/30"
                        : "bg-rose-500/15 text-rose-600 border border-rose-500/30"
                    }`}
                  >
                    <span>{publishResult.text}</span>
                    {publishResult.url && (
                      <a
                        href={publishResult.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline font-bold"
                      >
                        Open Live ↗
                      </a>
                    )}
                  </div>
                )}

                <pre className="p-4 rounded-2xl bg-stage border border-line text-xs font-mono text-ink overflow-x-auto leading-relaxed max-h-72">
                  <code>{code}</code>
                </pre>
              </div>
            );
          })()}
        </div>

        {/* AI Copywriting & Conversion Rewrites Section */}
        <div className="bg-card rounded-3xl border border-line p-6 sm:p-8 sp-card-shadow text-ink">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-6">
            <div>
              <span className="text-xs font-mono font-bold uppercase tracking-wider text-accent">
                SEOSPACE NEURAL ENGINE CONVERSION &amp; SERP REWRITER
              </span>
              <h2 className="text-xl sm:text-2xl font-bold text-ink mt-0.5 font-display">
                Ready-to-Paste Copy &amp; Meta Tag Upgrades for {report.domain}
              </h2>
            </div>
            <Link
              href={`/dashboard?tab=editor&domain=${encodeURIComponent(
                report.domain
              )}&auditId=${encodeURIComponent(
                report.id
              )}&keyword=${encodeURIComponent(
                report.keywords?.[0]?.keyword || report.domain
              )}`}
              className="no-print text-xs font-semibold text-accent hover:underline inline-flex items-center gap-1"
            >
              Open in Live AI SEO Editor <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {report.aiRewrites.map((rw, idx) => (
              <div
                key={idx}
                className="rounded-2xl border border-line p-5 bg-stage flex flex-col justify-between space-y-4 text-ink"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-ink font-display">
                      {rw.element}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                      {rw.expectedLift}
                    </span>
                  </div>

                  <div className="p-3 rounded-xl bg-card border border-line text-xs">
                    <div className="text-[10px] font-mono font-bold uppercase text-mute mb-1">
                      Current Detected Copy on {report.domain}:
                    </div>
                    <div className="text-mute break-words">
                      {rw.currentText}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-card border border-accent/40 text-xs text-ink">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[10px] font-mono font-bold uppercase text-accent">
                        ✨ Recommended High-Converting Copy:
                      </span>
                      <button
                        onClick={() =>
                          handleCopyText(`rw-${idx}`, rw.suggestedText)
                        }
                        className="no-print text-[11px] font-bold text-accent hover:underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Copy className="w-3 h-3" />
                        <span>
                          {copiedIndex === `rw-${idx}` ? "Copied!" : "Copy"}
                        </span>
                      </button>
                    </div>
                    <div className="font-semibold text-ink leading-relaxed">
                      {rw.suggestedText}
                    </div>
                  </div>
                </div>

                <div className="text-[11px] text-mute pt-2 border-t border-line">
                  <strong className="text-ink">Why it wins:</strong> {rw.rationale}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* High-Intent Keyword Opportunities + Active Diagnostic Checklist */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 text-ink">
          <div className="lg:col-span-4 bg-card rounded-3xl border border-line p-6 sp-card-shadow h-fit text-ink">
            <h3 className="text-base font-bold text-ink mb-1 font-display">
              Keyword Opportunities for {report.domain}
            </h3>
            <p className="text-xs text-mute mb-4">
              Click any keyword to generate a connected, mathematically graded
              SEO article in the AI Studio.
            </p>

            <div className="space-y-3">
              {report.keywords.map((kw, i) => (
                <div
                  key={i}
                  className="p-3.5 rounded-2xl border border-line bg-stage space-y-2 text-xs text-ink"
                >
                  <div className="flex items-center justify-between">
                    <div className="font-bold text-ink">{kw.keyword}</div>
                    <span
                      className={`px-2 py-0.5 rounded-full font-mono font-bold text-[11px] border ${
                        kw.difficulty <= 40
                          ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                          : "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30"
                      }`}
                    >
                      KD {kw.difficulty}
                    </span>
                  </div>
                  <div className="flex items-center justify-between pt-1 border-t border-line">
                    <span className="text-[11px] text-mute font-mono">
                      {kw.volume}/mo • {kw.intent}
                    </span>
                    <Link
                      href={`/dashboard?tab=editor&domain=${encodeURIComponent(
                        report.domain
                      )}&auditId=${encodeURIComponent(
                        report.id
                      )}&keyword=${encodeURIComponent(
                        kw.keyword
                      )}&autoGenerate=1`}
                      className="no-print text-[11px] font-bold text-accent hover:underline"
                    >
                      + Write AI Article →
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right 8 Cols: Active Suggestion & Uninflated Point Checklist */}
          <div className="lg:col-span-8 bg-card rounded-3xl border border-line p-6 sm:p-8 sp-card-shadow text-ink">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
              <div>
                <h3 className="text-lg font-bold text-ink font-display">
                  Uninflated Point-by-Point Diagnostic Checklist
                </h3>
                <p className="text-xs text-mute mt-0.5">
                  Every check displays exact points earned vs. maximum possible
                  points — zero fake or inflated scoring.
                </p>
              </div>

              <div className="no-print flex items-center gap-1.5 bg-stage p-1 rounded-xl text-xs font-semibold border border-line">
                {(["all", "critical", "warning", "pass"] as const).map(
                  (sev) => (
                    <button
                      key={sev}
                      onClick={() => setFilterSeverity(sev)}
                      className={`px-3 py-1.5 rounded-lg capitalize transition cursor-pointer ${
                        filterSeverity === sev
                          ? "bg-ink text-paper shadow-xs"
                          : "text-mute hover:text-ink"
                      }`}
                    >
                      {sev}
                    </button>
                  )
                )}
              </div>
            </div>

            <div className="space-y-4">
              {filteredChecks.map((chk) => (
                <div
                  key={chk.id}
                  className="print-avoid-break p-4 rounded-2xl border border-line bg-stage space-y-3 text-ink"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      {chk.severity === "pass" ? (
                        <span className="w-5 h-5 rounded-full bg-emerald-500 text-white flex items-center justify-center shrink-0 mt-0.5 text-xs font-bold">
                          ✓
                        </span>
                      ) : chk.severity === "critical" ? (
                        <span className="w-5 h-5 rounded-full bg-rose-500 text-white flex items-center justify-center shrink-0 mt-0.5 text-xs font-bold">
                          ✕
                        </span>
                      ) : (
                        <span className="w-5 h-5 rounded-full bg-amber-500 text-white flex items-center justify-center shrink-0 mt-0.5 text-xs font-bold">
                          !
                        </span>
                      )}
                      <div>
                        <div className="text-sm font-bold text-ink font-display">
                          {chk.title}
                        </div>
                        <p className="text-xs text-mute mt-0.5 leading-relaxed">
                          {chk.description}
                        </p>
                        {chk.currentValue && (
                          <div className="mt-1.5 text-[11px] text-mute font-mono break-all">
                            <strong className="text-ink">Detected:</strong> {chk.currentValue}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {typeof chk.pointsEarned === "number" &&
                        typeof chk.pointsMax === "number" && (
                          <span
                            className={`px-2 py-0.5 rounded-full font-mono text-[11px] font-bold border ${
                              chk.severity === "pass"
                                ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                                : chk.severity === "warning"
                                ? "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30"
                                : "bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30"
                            }`}
                          >
                            +{chk.pointsEarned}/{chk.pointsMax} pts
                          </span>
                        )}
                      <span className="px-2.5 py-0.5 rounded-full bg-card border border-line text-mute text-[10px] font-mono font-bold uppercase">
                        {chk.pillar}
                      </span>
                    </div>
                  </div>

                  {chk.codeSnippet && (
                    <div className="pl-8">
                      <div className="rounded-xl bg-night text-[#f3f0e8] p-3.5 text-xs font-mono relative border border-[#2a2a2c]">
                        <div className="flex items-center justify-between text-[10px] text-[#8a8984] mb-1.5 font-sans">
                          <span>Recommended Fix Snippet</span>
                          <div className="flex items-center gap-3">
                            {chk.severity !== "pass" && (
                              <Link
                                href={`/dashboard?tab=editor&domain=${encodeURIComponent(
                                  report.domain
                                )}&auditId=${encodeURIComponent(
                                  report.id
                                )}&keyword=${encodeURIComponent(
                                  chk.fixKeyword ||
                                    report.keywords?.[0]?.keyword ||
                                    report.domain
                                )}&autoGenerate=1`}
                                className="no-print text-accent hover:underline font-semibold"
                              >
                                ✨ Generate AI Fix Article →
                              </Link>
                            )}
                            <button
                              onClick={() =>
                                handleCopyText(chk.id, chk.codeSnippet!)
                              }
                              className="no-print text-accent hover:underline cursor-pointer"
                            >
                              {copiedIndex === chk.id ? "Copied!" : "Copy Code"}
                            </button>
                          </div>
                        </div>
                        <pre className="overflow-x-auto whitespace-pre-wrap">
                          {chk.codeSnippet}
                        </pre>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Remediation Action Plan */}
        <section className="no-print bg-card rounded-3xl border border-line p-6 sp-card-shadow space-y-4 text-ink">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-accent">
                Client Deliverable Tracker
              </span>
              <h3 className="text-base font-bold font-display text-ink">
                Remediation Action Plan
              </h3>
            </div>
            <button
              type="button"
              onClick={handleGenerateTasksFromChecks}
              disabled={generatingTasks}
              className="sp-btn sp-btn-primary text-xs px-3.5 py-2 cursor-pointer disabled:opacity-60"
            >
              {generatingTasks
                ? "Creating Tasks..."
                : "Generate Tasks from Failing Checks"}
            </button>
          </div>

          {actionTasks.length === 0 ? (
            <p className="text-xs text-mute">
              Generate an actionable checklist from this report&apos;s failing checks so your team and client portal can track remediation progress.
            </p>
          ) : (
            <div className="divide-y divide-line">
              {actionTasks.map((task) => {
                const commentsForTask = taskComments.filter(
                  (c) => c.task_id === task.id
                );
                const clientApproved = commentsForTask.some((c) => c.approved);
                const isReplying = replyTaskId === task.id;
                return (
                  <div key={task.id} className="py-3 space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="font-semibold text-ink truncate">
                          {task.title}
                        </div>
                        <div className="text-[10px] font-mono text-mute">
                          {task.pillar} • {task.severity}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {clientApproved && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 font-mono text-[10px] font-bold">
                            ✓ Client Approved
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setReplyTaskId(isReplying ? null : task.id)
                          }
                          className="px-2.5 py-1 rounded-full border border-line bg-stage text-[10px] font-semibold hover:bg-card cursor-pointer"
                        >
                          {isReplying ? "Cancel" : `Notes (${commentsForTask.length})`}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCycleTaskStatus(task.id, task.status)}
                          className={`px-2.5 py-1 rounded-full font-mono text-[10px] font-bold uppercase border cursor-pointer ${
                            task.status === "done"
                              ? "bg-emerald-500/15 text-emerald-600 border-emerald-500/30"
                              : task.status === "in_progress"
                              ? "bg-amber-500/15 text-amber-600 border-amber-500/30"
                              : "bg-stage text-mute border-line"
                          }`}
                        >
                          {task.status.replace("_", " ")}
                        </button>
                      </div>
                    </div>

                    {commentsForTask.length > 0 && (
                      <div className="pl-3 space-y-1.5">
                        {commentsForTask.map((c) => (
                          <div
                            key={c.id}
                            className="p-2.5 rounded-xl bg-stage border border-line text-[11px] space-y-0.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-ink">
                                {c.author_name}{" "}
                                <span className="font-mono text-[9px] uppercase px-1.5 py-0.5 rounded bg-card border border-line text-mute">
                                  {c.author_role}
                                </span>
                              </span>
                              <span className="text-[10px] font-mono text-mute">
                                {new Date(c.created_at).toLocaleDateString()}
                              </span>
                            </div>
                            <div className="text-mute">{c.body}</div>
                          </div>
                        ))}
                      </div>
                    )}

                    {isReplying && (
                      <div className="pl-3 flex items-center gap-2">
                        <input
                          type="text"
                          value={replyBody}
                          onChange={(e) => setReplyBody(e.target.value)}
                          placeholder="Reply to client feedback..."
                          className="flex-1 px-3 py-1.5 rounded-xl border border-line bg-stage text-xs text-ink focus:outline-none focus:border-accent"
                        />
                        <button
                          type="button"
                          disabled={postingReply || !replyBody.trim()}
                          onClick={() => handlePostAgencyReply(task.id)}
                          className="px-3 py-1.5 rounded-xl bg-accent text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                        >
                          {postingReply ? "Sending..." : "Reply"}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* White-Label Report Footer */}
        <footer className="bg-card rounded-2xl border border-line p-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-mute">
          <div>
            {whiteLabelPreview
              ? whiteLabel.footerNote
              : "Generated by Seospace AI Growth Engine — Real-time DOM Extraction, SEO, CRO & Compliance Diagnostics."}
          </div>
          {!whiteLabel.hidePoweredBy && (
            <Link
              href="/"
              className="font-bold text-accent hover:underline shrink-0"
            >
              Powered by Seospace AI ↗
            </Link>
          )}
        </footer>
      </div>
    <PlanUpgradeModal
        isOpen={showUpgradeModal}
        onClose={() => setShowUpgradeModal(false)}
        currentPlan={user.plan}
        creditsUsed={user.creditsUsed}
        creditsLimit={user.creditsLimit}
        reason={upgradeReason}
        lockedFeatureName={upgradeReason === "feature_locked" ? "White-Label PDF Branding" : undefined}
        targetPlan={upgradeReason === "feature_locked" ? "agency" : "pro"}
      />

      {emailModalOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center p-4 bg-night/75 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Email Audit Report"
        >
          <div className="w-full max-w-md rounded-3xl bg-card border border-line p-6 shadow-2xl space-y-4 text-ink">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-accent" />
                <h3 className="text-base font-bold font-display">
                  Email Audit Report
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEmailModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-stage text-mute hover:text-ink cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-mute leading-relaxed">
              Send a branded summary of <strong>{report.domain}</strong> (
              <strong>{report.overallScore}/100</strong>) via Seospace Resend.{" "}
              {whiteLabelPreview ? (
                <span className="text-accent font-semibold">
                  White-Label ON — recipient receives your branded Client Portal link (no login required).
                </span>
              ) : (
                <span>Recipient receives the direct interactive report link.</span>
              )}
            </p>
            <form onSubmit={handleSendReportEmail} className="space-y-3">
              <div>
                <label
                  htmlFor="report-email-recipient"
                  className="block text-[11px] font-mono uppercase text-mute mb-1"
                >
                  Recipient Email
                </label>
                <input
                  id="report-email-recipient"
                  type="email"
                  required
                  value={emailRecipient}
                  onChange={(e) => setEmailRecipient(e.target.value)}
                  placeholder="client@company.com"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-stage text-xs text-ink focus:outline-none focus:border-accent"
                />
              </div>

              {emailFeedback && (
                <div
                  className={`p-3 rounded-xl text-xs font-semibold ${
                    emailFeedback.ok
                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30"
                      : "bg-rose-500/15 text-rose-600 border border-rose-500/30"
                  }`}
                >
                  {emailFeedback.text}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEmailModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-line bg-stage text-xs font-semibold cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={emailSending}
                  className="px-4 py-2 rounded-xl bg-accent text-[#141413] text-xs font-bold inline-flex items-center gap-1.5 hover:opacity-90 disabled:opacity-60 cursor-pointer"
                >
                  {emailSending ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Mail className="w-3.5 h-3.5" />
                  )}
                  <span>{emailSending ? "Sending..." : "Send Email"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      </div>
    </div>
  );
}

export default function AuditReportPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-paper" />}>
      <ReportContent />
    </Suspense>
  );
}
