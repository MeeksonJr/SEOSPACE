"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  BellRing,
  CheckCircle2,
  Loader2,
  Mail,
  Plus,
  RefreshCw,
  Send,
  Trash2,
} from "lucide-react";

interface DigestScheduleRow {
  id: string;
  recipient_email: string;
  domain: string;
  cadence: "weekly" | "monthly";
  alert_drop_threshold: number;
  enabled: boolean;
  last_sent_at?: string | null;
  created_at: string;
}

interface EmailLogRow {
  id: string;
  resend_id: string | null;
  to_email: string;
  subject: string;
  template_type: string;
  related_slug: string | null;
  status: string;
  delivered_at?: string | null;
  opened_at?: string | null;
  clicked_at?: string | null;
  bounced_at?: string | null;
  created_at: string;
}

function getStatusBadgeClass(status: string): string {
  const s = status.toLowerCase();
  if (s === "clicked") return "bg-violet-500/15 text-violet-600";
  if (s === "opened") return "bg-blue-500/15 text-blue-600";
  if (s === "bounced" || s === "complained") return "bg-red-500/15 text-red-600";
  if (s === "delivered") return "bg-emerald-500/15 text-emerald-600";
  return "bg-emerald-500/10 text-emerald-700";
}

export function EmbeddedEmailsPanel() {
  const [logs, setLogs] = useState<EmailLogRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [schedules, setSchedules] = useState<DigestScheduleRow[]>([]);
  const [schedulesLoading, setSchedulesLoading] = useState(true);
  const [recipientEmail, setRecipientEmail] = useState("");
  const [domain, setDomain] = useState("");
  const [cadence, setCadence] = useState<"weekly" | "monthly">("weekly");
  const [alertDropThreshold, setAlertDropThreshold] = useState(5);
  const [creating, setCreating] = useState(false);
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setSchedulesLoading(true);
    try {
      const [logsRes, digRes] = await Promise.all([
        fetch("/api/email/logs", { cache: "no-store" }),
        fetch("/api/digests", { cache: "no-store" }),
      ]);
      if (logsRes.ok) {
        const data = await logsRes.json();
        setLogs(Array.isArray(data?.logs) ? data.logs : []);
      }
      if (digRes.ok) {
        const data = await digRes.json();
        setSchedules(Array.isArray(data?.schedules) ? data.schedules : []);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
      setSchedulesLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  async function handleCreateSchedule(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    setCreating(true);
    try {
      const res = await fetch("/api/digests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipientEmail,
          domain,
          cadence,
          alertDropThreshold,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ ok: false, text: data?.error || "Failed to add schedule." });
      } else {
        setRecipientEmail("");
        setDomain("");
        setFeedback({ ok: true, text: "Digest schedule saved." });
        void loadAll();
      }
    } catch {
      setFeedback({ ok: false, text: "Network error saving schedule." });
    } finally {
      setCreating(false);
    }
  }

  async function handleSendNow(id: string) {
    setFeedback(null);
    setSendingId(id);
    try {
      const res = await fetch("/api/digests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "send_now", id }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ ok: false, text: data?.error || "Failed to send digest." });
      } else {
        setFeedback({ ok: true, text: "Digest email sent via Resend!" });
        void loadAll();
      }
    } catch {
      setFeedback({ ok: false, text: "Network error sending digest." });
    } finally {
      setSendingId(null);
    }
  }

  async function handleToggleSchedule(row: DigestScheduleRow) {
    const nextEnabled = !row.enabled;
    setSchedules((prev) =>
      prev.map((s) => (s.id === row.id ? { ...s, enabled: nextEnabled } : s))
    );
    await fetch("/api/digests", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: row.id, enabled: nextEnabled }),
    }).catch(() => {});
  }

  async function handleDeleteSchedule(id: string) {
    setSchedules((prev) => prev.filter((s) => s.id !== id));
    await fetch(`/api/digests?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    }).catch(() => {});
  }

  return (
    <div className="w-full px-5 sm:px-8 py-6 space-y-6 text-ink">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-accent">
            Resend Transactional Delivery Log
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold text-ink font-display mt-0.5">
            Emails &amp; Deliveries
          </h1>
          <p className="text-xs sm:text-sm text-mute mt-1">
            Audit trail of welcome emails, Stripe plan confirmations, lead alerts, and client reports sent from <code className="font-mono text-accent">seospace.pro</code>.
          </p>
        </div>

        <button
          type="button"
          onClick={loadAll}
          disabled={loading}
          className="sp-btn sp-btn-ghost text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
        >
          {loading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <RefreshCw className="w-3.5 h-3.5" />
          )}
          <span>Refresh</span>
        </button>
      </div>

      {/* Scheduled Client Digests & Score Regression Alerts */}
      <section className="rounded-3xl border border-line bg-card p-6 sp-card-shadow space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BellRing className="w-4 h-4 text-accent" />
            <div>
              <h2 className="text-base font-bold font-display text-ink">
                Scheduled Client Digests &amp; Score Regression Alerts
              </h2>
              <p className="text-[11px] text-mute">
                Automatically email white-labeled performance digests every Monday (or monthly) and trigger instant alerts if a re-scan drops by your threshold.
              </p>
            </div>
          </div>
        </div>

        <form
          onSubmit={handleCreateSchedule}
          className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center"
        >
          <input
            type="email"
            required
            value={recipientEmail}
            onChange={(e) => setRecipientEmail(e.target.value)}
            placeholder="client@agency.com"
            className="sm:col-span-4 px-3.5 py-2 rounded-xl border border-line bg-stage text-ink text-xs focus:outline-none focus:border-accent"
          />
          <input
            type="text"
            required
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
            placeholder="clientdomain.com"
            className="sm:col-span-3 px-3.5 py-2 rounded-xl border border-line bg-stage text-ink text-xs focus:outline-none focus:border-accent"
          />
          <select
            value={cadence}
            onChange={(e) =>
              setCadence(e.target.value === "monthly" ? "monthly" : "weekly")
            }
            className="sm:col-span-2 px-3 py-2 rounded-xl border border-line bg-stage text-ink text-xs focus:outline-none focus:border-accent"
          >
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
          </select>
          <div className="sm:col-span-1 flex items-center gap-1">
            <input
              type="number"
              min={1}
              max={50}
              value={alertDropThreshold}
              onChange={(e) => setAlertDropThreshold(Number(e.target.value) || 5)}
              title="Alert if score drops by at least this many points"
              className="w-full px-2.5 py-2 rounded-xl border border-line bg-stage text-ink text-xs font-mono focus:outline-none focus:border-accent"
            />
          </div>
          <button
            type="submit"
            disabled={creating}
            className="sm:col-span-2 sp-btn sp-btn-primary text-xs py-2 px-3 inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{creating ? "Saving..." : "Add Schedule"}</span>
          </button>
        </form>

        {feedback && (
          <div
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold ${
              feedback.ok
                ? "bg-emerald-500/10 text-emerald-700 border border-emerald-500/30"
                : "bg-rose-500/10 text-rose-700 border border-rose-500/30"
            }`}
          >
            {feedback.text}
          </div>
        )}

        {schedulesLoading && schedules.length === 0 ? (
          <div className="text-xs text-mute">Loading schedules...</div>
        ) : schedules.length === 0 ? (
          <div className="text-xs text-mute">
            No digest schedules configured yet. Add a client email and domain above, then click <strong>Send Now</strong> to test delivery.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-line text-[10px] font-mono uppercase text-mute">
                  <th className="py-2 pr-4">Recipient</th>
                  <th className="py-2 pr-4">Domain</th>
                  <th className="py-2 pr-4">Cadence</th>
                  <th className="py-2 pr-4">Drop Alert</th>
                  <th className="py-2 pr-4">Last Sent</th>
                  <th className="py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {schedules.map((row) => (
                  <tr key={row.id}>
                    <td className="py-2.5 pr-4 font-semibold text-ink">
                      {row.recipient_email}
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-ink">{row.domain}</td>
                    <td className="py-2.5 pr-4 uppercase font-mono text-[10px]">
                      {row.cadence}
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-[11px] text-mute">
                      ≥ {row.alert_drop_threshold} pts
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-[11px] text-mute">
                      {row.last_sent_at
                        ? new Date(row.last_sent_at).toLocaleString()
                        : "Never"}
                    </td>
                    <td className="py-2.5 text-right space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleSendNow(row.id)}
                        disabled={sendingId === row.id}
                        className="px-2.5 py-1 rounded-lg bg-accent text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                      >
                        <Send className="w-3 h-3" />
                        <span>{sendingId === row.id ? "Sending..." : "Send Now"}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleSchedule(row)}
                        className={`px-2.5 py-1 rounded-lg border text-[11px] font-mono font-bold cursor-pointer ${
                          row.enabled
                            ? "border-emerald-500/40 text-emerald-700 bg-emerald-500/10"
                            : "border-line text-mute bg-stage"
                        }`}
                      >
                        {row.enabled ? "Active" : "Paused"}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteSchedule(row.id)}
                        title="Delete schedule"
                        className="p-1.5 rounded-lg border border-line text-mute hover:text-rose-600 cursor-pointer inline-flex items-center"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {loading && logs.length === 0 ? (
        <div className="rounded-3xl border border-line bg-card p-10 text-center text-xs text-mute">
          Loading email delivery logs...
        </div>
      ) : logs.length === 0 ? (
        <div className="rounded-3xl border border-line bg-card p-10 text-center space-y-3 sp-card-shadow">
          <Mail className="w-8 h-8 text-accent mx-auto" />
          <div className="text-base font-bold font-display text-ink">
            No emails logged yet
          </div>
          <p className="text-xs text-mute max-w-md mx-auto leading-relaxed">
            Whenever you email an audit report from any Report page (<strong>Export ▾ → Email Report</strong>), capture a widget lead, or upgrade your plan, every delivery from <code className="font-mono">noreply@seospace.pro</code> is recorded here.
          </p>
        </div>
      ) : (
        <div className="bg-card rounded-3xl border border-line overflow-x-auto sp-card-shadow">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-stage border-b border-line text-[11px] font-mono uppercase text-mute">
                <th className="py-3 px-4">Recipient</th>
                <th className="py-3 px-4">Subject</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Sent At</th>
                <th className="py-3 px-4">Resend ID</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {logs.map((row) => (
                <tr key={row.id} className="hover:bg-stage/50">
                  <td className="py-3 px-4 font-semibold text-ink">
                    {row.to_email}
                  </td>
                  <td className="py-3 px-4 text-ink max-w-xs truncate">
                    {row.subject}
                  </td>
                  <td className="py-3 px-4">
                    <span className="px-2 py-0.5 rounded-full bg-stage border border-line font-mono text-[10px] uppercase">
                      {row.template_type}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-mono font-bold text-[10px] ${getStatusBadgeClass(row.status)}`}>
                      <CheckCircle2 className="w-3 h-3" />
                      {row.status}
                    </span>
                    {row.clicked_at ? (
                      <div className="text-[10px] font-mono text-mute mt-0.5">
                        Clicked {new Date(row.clicked_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      </div>
                    ) : row.opened_at ? (
                      <div className="text-[10px] font-mono text-mute mt-0.5">
                        Opened {new Date(row.opened_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      </div>
                    ) : null}
                  </td>
                  <td className="py-3 px-4 font-mono text-mute whitespace-nowrap">
                    {new Date(row.created_at).toLocaleString()}
                  </td>
                  <td className="py-3 px-4 font-mono text-[11px] text-mute">
                    {row.resend_id || "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
