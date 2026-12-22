"use client";

import React from "react";
import Link from "next/link";
import {
  ShieldCheck,
  CheckCircle2,
  Server,
  Database,
  CreditCard,
  Cpu,
  ArrowRight,
  ExternalLink,
  Code2,
  Lock,
  Layers,
  Zap,
  Globe,
  Clock,
  Download,
  Users,
} from "lucide-react";
import { PublicNavbar, PublicFooter, usePublicTheme } from "@/components/ui/PublicChrome";

export default function BuyerDiligencePage() {
  const { isDark, toggleTheme } = usePublicTheme(false);

  return (
    <div className="sp-page min-h-screen flex flex-col bg-paper text-ink font-sans transition-colors duration-300">
      <PublicNavbar isDark={isDark} onToggleTheme={toggleTheme} />

      <main className="flex-1 px-4 sm:px-6 py-8 sm:py-12 max-w-[116rem] mx-auto w-full space-y-12">
        {/* Header */}
        <div className="text-center max-w-3xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25">
            <ShieldCheck className="w-4 h-4" />
            <span>VERIFIED ACQUISITION &amp; DUE DILIGENCE DOSSIER</span>
          </div>

          <h1 className="sp-display text-3xl sm:text-5xl font-bold tracking-tight">
            Technical Due Diligence &amp; Transfer Runbook
          </h1>

          <p className="text-sm sm:text-base text-mute max-w-2xl mx-auto leading-relaxed">
            Seospace AI is a turnkey, production-grade B2B SaaS platform engineered for zero marginal operating cost, complete code autonomy, and an immediate 15-minute ownership handoff.
          </p>
        </div>

        {/* Quick Acquisition Summary Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-card rounded-2xl border border-line p-5 sp-card-shadow">
            <div className="text-xs font-mono uppercase tracking-wider text-mute">
              Starting Bid / Reserve
            </div>
            <div className="text-3xl font-bold font-display text-ink mt-1 text-emerald-600 dark:text-emerald-400">
              USD $350
            </div>
            <div className="text-xs text-mute mt-1.5 font-medium">
              Reserve met on first bid
            </div>
          </div>

          <div className="bg-card rounded-2xl border border-line p-5 sp-card-shadow">
            <div className="text-xs font-mono uppercase tracking-wider text-mute">
              Buy It Now (BIN)
            </div>
            <div className="text-3xl font-bold font-display text-ink mt-1 text-brand">
              USD $495
            </div>
            <div className="text-xs text-mute mt-1.5 font-medium">
              Sub-$500 immediate purchase
            </div>
          </div>

          <div className="bg-card rounded-2xl border border-line p-5 sp-card-shadow">
            <div className="text-xs font-mono uppercase tracking-wider text-mute">
              Fixed Monthly Overhead
            </div>
            <div className="text-3xl font-bold font-display text-ink mt-1 text-emerald-600 dark:text-emerald-400">
              $0.00 / mo
            </div>
            <div className="text-xs text-mute mt-1.5 font-medium">
              Zero hosting or API costs
            </div>
          </div>

          <div className="bg-card rounded-2xl border border-line p-5 sp-card-shadow">
            <div className="text-xs font-mono uppercase tracking-wider text-mute">
              Transfer Time
            </div>
            <div className="text-3xl font-bold font-display text-ink mt-1">
              &lt; 15 Mins
            </div>
            <div className="text-xs text-mute mt-1.5 font-medium">
              Domain + GitHub + Vercel
            </div>
          </div>
        </div>

        {/* Asset Inventory Table */}
        <div className="bg-card rounded-3xl border border-line p-6 sm:p-8 sp-card-shadow space-y-6">
          <div className="border-b border-line pb-4">
            <h2 className="text-xl font-bold font-display text-ink flex items-center gap-2">
              <Layers className="w-5 h-5 text-brand" />
              <span>Complete Asset &amp; Intellectual Property Inventory</span>
            </h2>
            <p className="text-xs text-mute mt-1">
              Everything transferred 100% free of liens or encumbrances upon escrow confirmation
            </p>
          </div>

          <div className="overflow-x-auto border border-line rounded-2xl">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-stage border-b border-line text-mute font-mono uppercase text-[11px]">
                  <th className="py-3 px-4">Asset Component</th>
                  <th className="py-3 px-4">Specifications &amp; Technologies</th>
                  <th className="py-3 px-4">Transfer Method</th>
                  <th className="py-3 px-4 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/60">
                <tr>
                  <td className="py-3.5 px-4 font-semibold text-ink">Primary Domain</td>
                  <td className="py-3.5 px-4 font-mono text-mute">https://seospace.pro</td>
                  <td className="py-3.5 px-4 text-mute">Spaceship / Cloudflare auth transfer code</td>
                  <td className="py-3.5 px-4 text-right">
                    <span className="px-2 py-0.5 rounded font-mono font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25">
                      Ready
                    </span>
                  </td>
                </tr>
                <tr>
                  <td className="py-3.5 px-4 font-semibold text-ink">Source Codebase</td>
                  <td className="py-3.5 px-4 font-mono text-mute">Next.js 15, Tailwind v4, React 19, TypeScript 5</td>
                  <td className="py-3.5 px-4 text-mute">Full GitHub repository ownership transfer</td>
                  <td className="py-3.5 px-4 text-right">
                    <span className="px-2 py-0.5 rounded font-mono font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25">
                      36 Routes
                    </span>
                  </td>
                </tr>
                <tr>
                  <td className="py-3.5 px-4 font-semibold text-ink">Edge Hosting &amp; CI/CD</td>
                  <td className="py-3.5 px-4 font-mono text-mute">Vercel Serverless Edge Architecture</td>
                  <td className="py-3.5 px-4 text-mute">1-click Vercel project ownership transfer</td>
                  <td className="py-3.5 px-4 text-right">
                    <span className="px-2 py-0.5 rounded font-mono font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25">
                      $0/mo Tier
                    </span>
                  </td>
                </tr>
                <tr>
                  <td className="py-3.5 px-4 font-semibold text-ink">Database &amp; Schema</td>
                  <td className="py-3.5 px-4 font-mono text-mute">Supabase PostgreSQL + Row Level Security (RLS)</td>
                  <td className="py-3.5 px-4 text-mute">SQL schema migration files + project invite</td>
                  <td className="py-3.5 px-4 text-right">
                    <span className="px-2 py-0.5 rounded font-mono font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25">
                      Included
                    </span>
                  </td>
                </tr>
                <tr>
                  <td className="py-3.5 px-4 font-semibold text-ink">Stripe Payments</td>
                  <td className="py-3.5 px-4 font-mono text-mute">Stripe Checkout, Customer Portal &amp; Webhooks</td>
                  <td className="py-3.5 px-4 text-mute">Swap Stripe API keys in Vercel environment</td>
                  <td className="py-3.5 px-4 text-right">
                    <span className="px-2 py-0.5 rounded font-mono font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25">
                      3 Active Tiers
                    </span>
                  </td>
                </tr>
                <tr>
                  <td className="py-3.5 px-4 font-semibold text-ink">Report Engines</td>
                  <td className="py-3.5 px-4 font-mono text-mute">White-Label PDF generator + 1-Click DOCX engine</td>
                  <td className="py-3.5 px-4 text-mute">Pre-built in application codebase</td>
                  <td className="py-3.5 px-4 text-right">
                    <span className="px-2 py-0.5 rounded font-mono font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25">
                      Operational
                    </span>
                  </td>
                </tr>
                <tr>
                  <td className="py-3.5 px-4 font-semibold text-ink">Founder Support</td>
                  <td className="py-3.5 px-4 font-mono text-mute">30-day technical onboarding &amp; transition support</td>
                  <td className="py-3.5 px-4 text-mute">Direct email and asynchronous screen-share support</td>
                  <td className="py-3.5 px-4 text-right">
                    <span className="px-2 py-0.5 rounded font-mono font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25">
                      Guaranteed
                    </span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Zero-Cost Operating Architecture */}
        <div className="bg-card rounded-3xl border border-line p-6 sm:p-8 sp-card-shadow space-y-6">
          <div className="border-b border-line pb-4">
            <h2 className="text-xl font-bold font-display text-ink flex items-center gap-2">
              <Cpu className="w-5 h-5 text-brand" />
              <span>Zero-Marginal-Cost Architecture ($0/mo Overhead)</span>
            </h2>
            <p className="text-xs text-mute mt-1">
              Engineered so the platform owner incurs zero recurring fixed costs regardless of user volume
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-2xl bg-stage border border-line space-y-2">
              <div className="flex items-center gap-2 text-ink font-bold text-sm">
                <Server className="w-4 h-4 text-brand" />
                <span>Vercel Edge</span>
              </div>
              <div className="text-xl font-bold font-display text-emerald-600 dark:text-emerald-400">$0 / month</div>
              <p className="text-xs text-mute leading-relaxed">
                Static pages, edge handlers, and serverless functions operate within Vercel&apos;s generous free hobby tier.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-stage border border-line space-y-2">
              <div className="flex items-center gap-2 text-ink font-bold text-sm">
                <Database className="w-4 h-4 text-brand" />
                <span>Supabase DB</span>
              </div>
              <div className="text-xl font-bold font-display text-emerald-600 dark:text-emerald-400">$0 / month</div>
              <p className="text-xs text-mute leading-relaxed">
                Free PostgreSQL tier includes 500MB storage, easily supporting over 100,000 saved audit records.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-stage border border-line space-y-2">
              <div className="flex items-center gap-2 text-ink font-bold text-sm">
                <Zap className="w-4 h-4 text-brand" />
                <span>AI via BYOK</span>
              </div>
              <div className="text-xl font-bold font-display text-emerald-600 dark:text-emerald-400">$0 / month</div>
              <p className="text-xs text-mute leading-relaxed">
                Agency BYOK Vault shifts 100% of LLM token costs to agency clients, generating 100% gross profit.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-stage border border-line space-y-2">
              <div className="flex items-center gap-2 text-ink font-bold text-sm">
                <CreditCard className="w-4 h-4 text-brand" />
                <span>Stripe Billing</span>
              </div>
              <div className="text-xl font-bold font-display text-emerald-600 dark:text-emerald-400">$0 / month</div>
              <p className="text-xs text-mute leading-relaxed">
                Zero fixed monthly fee. Standard 2.9% + 30¢ processing only applies when revenue is collected.
              </p>
            </div>
          </div>
        </div>

        {/* 5-Step 15-Minute Transfer Runbook */}
        <div className="bg-card rounded-3xl border border-line p-6 sm:p-8 sp-card-shadow space-y-6">
          <div className="border-b border-line pb-4">
            <h2 className="text-xl font-bold font-display text-ink flex items-center gap-2">
              <Clock className="w-5 h-5 text-brand" />
              <span>15-Minute Seamless Transfer Runbook</span>
            </h2>
            <p className="text-xs text-mute mt-1">
              Step-by-step transfer sequence conducted inside the Flippa deal room
            </p>
          </div>

          <div className="space-y-4">
            {[
              {
                step: "01",
                title: "Flippa Escrow Funded",
                desc: "Buyer deposits funds into Flippa Escrow or completes Buy It Now ($495). Funds are held safely in escrow until transfer is verified.",
              },
              {
                step: "02",
                title: "Domain Authorization & Push",
                desc: "Seller provides EPP authorization transfer code or performs instantaneous account push to buyer's Spaceship or Cloudflare registrar.",
              },
              {
                step: "03",
                title: "GitHub Repository Transfer",
                desc: "Seller enters buyer's GitHub username in repository settings -> Transfer Ownership. Full commit history and codebase is transferred immediately.",
              },
              {
                step: "04",
                title: "Vercel & Supabase Access",
                desc: "Seller invites buyer as Admin to Vercel and Supabase, or provides 1-click project transfer so deployments build under buyer's account.",
              },
              {
                step: "05",
                title: "Stripe Key Swap & Escrow Release",
                desc: "Buyer pastes their own Stripe publishable/secret keys in Vercel environment variables. Verification test passes and escrow is released.",
              },
            ].map((s) => (
              <div key={s.step} className="flex gap-4 p-4 rounded-2xl bg-stage border border-line items-start">
                <span className="w-8 h-8 rounded-xl bg-ink text-card flex items-center justify-center font-mono font-bold text-xs shrink-0 mt-0.5">
                  {s.step}
                </span>
                <div className="space-y-0.5">
                  <h4 className="text-sm font-bold text-ink font-display">{s.title}</h4>
                  <p className="text-xs text-mute leading-relaxed">{s.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 6 Diversified Revenue Streams */}
        <div className="bg-card rounded-3xl border border-line p-6 sm:p-8 sp-card-shadow space-y-6">
          <div className="border-b border-line pb-4">
            <h2 className="text-xl font-bold font-display text-ink flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-brand" />
              <span>6 Built-In Monetization Engines</span>
            </h2>
            <p className="text-xs text-mute mt-1">
              How a new owner can scale Seospace AI from initial revenue to $5,000+/mo
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
            <div className="p-4 rounded-2xl bg-stage border border-line space-y-1.5">
              <span className="font-mono text-brand font-bold text-[10px] uppercase">Engine 1</span>
              <div className="font-bold text-ink text-sm">Self-Serve SaaS Tiers</div>
              <p className="text-mute">Pro tier ($19/mo) and Agency tier ($49/mo) processed automatically via Stripe Checkout and Customer Portal.</p>
            </div>

            <div className="p-4 rounded-2xl bg-stage border border-line space-y-1.5">
              <span className="font-mono text-brand font-bold text-[10px] uppercase">Engine 2</span>
              <div className="font-bold text-ink text-sm">Agency GEO Retainers</div>
              <p className="text-mute">Agencies charge clients $1,500–$3,500/mo to track brand visibility across ChatGPT, Perplexity, and Gemini.</p>
            </div>

            <div className="p-4 rounded-2xl bg-stage border border-line space-y-1.5">
              <span className="font-mono text-brand font-bold text-[10px] uppercase">Engine 3</span>
              <div className="font-bold text-ink text-sm">Multi-Page Sitemap Audits</div>
              <p className="text-mute">Crawl entire client domains to catch 404 dead links, redirect chains, and missing tags for monthly maintenance fees.</p>
            </div>

            <div className="p-4 rounded-2xl bg-stage border border-line space-y-1.5">
              <span className="font-mono text-brand font-bold text-[10px] uppercase">Engine 4</span>
              <div className="font-bold text-ink text-sm">Scheduled SERP Digests</div>
              <p className="text-mute">Automated weekly email rank reports tracking target commercial keywords and competitors across Google &amp; Bing.</p>
            </div>

            <div className="p-4 rounded-2xl bg-stage border border-line space-y-1.5">
              <span className="font-mono text-brand font-bold text-[10px] uppercase">Engine 5</span>
              <div className="font-bold text-ink text-sm">Embeddable Lead Magnet Widget</div>
              <p className="text-mute">Agencies embed the audit widget on their websites to capture prospective client leads directly into the built-in CRM.</p>
            </div>

            <div className="p-4 rounded-2xl bg-stage border border-line space-y-1.5">
              <span className="font-mono text-brand font-bold text-[10px] uppercase">Engine 6</span>
              <div className="font-bold text-ink text-sm">Developer REST API</div>
              <p className="text-mute">Sell programmatic access to the /api/v1/audit and /api/geo/scan endpoints for automated reporting workflows.</p>
            </div>
          </div>
        </div>

        {/* Acquisition CTA & Buyer Evaluation Access */}
        <div className="bg-gradient-to-br from-card to-stage rounded-3xl border border-line p-6 sm:p-8 sp-card-shadow space-y-6">
          <div className="p-4 rounded-2xl bg-card border border-line flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-[11px] font-mono font-bold uppercase text-emerald-600 dark:text-emerald-400">
                Flippa Buyer Evaluation Access (Hardened Auth)
              </div>
              <div className="text-xs sm:text-sm font-semibold text-ink">
                Anonymous visitors cannot bypass sign-up or quotas. Create an account at <code className="font-mono text-brand">/signup</code> and enter the buyer evaluation code shown in our{" "}
                <a
                  href="https://flippa.com/15326975"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-brand underline underline-offset-2 hover:opacity-80"
                >
                  Flippa Listing #15326975 ↗
                </a>{" "}
                (or Deal Room) during onboarding to unlock a 7-day metered Agency trial (15 audits, 10 GEO scans, Sitemap Crawls &amp; DOCX exports).
              </div>
            </div>
          </div>

          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <span className="px-2.5 py-1 rounded-full text-xs font-mono font-bold bg-brand/10 text-brand border border-brand/25">
                ACTIVE FLIPPA AUCTION (#15326975)
              </span>
              <h4 className="text-xl sm:text-2xl font-bold font-display text-ink">
                Acquire Seospace AI Today for USD $495 (BIN)
              </h4>
              <p className="text-xs sm:text-sm text-mute leading-relaxed">
                Reserve price is set at $350 (equal to starting bid). The first bid wins the reserve. Or secure immediate 100% asset transfer right now for $495 Buy It Now.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 shrink-0">
              <a
                href="https://flippa.com/15326975"
                target="_blank"
                rel="noopener noreferrer"
                className="sp-btn sp-btn-primary !py-2.5 !px-6 text-sm font-bold flex items-center gap-2"
              >
                <span>View Flippa Listing ↗</span>
                <ExternalLink className="w-4 h-4" />
              </a>
              <Link
                href="/signup"
                className="sp-btn sp-btn-ghost !py-2.5 !px-4 text-xs font-medium"
              >
                Create Evaluator Account
              </Link>
            </div>
          </div>
        </div>
      </main>

      <PublicFooter isDark={isDark} onToggleTheme={toggleTheme} />
    </div>
  );
}
