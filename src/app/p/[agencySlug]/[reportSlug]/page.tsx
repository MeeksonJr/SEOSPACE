"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Printer,
  TrendingUp,
  XCircle,
} from "lucide-react";

interface PortalSnapshot {
  id: string;
  overall_score: number;
  created_at: string;
}

interface PortalTask {
  id: string;
  title: string;
  pillar: string;
  severity: string;
  status: "todo" | "in_progress" | "done";
}

interface PortalComment {
  id: string;
  task_id: string;
  author_name: string;
  author_role: string;
  body: string;
  approved: boolean;
  created_at: string;
}

interface PortalAgency {
  agency_name: string;
  agency_slug?: string;
  logo_text?: string;
  primary_color?: string;
  accent_color?: string;
  cta_text?: string;
  cta_url?: string;
  contact_email?: string;
  footer_note?: string;
  hide_powered_by?: boolean;
}

interface PortalReport {
  id: string;
  domain: string;
  url: string;
  overallScore: number;
  letterGrade: string;
  executiveSummary?: string;
  pillars?: Record<string, { label?: string; score?: number }>;
  checks?: Array<{
    id?: string;
    title: string;
    pillar?: string;
    status: "pass" | "warning" | "fail";
    recommendation?: string;
  }>;
}

export default function BrandedClientPortalPage() {
  const params = useParams<{ agencySlug: string; reportSlug: string }>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [agency, setAgency] = useState<PortalAgency | null>(null);
  const [report, setReport] = useState<PortalReport | null>(null);
  const [snapshots, setSnapshots] = useState<PortalSnapshot[]>([]);
  const [tasks, setTasks] = useState<PortalTask[]>([]);
  const [comments, setComments] = useState<PortalComment[]>([]);
  const [activeCommentTaskId, setActiveCommentTaskId] = useState<string | null>(null);
  const [commentAuthor, setCommentAuthor] = useState("");
  const [commentBody, setCommentBody] = useState("");
  const [commentApproved, setCommentApproved] = useState(false);
  const [postingComment, setPostingComment] = useState(false);

  async function handlePostClientComment(taskId: string) {
    if (!report || !commentAuthor.trim() || !commentBody.trim()) return;
    setPostingComment(true);
    try {
      const res = await fetch("/api/tasks/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          taskId,
          auditId: report.id,
          authorName: commentAuthor.trim(),
          body: commentBody.trim(),
          approved: commentApproved,
        }),
      });
      const data = await res.json();
      if (res.ok && data?.comment) {
        setComments((prev) => [...prev, data.comment]);
        setCommentBody("");
        setCommentApproved(false);
        setActiveCommentTaskId(null);
      }
    } finally {
      setPostingComment(false);
    }
  }

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await fetch(
          `/api/portal/${encodeURIComponent(params.agencySlug)}/${encodeURIComponent(params.reportSlug)}`,
          { cache: "no-store" }
        );
        const data = await res.json();
        if (!active) return;
        if (!res.ok) {
          setError(data?.error || "Portal report not found.");
        } else {
          setAgency(data.agency);
          setReport(data.report);
          setSnapshots(Array.isArray(data.snapshots) ? data.snapshots : []);
          setTasks(Array.isArray(data.tasks) ? data.tasks : []);
          setComments(Array.isArray(data.comments) ? data.comments : []);
        }
      } catch {
        if (active) setError("Unable to load client portal.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [params.agencySlug, params.reportSlug]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#efece4] flex items-center justify-center text-sm font-mono text-[#58544c]">
        Loading client audit portal...
      </div>
    );
  }

  if (error || !report || !agency) {
    return (
      <div className="min-h-screen bg-[#efece4] flex flex-col items-center justify-center p-6 text-center space-y-4">
        <div className="text-xl font-bold text-[#141413]">
          {error || "Client Report Not Found"}
        </div>
        <Link
          href="/"
          className="px-4 py-2 rounded-full bg-[#141413] text-[#f3f0e8] text-xs font-bold"
        >
          Return Home
        </Link>
      </div>
    );
  }

  const primaryColor = agency.primary_color || "#ff4d14";
  const accentColor = agency.accent_color || "#141413";
  const doneCount = tasks.filter((t) => t.status === "done").length;
  const inProgressCount = tasks.filter((t) => t.status === "in_progress").length;
  const todoCount = tasks.filter((t) => t.status === "todo").length;

  const firstScore = snapshots[0]?.overall_score ?? report.overallScore;
  const latestScore =
    snapshots[snapshots.length - 1]?.overall_score ?? report.overallScore;
  const scoreDelta = latestScore - firstScore;

  const pillarList = Object.entries(report.pillars || {});
  const findings = (report.checks || []).filter((c) => c.status !== "pass").slice(0, 10);

  return (
    <div className="min-h-screen bg-[#efece4] print:bg-white print:min-h-0 text-[#141413] font-sans">
      <header className="sticky top-0 z-30 bg-[#faf8f3]/95 backdrop-blur-md border-b border-[#d3cec1] print:hidden">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span
              className="w-8 h-8 rounded-xl flex items-center justify-center text-white font-extrabold text-sm shrink-0"
              style={{ backgroundColor: primaryColor }}
            >
              {(agency.agency_name || "A").charAt(0).toUpperCase()}
            </span>
            <div className="min-w-0">
              <div className="font-bold text-sm truncate">
                {agency.agency_name}
              </div>
              <div className="text-[11px] font-mono text-[#58544c] truncate">
                Client Performance Portal • {report.domain}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3.5 py-2 rounded-full border border-[#d3cec1] bg-white text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#efece4] transition cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Print / Save PDF</span>
            </button>
            {agency.cta_url && (
              <a
                href={agency.cta_url}
                target="_blank"
                rel="noopener noreferrer"
                style={{ backgroundColor: primaryColor }}
                className="px-4 py-2 rounded-full text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs hover:opacity-90 transition"
              >
                <span>{agency.cta_text || "Book Strategy Call"}</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-5 sm:px-8 py-8 space-y-6 print-full print:py-2">
        {/* Hero Score Card */}
        <section className="print-avoid-break rounded-3xl border border-[#d3cec1] bg-[#faf8f3] print:bg-white p-6 sm:p-8 shadow-xs print:shadow-none grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-4 flex flex-col items-center justify-center p-6 rounded-2xl bg-[#e4e0d5] border border-[#d3cec1] text-center">
            <span className="text-[11px] font-mono uppercase tracking-wider text-[#58544c] font-bold">
              Overall Health Score
            </span>
            <div
              className="text-5xl font-extrabold mt-2"
              style={{ color: accentColor }}
            >
              {report.overallScore}
              <span className="text-xl text-[#58544c] font-semibold">/100</span>
            </div>
            <div className="mt-2 px-3 py-1 rounded-full bg-white border border-[#d3cec1] text-xs font-mono font-bold">
              Grade {report.letterGrade}
            </div>
          </div>

          <div className="lg:col-span-8 space-y-3">
            <div className="text-[11px] font-mono font-bold uppercase tracking-wider" style={{ color: primaryColor }}>
              Executive Summary
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              {report.domain} — Growth &amp; Technical Audit
            </h1>
            <p className="text-sm text-[#58544c] leading-relaxed">
              {report.executiveSummary ||
                `Live 5-pillar diagnostic audit prepared by ${agency.agency_name}.`}
            </p>
          </div>
        </section>

        {/* 5 Pillars */}
        {pillarList.length > 0 && (
          <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 print:grid-cols-5 gap-3">
            {pillarList.map(([key, val]) => (
              <div
                key={key}
                className="print-avoid-break rounded-2xl border border-[#d3cec1] bg-[#faf8f3] print:bg-white p-4 space-y-1.5"
              >
                <div className="text-[11px] font-mono uppercase text-[#58544c] truncate">
                  {val?.label || key}
                </div>
                <div className="text-2xl font-extrabold text-[#141413]">
                  {val?.score ?? 0}
                  <span className="text-xs font-normal text-[#58544c]">/100</span>
                </div>
              </div>
            ))}
          </section>
        )}

        {/* Score Progression Timeline */}
        <section className="print-avoid-break rounded-3xl border border-[#d3cec1] bg-[#faf8f3] print:bg-white p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4" style={{ color: primaryColor }} />
              <h2 className="text-base font-bold">Score Progression Timeline</h2>
            </div>
            {snapshots.length > 1 && (
              <span
                className={`px-2.5 py-1 rounded-full text-xs font-mono font-bold ${
                  scoreDelta >= 0
                    ? "bg-emerald-500/15 text-emerald-700"
                    : "bg-rose-500/15 text-rose-700"
                }`}
              >
                {scoreDelta >= 0 ? `+${scoreDelta}` : scoreDelta} pts since first scan
              </span>
            )}
          </div>

          {snapshots.length === 0 ? (
            <p className="text-xs text-[#58544c]">
              Initial baseline recorded at {report.overallScore}/100. Re-scan this domain to track score velocity over time.
            </p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
              {snapshots.map((snap) => (
                <div
                  key={snap.id}
                  className="rounded-2xl border border-[#d3cec1] bg-[#e4e0d5]/60 p-3 flex flex-col justify-between gap-2"
                >
                  <div className="text-[10px] font-mono text-[#58544c]">
                    {new Date(snap.created_at).toLocaleDateString()}
                  </div>
                  <div className="w-full h-16 bg-white rounded-xl border border-[#d3cec1] flex items-end p-1">
                    <div
                      className="w-full rounded-lg transition-all"
                      style={{
                        height: `${Math.max(12, Math.min(100, snap.overall_score))}%`,
                        backgroundColor: primaryColor,
                      }}
                    />
                  </div>
                  <div className="text-sm font-extrabold text-center font-mono">
                    {snap.overall_score}/100
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Remediation Progress Checklist */}
        <section className="rounded-3xl border border-[#d3cec1] bg-[#faf8f3] print:bg-white p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold">Remediation Progress Checklist</h2>
            <div className="flex items-center gap-2 text-[11px] font-mono">
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 font-bold">
                {doneCount} Done
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-700 font-bold">
                {inProgressCount} In Progress
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-[#e4e0d5] text-[#58544c] font-bold">
                {todoCount} To Do
              </span>
            </div>
          </div>

          {tasks.length === 0 ? (
            <p className="text-xs text-[#58544c]">
              No remediation tasks have been assigned to this client portal yet.
            </p>
          ) : (
            <div className="divide-y divide-[#d3cec1]">
              {tasks.map((task) => {
                const taskComments = comments.filter((c) => c.task_id === task.id);
                const isApproved = taskComments.some((c) => c.approved);
                const isFormOpen = activeCommentTaskId === task.id;
                return (
                  <div key={task.id} className="print-avoid-break py-3 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        {task.status === "done" ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        ) : task.status === "in_progress" ? (
                          <Clock className="w-4 h-4 text-amber-600 shrink-0" />
                        ) : (
                          <AlertTriangle className="w-4 h-4 text-[#58544c] shrink-0" />
                        )}
                        <div className="min-w-0">
                          <div className="font-semibold text-[#141413] truncate">
                            {task.title}
                          </div>
                          <div className="text-[10px] font-mono text-[#58544c]">
                            {task.pillar} • {task.severity}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {isApproved && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 font-mono text-[10px] font-bold">
                            ✓ Client Approved
                          </span>
                        )}
                        <span className="px-2.5 py-0.5 rounded-full border border-[#d3cec1] bg-white font-mono text-[10px] uppercase">
                          {task.status.replace("_", " ")}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setActiveCommentTaskId(isFormOpen ? null : task.id)
                          }
                          className="px-2.5 py-0.5 rounded-full border border-[#d3cec1] bg-[#e4e0d5] hover:bg-white font-semibold text-[10px] cursor-pointer print:hidden"
                        >
                          {isFormOpen ? "Cancel" : "Comment / Approve"}
                        </button>
                      </div>
                    </div>

                    {taskComments.length > 0 && (
                      <div className="pl-6 space-y-1.5">
                        {taskComments.map((c) => (
                          <div
                            key={c.id}
                            className="p-2.5 rounded-xl bg-white border border-[#d3cec1] text-[11px] space-y-0.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-[#141413]">
                                {c.author_name}{" "}
                                <span className="font-mono text-[9px] uppercase px-1.5 py-0.5 rounded bg-[#e4e0d5] text-[#58544c]">
                                  {c.author_role}
                                </span>
                              </span>
                              <span className="text-[10px] font-mono text-[#58544c]">
                                {new Date(c.created_at).toLocaleDateString()}
                              </span>
                            </div>
                            <div className="text-[#58544c]">{c.body}</div>
                          </div>
                        ))}
                      </div>
                    )}

                    {isFormOpen && (
                      <div className="pl-6 p-3 rounded-2xl bg-white border border-[#d3cec1] space-y-2.5 print:hidden">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            type="text"
                            value={commentAuthor}
                            onChange={(e) => setCommentAuthor(e.target.value)}
                            placeholder="Your Name (e.g. Sarah, Client)"
                            className="px-3 py-1.5 rounded-xl border border-[#d3cec1] bg-[#faf8f3] text-xs focus:outline-none"
                          />
                          <label className="flex items-center gap-2 text-xs font-semibold text-[#141413] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={commentApproved}
                              onChange={(e) => setCommentApproved(e.target.checked)}
                              className="w-4 h-4 accent-[#ff4d14]"
                            />
                            <span>Approve this deliverable</span>
                          </label>
                        </div>
                        <textarea
                          rows={2}
                          value={commentBody}
                          onChange={(e) => setCommentBody(e.target.value)}
                          placeholder="Leave feedback or approval notes for the agency..."
                          className="w-full px-3 py-1.5 rounded-xl border border-[#d3cec1] bg-[#faf8f3] text-xs focus:outline-none"
                        />
                        <div className="flex justify-end">
                          <button
                            type="button"
                            disabled={postingComment || !commentAuthor.trim() || !commentBody.trim()}
                            onClick={() => handlePostClientComment(task.id)}
                            style={{ backgroundColor: primaryColor }}
                            className="px-3.5 py-1.5 rounded-full text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                          >
                            {postingComment ? "Posting..." : "Post Feedback"}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Priority Findings */}
        {findings.length > 0 && (
          <section className="rounded-3xl border border-[#d3cec1] bg-[#faf8f3] print:bg-white p-6 space-y-3">
            <h2 className="text-base font-bold">Priority Audit Findings</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 print:grid-cols-2 gap-3">
              {findings.map((check, i) => (
                <div
                  key={check.id || i}
                  className="print-avoid-break p-4 rounded-2xl border border-[#d3cec1] bg-white space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#141413]">
                      {check.title}
                    </span>
                    {check.status === "fail" ? (
                      <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                    )}
                  </div>
                  {check.recommendation && (
                    <p className="text-[11px] text-[#58544c] leading-relaxed">
                      {check.recommendation}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}
      </main>

      <footer className="max-w-6xl mx-auto px-5 sm:px-8 py-8 text-center text-xs text-[#58544c] space-y-1">
        {agency.footer_note && <div>{agency.footer_note}</div>}
        {!agency.hide_powered_by && (
          <div className="font-mono text-[11px]">
            Powered by{" "}
            <Link href="/" className="underline hover:text-[#141413]">
              Seospace AI
            </Link>
          </div>
        )}
      </footer>
    </div>
  );
}
