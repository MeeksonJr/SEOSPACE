"use client";

import React from "react";
import Link from "next/link";
import {
  BarChart3,
  BookOpen,
  Code,
  CreditCard,
  FileText,
  Globe,
  Home,
  Layers,
  LayoutGrid,
  Mail,
  Palette,
  PanelLeftClose,
  Sparkles,
  TrendingUp,
  Users,
  X,
} from "lucide-react";
import { SeospaceLogo } from "@/components/ui/SeospaceLogo";
import { AgencyClientProject } from "@/types/audit";
import { WorkspaceUser } from "@/lib/storage/workspace-store";

export type WorkspaceTab =
  | "overview"
  | "crawler"
  | "geo"
  | "serp"
  | "analytics"
  | "editor"
  | "compare"
  | "tools"
  | "docs"
  | "whitelabel"
  | "team"
  | "widget"
  | "emails"
  | "billing";

interface WorkspaceSidebarProps {
  user: WorkspaceUser;
  activeTab: WorkspaceTab | "report";
  onSelectTab: (tab: WorkspaceTab) => void;
  latestAuditId?: string | null;
  serpCount?: number;
  articlesCount?: number;
  leadsCount?: number;
  agencyClients?: AgencyClientProject[];
  selectedClientId?: string;
  onChangeClientId?: (id: string) => void;
  onNewArticle?: () => void;
  onOpenUpgrade?: () => void;
  onSignOut: () => Promise<void>;
  isMobile?: boolean;
  onClose?: () => void;
}

export function WorkspaceSidebar({
  user,
  activeTab,
  onSelectTab,
  latestAuditId,
  serpCount = 0,
  articlesCount = 0,
  leadsCount = 0,
  agencyClients,
  selectedClientId = "all",
  onChangeClientId,
  onNewArticle,
  onOpenUpgrade,
  onSignOut,
  isMobile = false,
  onClose,
}: WorkspaceSidebarProps) {
  const isActiveTrial = Boolean(
    user.trialCode &&
      user.trialEndsAt &&
      new Date(user.trialEndsAt).getTime() > Date.now()
  );

  const handleTab = (tab: WorkspaceTab) => {
    onSelectTab(tab);
    if (isMobile && onClose) onClose();
  };

  const navGroups: Array<{
    heading: string;
    items: Array<{
      id: WorkspaceTab;
      label: string;
      icon: React.ComponentType<{ className?: string }>;
    }>;
  }> = [
    {
      heading: "Workspace",
      items: [
        { id: "overview", label: "Home & Intelligence", icon: Home },
        { id: "crawler", label: "Sitemap Crawler", icon: Layers },
        { id: "geo", label: "GEO AI Visibility", icon: Sparkles },
        { id: "serp", label: `SERP & Keywords (${serpCount})`, icon: TrendingUp },
        { id: "analytics", label: "Search Console & GA4", icon: BarChart3 },
        { id: "editor", label: `AI Articles (${articlesCount})`, icon: BookOpen },
      ],
    },
    {
      heading: "Tools & Docs",
      items: [
        { id: "compare", label: "Competitor Battlecard", icon: Globe },
        { id: "tools", label: "Schema & DNS Tools", icon: Code },
        { id: "docs", label: "REST API Docs", icon: LayoutGrid },
      ],
    },
    {
      heading: "Agency & Billing",
      items: [
        { id: "whitelabel", label: "White-Label & BYOK", icon: Palette },
        { id: "team", label: "Team & Seats", icon: Users },
        { id: "widget", label: `Lead CRM (${leadsCount})`, icon: Users },
        { id: "emails", label: "Emails & Deliveries", icon: Mail },
        { id: "billing", label: "Billing & Plans", icon: CreditCard },
      ],
    },
  ];

  return (
    <div className="flex flex-col h-full text-ink">
      {/* Top Fixed Logo & Collapse */}
      <div className="shrink-0 pb-3 border-b border-line">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2 min-w-0">
            <Link href="/" className="shrink-0">
              <SeospaceLogo size="sm" auto />
            </Link>
            <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-accent/15 text-accent uppercase shrink-0">
              {isActiveTrial ? `${user.plan} trial` : user.plan}
            </span>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              title={isMobile ? "Close Menu" : "Collapse Sidebar"}
              aria-label={isMobile ? "Close Menu" : "Collapse Sidebar"}
              className="p-1.5 rounded-lg text-mute hover:text-ink hover:bg-stage cursor-pointer transition shrink-0"
            >
              {isMobile ? (
                <X className="w-4 h-4" />
              ) : (
                <PanelLeftClose className="w-4 h-4" />
              )}
            </button>
          )}
        </div>

        {/* Optional Multi-Client Agency Switcher */}
        {agencyClients && agencyClients.length > 0 && onChangeClientId && (
          <div className="mt-2.5 p-2.5 rounded-2xl bg-stage border border-line space-y-1.5">
            <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-mute">
              <label htmlFor={isMobile ? "mobile-client-scope" : "desktop-client-scope"}>
                Active Client Scope
              </label>
              <span className="px-1.5 py-0.5 rounded bg-brand/10 text-brand font-bold text-[9px]">
                Multi-Seat
              </span>
            </div>
            <select
              id={isMobile ? "mobile-client-scope" : "desktop-client-scope"}
              value={selectedClientId}
              onChange={(e) => onChangeClientId(e.target.value)}
              className="w-full px-2 py-1.5 rounded-xl border border-line bg-card text-ink text-xs font-semibold focus:outline-none focus:border-brand cursor-pointer"
            >
              {agencyClients.map((client) => (
                <option key={client.id} value={client.id}>
                  {client.id === "all"
                    ? "All Clients (Portfolio)"
                    : `${client.name} ($${client.monthlyRetainerUsd}/mo)`}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Scrollable Middle Navigation */}
      <div className="flex-1 overflow-y-auto min-h-0 py-3 space-y-4 pr-0.5">
        {navGroups.map((group) => (
          <div
            key={group.heading}
            className={
              group.heading !== "Workspace" ? "pt-2 border-t border-line" : ""
            }
          >
            <div className="px-2.5 text-[10px] font-mono uppercase tracking-wider text-mute mb-1.5">
              {group.heading}
            </div>
            <nav className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleTab(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                      active
                        ? "bg-ink text-paper border border-ink shadow-sm"
                        : "text-mute hover:bg-stage hover:text-ink"
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        active ? "text-accent" : "text-mute"
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}

              {group.heading === "Tools & Docs" && latestAuditId && (
                <Link
                  href={`/report/${latestAuditId}`}
                  onClick={() => isMobile && onClose && onClose()}
                  className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold transition ${
                    activeTab === "report"
                      ? "bg-ink text-paper border border-ink shadow-sm"
                      : "text-mute hover:bg-stage hover:text-ink"
                  }`}
                >
                  <FileText
                    className={`w-4 h-4 shrink-0 ${
                      activeTab === "report" ? "text-accent" : "text-mute"
                    }`}
                  />
                  <span className="truncate">Latest Audit Report</span>
                </Link>
              )}
            </nav>
          </div>
        ))}

        {onNewArticle && (
          <div className="p-3 rounded-2xl bg-stage border border-line">
            <div className="text-xs font-bold text-ink flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-accent shrink-0" />
              <span>Seospace AI Studio</span>
            </div>
            <p className="text-[11px] text-mute mt-1 leading-relaxed">
              Live DOM crawling &amp; mathematical grading active.
            </p>
            <button
              type="button"
              onClick={() => {
                onNewArticle();
                if (isMobile && onClose) onClose();
              }}
              className="mt-2 text-[11px] font-semibold text-accent hover:underline cursor-pointer"
            >
              + Generate New AI Article
            </button>
          </div>
        )}
      </div>

      {/* Plan / Trial Quota Box */}
      <div className="p-3 rounded-2xl bg-stage border border-line shrink-0">
        <div className="flex items-center justify-between text-xs font-bold text-ink">
          <span className="uppercase font-mono tracking-wider">
            {isActiveTrial ? `${user.plan} TRIAL` : `${user.plan} PLAN`}
          </span>
          <span
            className={`text-[10px] px-2 py-0.5 rounded-full font-mono font-bold ${
              isActiveTrial
                ? "bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30"
                : user.plan === "starter" && (user.creditsUsed || 0) >= 3
                ? "bg-amber-500/15 text-amber-600 border border-amber-500/25"
                : "bg-accent/15 text-accent border border-accent/25"
            }`}
          >
            {isActiveTrial && user.trialEndsAt
              ? `Ends ${new Date(user.trialEndsAt).toLocaleDateString(undefined, {
                  month: "short",
                  day: "numeric",
                })}`
              : user.plan === "agency"
              ? "Unlimited"
              : `${user.creditsUsed || 0} / ${
                  user.creditsLimit || (user.plan === "pro" ? 100 : 3)
                } Audits`}
          </span>
        </div>
        <div className="w-full bg-line rounded-full h-1.5 mt-2 overflow-hidden">
          <div
            className={`h-full transition-all ${
              user.plan === "starter" && (user.creditsUsed || 0) >= 3
                ? "bg-amber-500"
                : "bg-accent"
            }`}
            style={{
              width:
                user.plan === "agency"
                  ? "100%"
                  : `${Math.min(
                      100,
                      Math.round(
                        ((user.creditsUsed || 0) /
                          (user.creditsLimit || (user.plan === "pro" ? 100 : 3))) *
                          100
                      )
                    )}%`,
            }}
          />
        </div>
        {(user.plan !== "agency" || isActiveTrial) && onOpenUpgrade && (
          <button
            type="button"
            onClick={() => {
              onOpenUpgrade();
              if (isMobile && onClose) onClose();
            }}
            className="mt-2.5 w-full py-1.5 px-3 rounded-xl bg-accent text-[#141413] text-[11px] font-bold text-center hover:opacity-90 transition cursor-pointer flex items-center justify-center gap-1 shadow-xs"
          >
            <span>{isActiveTrial ? "Subscribe to Keep Plan ↗" : "Upgrade Plan ↗"}</span>
          </button>
        )}
      </div>

      {/* Bottom User Profile Bar */}
      <div className="shrink-0 pt-3 mt-2 border-t border-line flex items-center justify-between px-1.5">
        <div className="flex items-center gap-2.5 truncate">
          <div className="w-8 h-8 rounded-full bg-ink text-paper font-bold text-xs flex items-center justify-center shrink-0">
            {(user.name || "U").charAt(0).toUpperCase()}
          </div>
          <div className="leading-tight truncate">
            <div className="text-xs font-bold text-ink truncate">
              {user.name}
            </div>
            <div className="text-[10px] text-mute truncate">{user.email}</div>
          </div>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          className="text-[10px] font-semibold text-mute hover:text-ink shrink-0 ml-2 cursor-pointer"
        >
          Sign Out
        </button>
      </div>
    </div>
  );
}
