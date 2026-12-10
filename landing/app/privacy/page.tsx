import React from "react";
import Link from "next/link";
import { ArrowLeft, ShieldCheck, Database, KeyRound, Cpu, EyeOff, FileText, Lock } from "lucide-react";

export const metadata = {
  title: "Privacy Policy & Data Disclosure — AI Context Companion",
  description: "Complete, transparent data flow and privacy disclosure for AI Context Companion in compliance with Chrome Web Store policies.",
};

const SUPPORT_EMAIL = process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "mssimran54321@gmail.com";

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-[#FAFAF8] text-zinc-900 py-16 px-4 font-sans">
      <div className="max-w-3xl mx-auto space-y-8">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-600 hover:text-zinc-900 transition-colors"
        >
          <ArrowLeft className="size-3.5" />
          Back to AI Context Companion
        </Link>

        <div className="border-b border-stone-200 pb-6 space-y-2">
          <div className="size-10 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center mb-2">
            <ShieldCheck className="size-5" />
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-zinc-900">
            Privacy Policy &amp; Data Disclosure
          </h1>
          <p className="text-xs text-zinc-500">Last updated: December 10, 2026</p>
        </div>

        <div className="space-y-6 text-sm text-zinc-700 leading-relaxed">
          {/* Section 1 */}
          <section className="space-y-2">
            <h2 className="text-lg font-bold text-zinc-900 flex items-center gap-2">
              <EyeOff className="size-4 text-emerald-600" />
              1. Client-First Local Architecture
            </h2>
            <p>
              AI Context Companion is built on a <strong>client-first privacy architecture</strong>. By default, your prompts, chat transcripts, code diffs, and mental models stay completely within your local Chrome browser storage (`chrome.storage.local`).
            </p>
            <p className="text-xs text-zinc-600">
              We do not run centralized proxy servers that intercept your conversations. Context extraction, secret sanitization, and Markdown formatting occur entirely on your own machine. Automatic coding-state snapshots run by default only on <code>claude.ai</code> (stored locally in extension-origin IndexedDB with a 7-day TTL and a Clear button); other providers capture only on manual click unless you enable <strong>Coding mode</strong> in Settings.
            </p>
          </section>

          {/* Section 2 */}
          <section className="space-y-2">
            <h2 className="text-lg font-bold text-zinc-900 flex items-center gap-2">
              <KeyRound className="size-4 text-amber-600" />
              2. Client-Side Secret Sanitization
            </h2>
            <p>
              Before any Context Capsule is saved, copied, or transferred, our local regex sanitization engine inspects the text for API keys, personal access tokens, and bearer credentials (including Google Gemini, OpenAI, Anthropic, Groq, GitHub, GitLab, Slack, Stripe, AWS, JWTs, and database URLs) and replaces them with redacted placeholders.
            </p>
            <p className="text-xs text-zinc-600">
              When Bring-Your-Own-Key (BYOK) AI mode is used, the raw transcript is scrubbed on your device <em>prior to dispatching</em> to third-party model APIs, and the generated response is scrubbed a second time before display.
            </p>
          </section>

          {/* Section 3: Honest Data Flows */}
          <section className="space-y-3">
            <h2 className="text-lg font-bold text-zinc-900 flex items-center gap-2">
              <Database className="size-4 text-indigo-600" />
              3. Transparent Data Flows: When Data Leaves Your Device
            </h2>
            <p className="text-xs text-zinc-600">
              In accordance with Chrome Web Store developer standards, here is the complete, honest disclosure of every situation where network communication occurs:
            </p>
            <div className="space-y-3 pt-1">
              <div className="p-3.5 rounded-xl bg-white border border-stone-200 text-xs space-y-1">
                <strong className="text-zinc-900 block font-semibold">A. Bring-Your-Own-Key (BYOK) AI Synthesis (Optional)</strong>
                <p className="text-zinc-600">
                  If you configure your own API key (Groq, Google Gemini, Anthropic Claude, or OpenAI), requests are dispatched directly from your browser to the official provider endpoint over encrypted HTTPS. Keys are stored solely in your local browser profile and never sent to our backend.
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-white border border-stone-200 text-xs space-y-1">
                <strong className="text-zinc-900 block font-semibold">B. Voluntary Support Links (External)</strong>
                <p className="text-zinc-600">
                  AI Context Companion is 100% free and open source (no login required). Optional creator support links open externally in a new tab; the extension collects nothing and never tracks donations.
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-white border border-stone-200 text-xs space-y-1">
                <strong className="text-zinc-900 block font-semibold">C. Diagnostics &amp; Crash Reporting (Disabled)</strong>
                <p className="text-zinc-600">
                  External analytics and crash reporting SDKs are not bundled or active in the extension. Zero diagnostic network requests are made from your browser.
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-white border border-stone-200 text-xs space-y-1">
                <strong className="text-zinc-900 block font-semibold">D. Rate Limit &amp; Quota Telemetry</strong>
                <p className="text-zinc-600">
                  For Claude.ai, when opted in, the extension queries Claude&apos;s own usage endpoint for your active organization to show 5-hour and weekly limits. For Free-plan accounts, an optional reply reader (off by default, gated behind the optional <code>scripting</code> permission) reads only numeric utilization and reset timestamps from Claude&apos;s reply stream—never prompts or reply text. For ChatGPT and other assistants, turn counts are tracked locally without remote calls.
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-white border border-stone-200 text-xs space-y-1">
                <strong className="text-zinc-900 block font-semibold">E. Website Services (Voluntary Support, Feedback &amp; Contact)</strong>
                <p className="text-zinc-600">
                  On our marketing website, optional custom-amount voluntary contributions are processed securely by Razorpay (we never store credit card numbers or banking credentials, and no account or feature gating applies), optional uninstall feedback is stored in Supabase without user accounts, Web3Forms processes support inquiries submitted via the contact form, and Vercel Analytics records privacy-friendly traffic metrics.
                </p>
              </div>
            </div>
          </section>

          {/* Section 4 */}
          <section className="space-y-2">
            <h2 className="text-lg font-bold text-zinc-900 flex items-center gap-2">
              <Cpu className="size-4 text-zinc-800" />
              4. Browser Permissions &amp; Why We Need Them
            </h2>
            <ul className="list-disc pl-5 space-y-1 text-xs text-zinc-600">
              <li><strong>activeTab:</strong> Enabling the in-chat floating action pill and shortcut (`Alt+H`) to extract context from your currently active tab only upon user action. We do not request broad browsing history (`tabs`).</li>
              <li><strong>storage:</strong> Storing local user preferences, custom instructions, and offline capsules on your machine (`chrome.storage.local`).</li>
              <li><strong>clipboardWrite:</strong> Allowing 1-click copying of sanitized Context Capsules to your system clipboard.</li>
              <li><strong>alarms:</strong> Refreshing quota countdown indicators and session timers in the background.</li>
              <li><strong>scripting (Optional):</strong> Requested at runtime only when you enable the optional Claude Free-plan reply reader; extracts only numeric limit percentages and reset timestamps (never chat text), and unregisters immediately when turned off.</li>
            </ul>
          </section>

          {/* Section 5 */}
          <section className="space-y-2">
            <h2 className="text-lg font-bold text-zinc-900 flex items-center gap-2">
              <Lock className="size-4 text-zinc-800" />
              5. Chrome Web Store Compliance Warranties
            </h2>
            <ul className="list-disc pl-5 space-y-1 text-xs text-zinc-600">
              <li>We do not sell, rent, monetize, or trade user data to third parties, data brokers, or advertising exchanges.</li>
              <li>We do not use or transfer user data for serving personalized, contextual, or behavioral advertisements.</li>
              <li>We do not use or transfer user data for determining creditworthiness, lending eligibility, or financial profiling.</li>
            </ul>
          </section>

          {/* Section 6 */}
          <section className="space-y-2">
            <h2 className="text-lg font-bold text-zinc-900 flex items-center gap-2">
              <FileText className="size-4 text-zinc-800" />
              6. Third-Party Platform Trademarks
            </h2>
            <p className="text-xs text-zinc-600">
              AI Context Companion is an independent productivity extension. We are not affiliated with, endorsed by, or sponsored by Anthropic (Claude), OpenAI (ChatGPT), Google (Gemini), DeepSeek, or any other frontier model provider. All brand names and trademarks belong to their respective holders.
            </p>
          </section>

          {/* Section 7 */}
          <section className="space-y-2 border-t border-stone-200 pt-4">
            <h2 className="text-lg font-bold text-zinc-900">7. Privacy Inquiries &amp; Grievance Officer</h2>
            <p className="text-xs text-zinc-600">
              If you have any questions or concerns regarding our privacy practices or your data, please contact our designated Grievance Officer:
            </p>
            <div className="p-4 rounded-xl bg-stone-100 border border-stone-200 text-xs font-mono text-zinc-800 space-y-1">
              <div>Developer: <span className="font-semibold text-zinc-900">Simran Gupta (AI Context Companion)</span></div>
              <div>Privacy &amp; Support Email: <a href={`mailto:${SUPPORT_EMAIL}`} className="text-amber-700 font-semibold underline">{SUPPORT_EMAIL}</a></div>
              <div>Location: <span className="text-zinc-600">India</span></div>
              <div>Response SLA: <span className="text-zinc-600">Within 24–48 business hours</span></div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
