"use client";

import React, { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Bot,
  CheckCircle2,
  Compass,
  CreditCard,
  Globe,
  Home,
  KeyRound,
  MessageSquare,
  Sparkles,
  Users,
  X,
} from "lucide-react";

export interface TourStep {
  id: string;
  tab: string;
  title: string;
  location: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
}

const TOUR_STEPS: TourStep[] = [
  {
    id: "welcome",
    tab: "overview",
    title: "Welcome to Your Seospace Workspace",
    location: "Sidebar → Overview & Audits",
    description:
      "Every registered account starts with a clean, private workspace — no fake audits or other users' data. Run your first live URL scan right here to analyze Technical SEO, CRO, GEO, Accessibility, and DNS Security.",
    icon: Home,
    badge: "Step 1 of 7",
  },
  {
    id: "crawler",
    tab: "crawler",
    title: "Multi-Page XML Sitemap Crawler",
    location: "Sidebar → Sitemap Crawler",
    description:
      "Crawl a site's sitemap.xml, robots.txt, and homepage links to inspect live word counts, meta description lengths, and indexability issues across multiple pages at once.",
    icon: Globe,
    badge: "Step 2 of 7",
  },
  {
    id: "geo",
    tab: "geo",
    title: "AI Search & GEO Visibility Scanner",
    location: "Sidebar → GEO AI Visibility",
    description:
      "Check if ChatGPT, Perplexity, and Gemini crawlers can read your site via live /llms.txt, robots.txt rules, and JSON-LD structured data probes.",
    icon: Bot,
    badge: "Step 3 of 7",
  },
  {
    id: "serp",
    tab: "serp",
    title: "SERP & Keyword Opportunities",
    location: "Sidebar → SERP Monitor",
    description:
      "Monitor target keywords and discover content gaps where you can outrank competitors on Google and AI answer engines.",
    icon: BarChart3,
    badge: "Step 4 of 7",
  },
  {
    id: "editor",
    tab: "editor",
    title: "AI SEO Content Studio",
    location: "Sidebar → AI Content Editor",
    description:
      "Draft, grade (0–100 mathematically), and export SEO articles with live keyword density tracking, heading checks, and a Google SERP snippet preview.",
    icon: MessageSquare,
    badge: "Step 5 of 7",
  },
  {
    id: "whitelabel",
    tab: "whitelabel",
    title: "White-Label PDFs, Leads & BYOK",
    location: "Sidebar → White-Label Branding",
    description:
      "On Agency plans, rebrand PDF reports with your logo, colors, and Calendly link, embed a lead-capture widget on your site, or plug in your own Gemini API key.",
    icon: KeyRound,
    badge: "Step 6 of 7",
  },
  {
    id: "billing",
    tab: "billing",
    title: "Plans, Quotas & Billing",
    location: "Sidebar → Billing & Plans",
    description:
      "Track your monthly quota anytime. Starter is $0/mo (3 audits/mo). Upgrade to Professional ($19/mo) or Agency White-Label ($49/mo) securely through Stripe Checkout whenever you're ready.",
    icon: CreditCard,
    badge: "Step 7 of 7",
  },
];

export function getTourStorageKey(userId: string): string {
  const safeId = (userId || "guest").replace(/[^a-zA-Z0-9_-]/g, "");
  return `seospace_tour_completed_v1_${safeId}`;
}

interface WorkspaceTourProps {
  userId: string;
  isOpen: boolean;
  onClose: () => void;
  onNavigateTab: (tab: string) => void;
}

export function WorkspaceTour({
  userId,
  isOpen,
  onClose,
  onNavigateTab,
}: WorkspaceTourProps) {
  const [stepIndex, setStepIndex] = useState(0);

  useEffect(() => {
    if (isOpen) {
      setStepIndex(0);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const step = TOUR_STEPS[stepIndex];
    if (step) {
      onNavigateTab(step.tab);
    }
  }, [isOpen, stepIndex, onNavigateTab]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (typeof window !== "undefined") {
          try {
            localStorage.setItem(getTourStorageKey(userId), "done");
          } catch {
            // ignore
          }
        }
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, userId, onClose]);

  if (!isOpen) return null;

  const step = TOUR_STEPS[stepIndex];
  const Icon = step.icon;
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === TOUR_STEPS.length - 1;
  const progressPct = Math.round(((stepIndex + 1) / TOUR_STEPS.length) * 100);

  const markCompletedAndClose = () => {
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(getTourStorageKey(userId), "done");
      } catch {
        // ignore
      }
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[70] pointer-events-none flex items-end sm:items-end justify-center sm:justify-end p-4 sm:p-6"
      role="dialog"
      aria-modal="false"
      aria-label="Workspace Guided Tour"
    >
      <div className="pointer-events-auto w-full max-w-md rounded-3xl bg-card border-2 border-accent/60 shadow-2xl p-5 sm:p-6 text-ink animate-in fade-in slide-in-from-bottom-4 duration-200">
        {/* Top bar */}
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-accent/15 text-accent text-[10px] font-mono font-bold uppercase tracking-wider">
            <Compass className="w-3.5 h-3.5" />
            <span>{step.badge || `Step ${stepIndex + 1} of ${TOUR_STEPS.length}`}</span>
          </div>
          <button
            type="button"
            onClick={markCompletedAndClose}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-mute hover:text-ink transition cursor-pointer"
          >
            <span>Skip Tour</span>
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Progress bar */}
        <div className="w-full h-1.5 rounded-full bg-stage overflow-hidden mb-4">
          <div
            className="h-full bg-accent transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Content */}
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-2xl bg-stage border border-line flex items-center justify-center shrink-0 text-accent">
            <Icon className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-base font-extrabold text-ink font-display leading-snug">
              {step.title}
            </h3>
            <p className="mt-0.5 text-[11px] font-mono text-cobalt flex items-center gap-1">
              <Sparkles className="w-3 h-3 shrink-0" />
              <span className="truncate">{step.location}</span>
            </p>
            <p className="mt-2 text-xs text-mute leading-relaxed">
              {step.description}
            </p>
          </div>
        </div>

        {/* Step dots */}
        <div className="mt-4 flex items-center justify-center gap-1.5">
          {TOUR_STEPS.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setStepIndex(idx)}
              aria-label={`Go to ${s.title}`}
              className={`h-1.5 rounded-full transition-all cursor-pointer ${
                idx === stepIndex
                  ? "w-5 bg-accent"
                  : idx < stepIndex
                  ? "w-2 bg-emerald-500/70"
                  : "w-1.5 bg-line"
              }`}
            />
          ))}
        </div>

        {/* Actions */}
        <div className="mt-4 pt-3 border-t border-line flex items-center justify-between gap-2">
          <button
            type="button"
            disabled={isFirst}
            onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
            className="px-3.5 py-2 rounded-xl bg-stage border border-line text-xs font-semibold text-ink hover:bg-card disabled:opacity-40 inline-flex items-center gap-1 transition cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back</span>
          </button>

          {isLast ? (
            <button
              type="button"
              onClick={markCompletedAndClose}
              className="px-4 py-2 rounded-xl bg-accent text-[#141413] text-xs font-bold hover:opacity-90 inline-flex items-center gap-1.5 transition cursor-pointer shadow-xs"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Finish Tour</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setStepIndex((i) => Math.min(TOUR_STEPS.length - 1, i + 1))}
              className="px-4 py-2 rounded-xl bg-accent text-[#141413] text-xs font-bold hover:opacity-90 inline-flex items-center gap-1.5 transition cursor-pointer shadow-xs"
            >
              <span>Next</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// Re-export Users icon note to avoid unused import warnings if trimmed later
export { Users };
