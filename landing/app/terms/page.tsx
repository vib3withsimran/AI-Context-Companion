import React from "react";
import Link from "next/link";
import { ArrowLeft, FileText, ExternalLink } from "lucide-react";

export const metadata = {
  title: "Terms & Conditions — AI Context Companion",
  description: "Terms and conditions for AI Context Companion, 100% free & open-source software.",
};

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-[#FAFAF8] text-zinc-900 py-16 px-4">
      <div className="max-w-3xl mx-auto space-y-8">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-600 hover:text-zinc-900 transition-colors"
        >
          <ArrowLeft className="size-3.5" />
          Back to AI Context Companion
        </Link>

        <div className="border-b border-stone-200 pb-6 space-y-2">
          <div className="size-10 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center mb-2">
            <FileText className="size-5" />
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-zinc-900">
            Terms &amp; Conditions
          </h1>
          <p className="text-xs text-zinc-500">Last updated: November 2026</p>
        </div>

        <div className="space-y-6 text-sm text-zinc-700 leading-relaxed">
          <section className="space-y-2">
            <h2 className="text-lg font-bold text-zinc-900">1. Acceptance of Terms</h2>
            <p>
              By accessing, installing, downloading, or using the AI Context Companion browser extension, web application, or associated services (collectively, the &quot;Service&quot;), operated by Simran Gupta (&quot;Developer&quot;, &quot;we&quot;, &quot;our&quot;, or &quot;us&quot;), you agree to be bound by these Terms &amp; Conditions. If you do not agree to these Terms, you must immediately discontinue use of the Service.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-zinc-900">2. Service Architecture: Local vs. Cloud Processing</h2>
            <p>
              AI Context Companion is architected to prioritize client-side user privacy and local computation:
            </p>
            <ul className="list-disc pl-5 space-y-1.5 text-xs text-zinc-600">
              <li>
                <strong>Local Client-Side Processing:</strong> DOM scraping, conversation parsing, coding-aware handoffs, turn quota tracking, offline storage (including 7-day TTL extension-origin IndexedDB), and best-effort client-side secret sanitization run 100% locally within your Chrome browser sandbox. Your prompts, session tokens, and raw transcripts never touch our servers.
              </li>
              <li>
                <strong>Optional BYOK Calls:</strong> Optional Bring-Your-Own-Key (BYOK) synthesis dispatches directly from your browser to third-party model providers using your personal API keys, after local secret redaction.
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-zinc-900">3. 100% Free &amp; Open-Source Software</h2>
            <p>
              AI Context Companion is 100% free, requires no login or account, and is licensed under the MIT License. All features—including Context Capsules, Coding-Aware Handoff, Usage Radar, Prompt Improver, and BYOK synthesis—are unlocked for everyone. Voluntary creator support / donations do not unlock extra features and are non-exclusive goodwill contributions.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-zinc-900">4. Open-Source License</h2>
            <p className="text-xs text-zinc-600">
              Source code is available on GitHub under the MIT License. You are free to inspect, fork, and audit how the extension operates locally in your browser.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-zinc-900">5. User Ownership of Content &amp; Limited License</h2>
            <p>
              You retain <strong>100% full ownership, title, and intellectual property rights</strong> in and to all conversations, code snippets, architectural decisions, diffs, and Context Capsules you create or process using the Service.
            </p>
            <p className="text-xs text-zinc-600">
              You grant the Service solely a limited, non-exclusive, worldwide, revocable license strictly necessary to transmit, format, redact, and store your capsules to provide the features requested by you. We do not sell, train models on, or inspect your private capsules.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-zinc-900">6. Third-Party Frontier AI Providers Disclaimer</h2>
            <p>
              AI Context Companion is an independent browser extension and developer productivity tool. We are not affiliated with, sponsored by, authorized by, or endorsed by OpenAI (ChatGPT), Anthropic (Claude), Google (Gemini), DeepSeek, or any other third-party AI provider.
            </p>
            <p className="text-xs text-zinc-600">
              ChatGPT, Claude, Gemini, and other trademarks are the intellectual property of their respective owners. You agree to use the Service in compliance with all terms of use and policies established by those independent platforms.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-zinc-900">7. Acceptable Use</h2>
            <p className="text-xs text-zinc-600">
              You agree not to use the Service in violation of applicable laws or third-party AI provider terms of service.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-zinc-900">8. Limitation of Liability</h2>
            <p className="text-xs text-zinc-600">
              To the maximum extent permitted by applicable law, in no event shall the Developer, AI Context Companion, or its contributors be liable for any indirect, punitive, special, incidental, or consequential damages (including loss of profits, data, or work interruption) arising out of or related to your use of the Service. Nothing in these Terms attempts to exclude or limit liability that cannot lawfully be excluded under Indian consumer protection regulations.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-zinc-900">9. Privacy Policy</h2>
            <p>
              Our collection and processing of information are governed by our{" "}
              <Link href="/privacy" className="text-amber-700 underline font-semibold inline-flex items-center gap-1">
                Privacy Policy <ExternalLink className="size-3" />
              </Link>
              , which is incorporated into these Terms by reference.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-zinc-900">10. Governing Law &amp; Grievance Redressal</h2>
            <p>
              These Terms shall be governed by and construed in accordance with the laws of India. For statutory consumer grievances under the Consumer Protection (E-Commerce) Rules, 2020, please refer to our designated Grievance Officer on our{" "}
              <Link href="/contact" className="text-amber-700 underline font-semibold">
                Contact &amp; Grievance Redressal Page
              </Link>.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
