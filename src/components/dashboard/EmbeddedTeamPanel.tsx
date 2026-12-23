"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Loader2,
  Mail,
  RefreshCw,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";

interface TeamMemberRow {
  id: string;
  member_email: string;
  member_name: string | null;
  role: "strategist" | "developer" | "viewer" | "admin";
  status: "invited" | "active";
  invited_at: string;
}

export function EmbeddedTeamPanel() {
  const [members, setMembers] = useState<TeamMemberRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"strategist" | "developer" | "viewer" | "admin">(
    "strategist"
  );
  const [inviting, setInviting] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(
    null
  );

  const loadMembers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/team", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setMembers(Array.isArray(data?.members) ? data.members : []);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMembers();
  }, [loadMembers]);

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    setInviting(true);
    try {
      const res = await fetch("/api/team", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, role }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ ok: false, text: data?.error || "Failed to send invite." });
      } else {
        setName("");
        setEmail("");
        setFeedback({
          ok: true,
          text: `Invitation email sent to ${data?.member?.member_email || email} via Resend!`,
        });
        void loadMembers();
      }
    } catch {
      setFeedback({ ok: false, text: "Network error sending team invite." });
    } finally {
      setInviting(false);
    }
  }

  async function handleRoleChange(id: string, nextRole: TeamMemberRow["role"]) {
    setMembers((prev) =>
      prev.map((m) => (m.id === id ? { ...m, role: nextRole } : m))
    );
    await fetch("/api/team", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, role: nextRole }),
    }).catch(() => {});
  }

  async function handleRevoke(id: string) {
    setMembers((prev) => prev.filter((m) => m.id !== id));
    await fetch(`/api/team?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    }).catch(() => {});
  }

  return (
    <div className="w-full px-5 sm:px-8 py-6 space-y-6 text-ink">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-accent">
            Multi-Seat Agency Collaboration
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold text-ink font-display mt-0.5">
            Team &amp; Seats
          </h1>
          <p className="text-xs sm:text-sm text-mute mt-1">
            Invite SEO strategists, developers, and client viewers to collaborate on audits and remediation tasks.
          </p>
        </div>

        <button
          type="button"
          onClick={loadMembers}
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

      {/* Invite Form */}
      <section className="rounded-3xl border border-line bg-card p-6 sp-card-shadow space-y-4">
        <div className="flex items-center gap-2">
          <UserPlus className="w-4 h-4 text-accent" />
          <h2 className="text-base font-bold font-display text-ink">
            Invite Team Member
          </h2>
        </div>

        <form
          onSubmit={handleInvite}
          className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center"
        >
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Teammate Name (e.g. Jordan Lee)"
            className="sm:col-span-3 px-3.5 py-2.5 rounded-xl border border-line bg-stage text-ink text-xs focus:outline-none focus:border-accent"
          />
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="teammate@agency.com"
            className="sm:col-span-4 px-3.5 py-2.5 rounded-xl border border-line bg-stage text-ink text-xs focus:outline-none focus:border-accent"
          />
          <select
            value={role}
            onChange={(e) =>
              setRole(e.target.value as TeamMemberRow["role"])
            }
            className="sm:col-span-3 px-3 py-2.5 rounded-xl border border-line bg-stage text-ink text-xs focus:outline-none focus:border-accent"
          >
            <option value="strategist">SEO Strategist</option>
            <option value="developer">Developer</option>
            <option value="viewer">Client Viewer</option>
            <option value="admin">Workspace Admin</option>
          </select>
          <button
            type="submit"
            disabled={inviting}
            className="sm:col-span-2 sp-btn sp-btn-primary text-xs py-2.5 px-3 inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <Mail className="w-3.5 h-3.5" />
            <span>{inviting ? "Sending..." : "Send Invite"}</span>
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
      </section>

      {/* Members Table */}
      {loading && members.length === 0 ? (
        <div className="rounded-3xl border border-line bg-card p-10 text-center text-xs text-mute">
          Loading team seats...
        </div>
      ) : members.length === 0 ? (
        <div className="rounded-3xl border border-line bg-card p-10 text-center space-y-3 sp-card-shadow">
          <Users className="w-8 h-8 text-accent mx-auto" />
          <div className="text-base font-bold font-display text-ink">
            No team seats invited yet
          </div>
          <p className="text-xs text-mute max-w-md mx-auto leading-relaxed">
            Invite strategists, developers, or clients above. They&apos;ll receive a branded invitation from <code className="font-mono">noreply@seospace.pro</code>.
          </p>
        </div>
      ) : (
        <div className="bg-card rounded-3xl border border-line overflow-x-auto sp-card-shadow">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-stage border-b border-line text-[11px] font-mono uppercase text-mute">
                <th className="py-3 px-4">Member</th>
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Invited</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {members.map((m) => (
                <tr key={m.id} className="hover:bg-stage/50">
                  <td className="py-3 px-4">
                    <div className="font-semibold text-ink">
                      {m.member_name || m.member_email.split("@")[0]}
                    </div>
                    <div className="text-[11px] font-mono text-mute">
                      {m.member_email}
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <select
                      value={m.role}
                      onChange={(e) =>
                        handleRoleChange(
                          m.id,
                          e.target.value as TeamMemberRow["role"]
                        )
                      }
                      className="px-2.5 py-1 rounded-lg border border-line bg-stage text-ink text-xs font-mono"
                    >
                      <option value="strategist">SEO Strategist</option>
                      <option value="developer">Developer</option>
                      <option value="viewer">Client Viewer</option>
                      <option value="admin">Workspace Admin</option>
                    </select>
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-mono font-bold text-[10px] ${
                        m.status === "active"
                          ? "bg-emerald-500/15 text-emerald-600"
                          : "bg-amber-500/15 text-amber-700"
                      }`}
                    >
                      {m.status === "active" ? (
                        <CheckCircle2 className="w-3 h-3" />
                      ) : (
                        <Clock className="w-3 h-3" />
                      )}
                      {m.status}
                    </span>
                  </td>
                  <td className="py-3 px-4 font-mono text-mute whitespace-nowrap">
                    {new Date(m.invited_at).toLocaleDateString()}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => handleRevoke(m.id)}
                      className="px-2.5 py-1 rounded-lg border border-line text-mute hover:text-rose-600 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Revoke</span>
                    </button>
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
