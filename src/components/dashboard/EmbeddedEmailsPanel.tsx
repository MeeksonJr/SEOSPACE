"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Loader2, Mail, RefreshCw } from "lucide-react";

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

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/email/logs", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setLogs(Array.isArray(data?.logs) ? data.logs : []);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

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
          onClick={loadLogs}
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
