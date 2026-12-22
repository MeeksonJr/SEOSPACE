"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  PublicFooter,
  PublicNavbar,
  usePublicTheme,
} from "@/components/ui/PublicChrome";

const PRIVACY_SECTIONS = [
  { id: "overview", title: "1. Privacy Summary" },
  { id: "collection", title: "2. Information We Collect" },
  { id: "scanner", title: "3. URL Scanner, Wayback & DNS Lookups" },
  { id: "ai-policy", title: "4. AI Content Processing & BYOK Keys" },
  { id: "subprocessors", title: "5. Service Providers & Subprocessors" },
  { id: "retention", title: "6. Data Storage, Isolation & Deletion" },
  { id: "gdpr-ccpa", title: "7. GDPR, UK-GDPR & CCPA Rights" },
  { id: "cookies", title: "8. Cookie, LocalStorage & Analytics Notice" },
  { id: "contact", title: "9. Contact & Privacy Requests" },
];

const SUBPROCESSORS = [
  {
    name: "Supabase (PostgreSQL + Auth)",
    purpose: "Account authentication (including Google OAuth), encrypted database storage for audits, articles, leads & user metadata",
    location: "United States",
    compliance: "Provider SOC2 Type II",
  },
  {
    name: "Stripe, Inc.",
    purpose: "Subscription billing, checkout sessions, invoices & payment webhook processing",
    location: "United States / Global",
    compliance: "PCI-DSS Level 1",
  },
  {
    name: "Vercel Inc. (Hosting & Analytics)",
    purpose: "Serverless app hosting, TLS encryption, CDN delivery & cookieless Web Analytics",
    location: "Global Edge Network",
    compliance: "Provider SOC2 Type II",
  },
  {
    name: "Google Cloud (OAuth 2.0)",
    purpose: "Optional Sign in with Google authentication (receives email, name & profile ID)",
    location: "Global",
    compliance: "OAuth 2.0 / TLS",
  },
  {
    name: "Google Gemini API",
    purpose: "AI SEO article drafting, CRO rewrites, and optional user-supplied BYOK key verification",
    location: "United States / Global",
    compliance: "API Transit Encryption",
  },
  {
    name: "Cloudflare 1.1.1.1 DoH",
    purpose: "Public DNS-over-HTTPS queries for A, AAAA, MX, SPF & DMARC checks",
    location: "Global Anycast Network",
    compliance: "Public DNS Protocol",
  },
  {
    name: "Internet Archive Wayback Machine CDX",
    purpose: "Public historical domain snapshot lookups for domain longevity checks",
    location: "United States",
    compliance: "Public Read-Only API",
  },
];

export default function PrivacyPolicyPage() {
  const { isDark, toggleTheme } = usePublicTheme(false);
  const [activeSection, setActiveSection] = useState("overview");

  // Reliable scroll-position ScrollSpy so "X of 9" and active tab always track scrolling
  useEffect(() => {
    const sectionIds = PRIVACY_SECTIONS.map((s) => s.id);
    let ticking = false;

    const updateActive = () => {
      ticking = false;
      const nearBottom =
        window.innerHeight + window.scrollY >=
        document.documentElement.scrollHeight - 40;
      if (nearBottom) {
        setActiveSection(sectionIds[sectionIds.length - 1]);
        return;
      }

      const threshold = 180;
      let current = sectionIds[0];
      for (const id of sectionIds) {
        const el = document.getElementById(id);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= threshold) {
          current = id;
        } else {
          break;
        }
      }
      setActiveSection(current);
    };

    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(updateActive);
      }
    };

    const onHash = () => {
      const targetHash = window.location.hash.replace("#", "");
      if (sectionIds.includes(targetHash)) {
        setActiveSection(targetHash);
      } else {
        updateActive();
      }
    };

    // Sync initial hash immediately, then on scroll/resize/hashchange
    if (window.location.hash) {
      const targetHash = window.location.hash.replace("#", "");
      if (sectionIds.includes(targetHash)) {
        setActiveSection(targetHash);
      } else {
        updateActive();
      }
    } else {
      updateActive();
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    window.addEventListener("hashchange", onHash);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      window.removeEventListener("hashchange", onHash);
    };
  }, []);

  function scrollToSection(id: string) {
    setActiveSection(id);
    const el = document.getElementById(id);
    if (el) {
      const topOffset = 110;
      const yPos = el.getBoundingClientRect().top + window.scrollY - topOffset;
      window.scrollTo({
        top: Math.max(0, yPos),
        behavior: "smooth",
      });
      window.history.replaceState(null, "", `#${id}`);
    }
  }

  function handleDownloadDpa() {
    if (typeof window !== "undefined") {
      window.print();
    }
  }

  return (
    <div className="sp-page min-h-screen flex flex-col bg-paper text-ink font-sans transition-colors duration-300">
      <PublicNavbar isDark={isDark} onToggleTheme={toggleTheme} />

      <main className="flex-1 px-4 sm:px-8 lg:px-12 xl:px-16 py-8 sm:py-12 max-w-[116rem] mx-auto w-full space-y-12">
        {/* ====================================================================
            STAGE HEADER
            ==================================================================== */}
        <div className="sp-stage border border-line p-6 sm:p-10 rounded-3xl sp-card-shadow space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div>
              <div className="sp-eyebrow text-accent mb-2">
                Data Protection Agreement &amp; Privacy Policy • Version 4.2
              </div>
              <h1 className="sp-display text-[clamp(2.4rem,6vw,4.5rem)] text-ink leading-tight">
                Privacy by design<span className="text-accent">.</span> <br />
                <span className="text-mute font-normal">GDPR, UK-GDPR &amp; CCPA compliant.</span>
              </h1>
              <p className="text-xs sm:text-sm text-mute mt-3 max-w-2xl leading-relaxed">
                Effective Date: December 22, 2026 • Applies to all Seospace AI workspaces, public SEO &amp; DNS tools, API endpoints, and embeddable agency widgets.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0 no-print">
              <button
                type="button"
                onClick={handleDownloadDpa}
                className="sp-btn sp-btn-ghost text-xs"
              >
                Print / Save PDF Copy
              </button>
              <Link href="/legal/terms" className="sp-btn sp-btn-primary text-xs">
                Terms of Service <span aria-hidden>→</span>
              </Link>
            </div>
          </div>

          {/* 4 Guarantees */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-4 border-t border-line">
            {[
              {
                title: "No Ad Tracking Pixels",
                desc: "No Google Ads, Meta Pixel, or cross-site tracking cookies. Only essential session cookies and cookieless Vercel Analytics.",
              },
              {
                title: "Per-User Data Isolation",
                desc: "Every account's saved audits, articles, leads, and white-label settings are scoped strictly to that authenticated user.",
              },
              {
                title: "Public DOM Telemetry Only",
                desc: "Our scanner only inspects publicly reachable HTTP headers, HTML metadata, Wayback snapshots, and public DNS records.",
              },
              {
                title: "Data Export & Deletion",
                desc: "Export your saved audits and leads as JSON/CSV or email us for workspace deletion anytime.",
              },
            ].map((card, i) => (
              <div key={i} className="p-4 rounded-2xl border border-line bg-card space-y-1">
                <div className="font-bold text-xs text-ink">{card.title}</div>
                <p className="text-[11px] text-mute leading-relaxed">{card.desc}</p>
              </div>
            ))}
          </div>
        </div>

        {/* ====================================================================
            MAIN CLAUSES WITH STICKY TOC & REAL-TIME SCROLLSPY
            ==================================================================== */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 relative items-start">
          {/* Sticky Sidebar Column: Pinned at top while right clauses scroll */}
          <aside className="lg:col-span-3 xl:col-span-3 lg:sticky lg:top-24 lg:self-start no-print">
            <div className="space-y-4 max-h-[calc(100vh-7.5rem)] overflow-y-auto pr-1">
              <div className="p-6 rounded-3xl border border-line bg-card sp-card-shadow space-y-4">
                <div className="flex items-center justify-between">
                  <span className="sp-eyebrow text-accent">Document Sections</span>
                  <span className="text-[10px] font-mono font-bold text-mute px-2 py-0.5 rounded-full bg-stage border border-line">
                    {PRIVACY_SECTIONS.findIndex((s) => s.id === activeSection) + 1} of {PRIVACY_SECTIONS.length}
                  </span>
                </div>
                <nav className="space-y-1">
                  {PRIVACY_SECTIONS.map((sec) => {
                    const isActive = activeSection === sec.id;
                    return (
                      <button
                        key={sec.id}
                        type="button"
                        onClick={() => scrollToSection(sec.id)}
                        className={`w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-medium transition-all cursor-pointer flex items-center justify-between group ${
                          isActive
                            ? "bg-ink text-paper font-bold shadow-xs translate-x-1"
                            : "text-mute hover:text-ink hover:bg-stage"
                        }`}
                      >
                        <span className="truncate pr-2">{sec.title}</span>
                        {isActive && (
                          <span className="w-1.5 h-1.5 rounded-full bg-accent shrink-0 animate-pulse" />
                        )}
                      </button>
                    );
                  })}
                </nav>

                <div className="pt-4 border-t border-line text-xs space-y-2">
                  <div className="font-bold text-ink">Related Documents:</div>
                  <div className="flex flex-col gap-1.5 text-accent font-medium">
                    <Link href="/legal/terms" className="hover:underline">
                      → Terms of Service &amp; Agency License
                    </Link>
                    <Link href="/security" className="hover:underline">
                      → Security, SOC2 &amp; Crawler Center
                    </Link>
                    <a href="/llms.txt" target="_blank" rel="noopener noreferrer" className="hover:underline">
                      → Public AI Manifest (/llms.txt)
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </aside>

          {/* Right Clauses */}
          <div className="lg:col-span-9 xl:col-span-9 space-y-8">
            {/* Section 1 */}
            <section id="overview" className="scroll-mt-28 p-6 sm:p-8 rounded-3xl border border-line bg-card sp-card-shadow space-y-4">
              <h2 className="text-xl font-extrabold text-ink tracking-tight">1. Privacy Summary</h2>
              <p className="text-xs sm:text-sm text-mute leading-relaxed">
                Seospace AI (&ldquo;we&rdquo;, &ldquo;our&rdquo;, or &ldquo;us&rdquo;) provides technical SEO, Conversion Rate Optimization (CRO), Generative Engine Optimization (GEO), accessibility, and live DNS auditing tools at <code className="font-mono text-accent">https://seospace.pro</code>. This Privacy Policy and Cookie Notice accurately describes what data our application collects, which third-party services process it, and how we isolate user workspaces.
              </p>
              <div className="p-4 rounded-2xl border border-accent/20 bg-accent/5 text-xs text-ink leading-relaxed">
                <strong className="text-accent">Core Commitment:</strong> We never sell, rent, or broker personal data, audited client domain lists, white-label PDF reports, or leads captured through embeddable agency widgets to data brokers or advertisers.
              </div>
            </section>

            {/* Section 2 */}
            <section id="collection" className="scroll-mt-28 p-6 sm:p-8 rounded-3xl border border-line bg-card sp-card-shadow space-y-4">
              <h2 className="text-xl font-extrabold text-ink tracking-tight">2. Information &amp; Telemetry We Collect</h2>
              <p className="text-xs sm:text-sm text-mute leading-relaxed">
                We collect only the minimum data necessary to operate your workspace, persist saved URL audits and AI articles, and process subscriptions:
              </p>
              <ul className="space-y-3 text-xs text-mute">
                <li className="flex items-start gap-2.5">
                  <span className="text-emerald-500 font-bold">✓</span>
                  <span>
                    <strong className="text-ink">Workspace Account Credentials:</strong> Full name, work email address, agency name, role tier, and salted/hashed authentication credentials when you sign up or sign in.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="text-emerald-500 font-bold">✓</span>
                  <span>
                    <strong className="text-ink">Agency White-Label Configuration:</strong> Custom agency display name, logo URL, primary brand hex color, and booking CTA URL configured for branded PDF exports.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="text-emerald-500 font-bold">✓</span>
                  <span>
                    <strong className="text-ink">Widget Lead-Capture Submissions:</strong> When a visitor submits your embeddable <code className="font-mono text-accent">/widget</code> form, we store their submitted name, work email, target URL, and calculated audit score inside your private Lead CRM table.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="text-emerald-500 font-bold">✓</span>
                  <span>
                    <strong className="text-ink">Stripe Billing Metadata:</strong> Subscription tier (Starter, Professional Growth, Agency White-Label), Stripe Customer ID, and billing status. Full payment card numbers are processed exclusively by Stripe and never touch Seospace servers.
                  </span>
                </li>
              </ul>
            </section>

            {/* Section 3 */}
            <section id="scanner" className="scroll-mt-28 p-6 sm:p-8 rounded-3xl border border-line bg-card sp-card-shadow space-y-4">
              <h2 className="text-xl font-extrabold text-ink tracking-tight">3. URL Scanner, Wayback &amp; DNS Lookups</h2>
              <p className="text-xs sm:text-sm text-mute leading-relaxed">
                When you initiate a website audit on the homepage, dashboard, or via <code className="font-mono text-accent">POST /api/audit</code>:
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="p-4 rounded-2xl border border-line bg-stage space-y-1.5">
                  <div className="font-bold text-ink">Direct Public HTML &amp; Wayback Inspection</div>
                  <p className="text-mute leading-relaxed">
                    Our scanner fetches publicly accessible HTML headers, title, meta, OpenGraph tags, heading tags (H1–H3), public crawler files (/robots.txt, /sitemap.xml, /llms.txt), and historical snapshot metadata from the Internet Archive Wayback Machine CDX API. We do not scrape behind login walls.
                  </p>
                </div>
                <div className="p-4 rounded-2xl border border-line bg-stage space-y-1.5">
                  <div className="font-bold text-ink">Cloudflare 1.1.1.1 DNS-over-HTTPS</div>
                  <p className="text-mute leading-relaxed">
                    We query Cloudflare DNS-over-HTTPS to inspect publicly published A, AAAA, MX, SPF TXT, DMARC TXT, and NS records to evaluate deliverability and domain spoofing protections.
                  </p>
                </div>
              </div>
            </section>

            {/* Section 4 */}
            <section id="ai-policy" className="scroll-mt-28 p-6 sm:p-8 rounded-3xl border border-line bg-card sp-card-shadow space-y-4">
              <div className="sp-eyebrow text-accent">AI Processing Disclosure</div>
              <h2 className="text-xl font-extrabold text-ink tracking-tight">4. AI Content Processing &amp; BYOK Keys</h2>
              <p className="text-xs sm:text-sm text-mute leading-relaxed">
                Automated SEO content drafts, meta tag rewrites, and optimization suggestions are generated via the <strong>Google Gemini API</strong> (server-side API calls). If you optionally supply your own Gemini API key (BYOK), it is stored only in your browser&apos;s scoped localStorage and sent exclusively to verify or run your requested generations. You retain ownership of the content you create in your workspace.
              </p>
            </section>

            {/* Section 5 */}
            <section id="subprocessors" className="scroll-mt-28 p-6 sm:p-8 rounded-3xl border border-line bg-card sp-card-shadow space-y-4">
              <h2 className="text-xl font-extrabold text-ink tracking-tight">5. Authorized Subprocessors &amp; Infrastructure</h2>
              <p className="text-xs sm:text-sm text-mute leading-relaxed">
                To deliver sub-15ms cached audit lookups and global edge availability, Seospace AI engages the following vetted infrastructure subprocessors:
              </p>
              <div className="overflow-x-auto rounded-2xl border border-line">
                <table className="w-full text-left text-xs">
                  <thead className="bg-stage text-ink border-b border-line font-mono uppercase text-[11px]">
                    <tr>
                      <th className="py-3 px-4 font-bold">Subprocessor</th>
                      <th className="py-3 px-4 font-bold">Purpose</th>
                      <th className="py-3 px-4 font-bold">Region</th>
                      <th className="py-3 px-4 font-bold">Compliance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {SUBPROCESSORS.map((sub, i) => (
                      <tr key={i} className="hover:bg-stage/50 transition">
                        <td className="py-3 px-4 font-bold text-ink whitespace-nowrap">{sub.name}</td>
                        <td className="py-3 px-4 text-mute">{sub.purpose}</td>
                        <td className="py-3 px-4 text-mute whitespace-nowrap font-mono text-[11px]">{sub.location}</td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 font-mono font-bold text-[10px]">
                            {sub.compliance}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Section 6 */}
            <section id="retention" className="scroll-mt-28 p-6 sm:p-8 rounded-3xl border border-line bg-card sp-card-shadow space-y-4">
              <h2 className="text-xl font-extrabold text-ink tracking-tight">6. Saved-First Database Retention &amp; Deletion</h2>
              <p className="text-xs sm:text-sm text-mute leading-relaxed">
                Audited URLs and generated SEO articles are persisted in our saved-first database so your team can revisit historical reports, track domain score improvements over time, and share public report links without re-running crawls. You may overwrite any cached snapshot with fresh live scans or request permanent deletion of any record at any time.
              </p>
            </section>

            {/* Section 7 */}
            <section id="gdpr-ccpa" className="scroll-mt-28 p-6 sm:p-8 rounded-3xl border border-line bg-card sp-card-shadow space-y-4">
              <h2 className="text-xl font-extrabold text-ink tracking-tight">7. GDPR, UK-GDPR &amp; CCPA Data Subject Rights</h2>
              <p className="text-xs sm:text-sm text-mute leading-relaxed">
                Regardless of your geographic location, we extend full GDPR and CCPA/CPRA rights to all users:
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                {[
                  {
                    right: "Right of Access & Portability (Art. 15 & 20)",
                    desc: "Export all saved audits, AI articles, and CRM leads in machine-readable JSON or CSV format directly from your Dashboard.",
                  },
                  {
                    right: "Right to Erasure / Forgotten (Art. 17)",
                    desc: "Request permanent deletion of your profile, agency branding, and associated audit snapshots within 72 hours.",
                  },
                  {
                    right: "Right to Rectification (Art. 16)",
                    desc: "Update workspace details, refresh stale domain metadata snapshots, or edit published AI articles at any time.",
                  },
                  {
                    right: "Right to Opt-Out of Sale (CCPA)",
                    desc: "Seospace AI does not sell personal information or share cross-context behavioral advertising data.",
                  },
                ].map((item, idx) => (
                  <div key={idx} className="p-4 rounded-2xl border border-line bg-stage space-y-1">
                    <div className="font-bold text-ink">{item.right}</div>
                    <p className="text-mute leading-relaxed">{item.desc}</p>
                  </div>
                ))}
              </div>
            </section>

            {/* Section 8 */}
            <section id="cookies" className="scroll-mt-28 p-6 sm:p-8 rounded-3xl border border-line bg-card sp-card-shadow space-y-4">
              <h2 className="text-xl font-extrabold text-ink tracking-tight">8. Cookie, LocalStorage &amp; Analytics Notice</h2>
              <p className="text-xs sm:text-sm text-mute leading-relaxed">
                Seospace AI uses only <strong>strictly necessary</strong> HTTP-only cookies and browser storage — no advertising pixels or cross-site tracking cookies are loaded:
              </p>
              <ul className="space-y-2 text-xs text-mute list-disc pl-5">
                <li>
                  <strong className="text-ink">Session &amp; Quota Cookies (HTTP-only, HMAC-signed):</strong>{" "}
                  <code className="font-mono text-accent">sp_session</code> (authenticated user session),{" "}
                  <code className="font-mono text-accent">sp_admin</code> (admin operations portal session), and{" "}
                  <code className="font-mono text-accent">sp_anon</code> (enforces the single free homepage preview scan).
                </li>
                <li>
                  <strong className="text-ink">Browser LocalStorage (per-user namespaced):</strong>{" "}
                  <code className="font-mono text-accent">seospace_theme_mode</code> (light/dark preference),{" "}
                  <code className="font-mono text-accent">seospace_auth_user_v3</code> (active client session metadata),{" "}
                  <code className="font-mono text-accent">seospace_tour_completed_v1_*</code> (guided tour dismissal), and user-scoped workspace cache keys (<code className="font-mono text-accent">u_&lt;userId&gt;::seospace_*_v4</code>).
                </li>
                <li>
                  <strong className="text-ink">Cookieless Analytics:</strong> We use <strong>Vercel Web Analytics</strong> to measure aggregate page views and performance without setting tracking cookies or fingerprinting individuals.
                </li>
              </ul>
              <p className="text-xs text-mute leading-relaxed">
                Because only strictly necessary functional cookies and cookieless aggregate analytics are used, a blocking cookie consent banner is not required today. If non-essential analytics or advertising scripts are added in the future, opt-in consent will be requested before they load.
              </p>
            </section>

            {/* Section 9 */}
            <section id="contact" className="scroll-mt-28 p-6 sm:p-8 rounded-3xl border border-line bg-card sp-card-shadow space-y-4">
              <h2 className="text-xl font-extrabold text-ink tracking-tight">9. Contact &amp; Privacy Requests</h2>
              <p className="text-xs sm:text-sm text-mute leading-relaxed">
                For privacy questions, data export requests, or account/GDPR/CCPA deletion requests, contact us below:
              </p>
              <div className="p-4 rounded-2xl border border-line bg-stage flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
                <div>
                  <div className="font-bold text-ink">Seospace AI — Privacy Support</div>
                  <div className="text-mute mt-0.5">
                    Email: <a href="mailto:privacy@seospace.pro" className="text-accent font-semibold hover:underline">privacy@seospace.pro</a>
                  </div>
                </div>
                <a
                  href="mailto:privacy@seospace.pro"
                  className="sp-btn sp-btn-primary !py-2.5 !px-4 text-xs shrink-0"
                >
                  Contact Privacy Team
                </a>
              </div>
            </section>
          </div>
        </div>
      </main>

      <PublicFooter isDark={isDark} onToggleTheme={toggleTheme} />
    </div>
  );
}
