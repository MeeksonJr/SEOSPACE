"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Sparkles,
  ShieldCheck,
  Star,
  Globe,
  ArrowRight,
  ExternalLink,
  Users,
  Award,
  Layers,
  CheckCircle2,
} from "lucide-react";
import { PublicNavbar, PublicFooter, usePublicTheme } from "@/components/ui/PublicChrome";

interface AgencyShowcaseItem {
  id: string;
  name: string;
  category: "Enterprise CRO" | "Generative Engine (GEO)" | "B2B SaaS" | "Local & Technical";
  location: string;
  clientCount: number;
  avgRetainer: string;
  rating: number;
  verifiedTier: "Platinum Partner" | "Gold Partner";
  specialty: string;
  quote: string;
  domain: string;
}

const AGENCIES: AgencyShowcaseItem[] = [
  {
    id: "apex-growth",
    name: "Apex Digital Growth",
    category: "B2B SaaS",
    location: "Austin, TX",
    clientCount: 24,
    avgRetainer: "$2,500/mo",
    rating: 4.9,
    verifiedTier: "Platinum Partner",
    specialty: "SaaS technical SEO audits & high-intent programmatic landing pages",
    quote: "Switching our client audit stack to Seospace AI lifted our retained client close rate from 28% to 64%. The uninflated mathematical scoring gives clients instant confidence.",
    domain: "apexgrowth.io",
  },
  {
    id: "lumina-health",
    name: "Lumina Growth Partners",
    category: "Generative Engine (GEO)",
    location: "San Francisco, CA",
    clientCount: 18,
    avgRetainer: "$3,200/mo",
    rating: 5.0,
    verifiedTier: "Platinum Partner",
    specialty: "ChatGPT Search & Perplexity generative citation engineering",
    quote: "Our clients are obsessed with the GEO Tracker. We charge a $1,500/mo add-on just to monitor their brand citations in SearchGPT and Gemini.",
    domain: "luminaagency.com",
  },
  {
    id: "summit-media",
    name: "Summit Media & Search",
    category: "Enterprise CRO",
    location: "New York, NY",
    clientCount: 31,
    avgRetainer: "$4,500/mo",
    rating: 4.8,
    verifiedTier: "Platinum Partner",
    specialty: "Full-funnel technical CRO heuristics & Core Web Vitals optimization",
    quote: "The 1-click DOCX and white-label PDF generator saves our account executives over 12 hours of manual slide deck creation every week.",
    domain: "summitgrowth.io",
  },
  {
    id: "horizon-digital",
    name: "Horizon Search Collective",
    category: "Local & Technical",
    location: "London, UK",
    clientCount: 15,
    avgRetainer: "$1,800/mo",
    rating: 4.9,
    verifiedTier: "Gold Partner",
    specialty: "Edge DNS diagnostics, Cloudflare security, and XML sitemap health",
    quote: "The multi-page sitemap crawler catches 404 dead links and redirect loops before our enterprise clients ever notice them on Google Search Console.",
    domain: "horizonsearch.co.uk",
  },
];

export default function AgencyShowcasePage() {
  const { isDark, toggleTheme } = usePublicTheme(false);
  const [selectedCategory, setSelectedCategory] = useState<string>("all");

  const filtered = selectedCategory === "all"
    ? AGENCIES
    : AGENCIES.filter((a) => a.category === selectedCategory);

  return (
    <div className="sp-page min-h-screen flex flex-col bg-paper text-ink font-sans transition-colors duration-300">
      <PublicNavbar isDark={isDark} onToggleTheme={toggleTheme} />

      <main className="flex-1 px-4 sm:px-6 py-8 sm:py-12 max-w-[116rem] mx-auto w-full space-y-10">
        {/* Header */}
        <div className="text-center max-w-3xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-brand/10 text-brand border border-brand/25">
            <Award className="w-3.5 h-3.5 animate-pulse" />
            <span>CERTIFIED AGENCY PARTNER NETWORK</span>
          </div>

          <h1 className="sp-display text-3xl sm:text-5xl font-bold tracking-tight">
            Agencies Scaling Retainers with Seospace AI
          </h1>

          <p className="text-sm sm:text-base text-mute max-w-2xl mx-auto leading-relaxed">
            Discover verified SEO, CRO, and Generative Engine Optimization agencies delivering data-backed audits, white-label client reports, and recurring rank monitoring.
          </p>
        </div>

        {/* Filter Categories */}
        <div className="flex flex-wrap items-center justify-center gap-2 border-b border-line pb-4">
          {[
            { id: "all", label: "All Agencies" },
            { id: "B2B SaaS", label: "B2B SaaS" },
            { id: "Generative Engine (GEO)", label: "Generative Engine (GEO)" },
            { id: "Enterprise CRO", label: "Enterprise CRO" },
            { id: "Local & Technical", label: "Local & Technical" },
          ].map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={`text-xs px-3.5 py-2 rounded-xl font-medium transition-all cursor-pointer ${
                selectedCategory === cat.id
                  ? "bg-ink text-card font-bold shadow-xs"
                  : "bg-stage text-mute hover:text-ink border border-line"
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Agency Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filtered.map((agency) => (
            <div
              key={agency.id}
              className="bg-card rounded-3xl border border-line p-6 sm:p-7 sp-card-shadow flex flex-col justify-between space-y-5"
            >
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-brand/10 border border-brand/25 text-brand flex items-center justify-center font-bold text-lg font-display">
                      {agency.name.charAt(0)}
                    </div>
                    <div>
                      <h3 className="text-lg font-bold font-display text-ink flex items-center gap-1.5">
                        <span>{agency.name}</span>
                        <ShieldCheck className="w-4 h-4 text-brand" />
                      </h3>
                      <div className="text-xs text-mute flex items-center gap-2">
                        <span>{agency.location}</span>
                        <span>•</span>
                        <span className="font-mono text-emerald-600 dark:text-emerald-400 font-semibold">
                          {agency.verifiedTier}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-stage border border-line text-xs font-mono font-bold">
                    <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                    <span>{agency.rating.toFixed(1)}</span>
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-stage border border-line text-xs space-y-2">
                  <div className="text-mute font-medium">
                    <strong className="text-ink">Core Focus:</strong> {agency.specialty}
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-1 border-t border-line/60 font-mono text-[11px]">
                    <div>
                      <span className="text-mute">Retainer: </span>
                      <strong className="text-ink">{agency.avgRetainer}</strong>
                    </div>
                    <div>
                      <span className="text-mute">Clients: </span>
                      <strong className="text-ink">{agency.clientCount} Active</strong>
                    </div>
                  </div>
                </div>

                <p className="text-xs text-mute leading-relaxed italic">
                  &ldquo;{agency.quote}&rdquo;
                </p>
              </div>

              <div className="flex items-center justify-between pt-4 border-t border-line text-xs">
                <span className="font-mono text-mute">{agency.domain}</span>
                <Link
                  href="/dashboard?tab=whitelabel"
                  className="inline-flex items-center gap-1 font-semibold text-brand hover:underline"
                >
                  <span>View Agency Suite</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          ))}
        </div>

        {/* Agency Partner Program Join Card */}
        <div className="bg-gradient-to-br from-card to-stage rounded-3xl border border-line p-6 sm:p-8 sp-card-shadow flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <span className="px-2.5 py-1 rounded-full text-xs font-mono font-bold bg-accent/15 text-accent border border-accent/25">
              AGENCY PARTNER PROGRAM
            </span>
            <h4 className="text-xl font-bold font-display text-ink">
              Deliver 100% White-Labeled Audits Under Your Brand
            </h4>
            <p className="text-xs sm:text-sm text-mute leading-relaxed">
              Upgrade to the Agency Plan ($49/mo) to unlock custom logo branding, Microsoft Word (.docx) exports, automated weekly SERP rank digests, and a featured listing in our verified agency showcase.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 shrink-0">
            <Link
              href="/dashboard?tab=billing"
              className="sp-btn sp-btn-primary !py-2.5 !px-5 text-xs font-bold flex items-center gap-2"
            >
              <span>Join Agency Plan</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <Link
              href="/compare"
              className="sp-btn sp-btn-ghost !py-2.5 !px-4 text-xs font-medium"
            >
              Compare Plans
            </Link>
          </div>
        </div>
      </main>

      <PublicFooter isDark={isDark} onToggleTheme={toggleTheme} />
    </div>
  );
}
