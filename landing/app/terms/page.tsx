import React from "react";
import Link from "next/link";
import { ArrowLeft, FileText, ExternalLink } from "lucide-react";

export const metadata = {
  title: "Terms & Conditions — AI Context Companion",
  description: "Terms and conditions of service for AI Context Companion SaaS software.",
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
                <strong>Local Client-Side Processing:</strong> DOM scraping, conversation parsing, turn quota tracking, offline storage, and client-side secret sanitization run 100% locally within your Chrome browser sandbox. Your unencrypted prompts, session tokens, and raw transcripts never touch our servers.
              </li>
              <li>
                <strong>Cloud Services (Paid Tiers):</strong> For users who subscribe to Pro Sync or Team tiers, Context Capsules are encrypted client-side and synchronized to our cloud database (Supabase) secured by Row Level Security (RLS). Optional Bring-Your-Own-Key (BYOK) synthesis dispatches directly from your client to third-party model providers using your personal API keys.
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-zinc-900">3. Subscription Tiers, Pricing &amp; Recurring Billing</h2>
            <p>
              The Service offers three distinct tiers:
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 my-3">
              <div className="p-3 rounded-xl bg-white border border-stone-200 text-xs space-y-1">
                <span className="font-bold text-zinc-900 block">Free Tier</span>
                <span className="text-amber-700 font-bold font-mono">₹0 / month</span>
                <p className="text-zinc-500 text-[11px]">Local client storage, basic turn radar, manual markdown copying.</p>
              </div>
              <div className="p-3 rounded-xl bg-white border border-stone-200 text-xs space-y-1">
                <span className="font-bold text-zinc-900 block">Pro Sync</span>
                <span className="text-amber-700 font-bold font-mono">₹79 / month</span>
                <p className="text-zinc-500 text-[11px]">Encrypted cloud sync, in-chat floating action pill, BYOK fast synthesis.</p>
              </div>
              <div className="p-3 rounded-xl bg-white border border-stone-200 text-xs space-y-1">
                <span className="font-bold text-zinc-900 block">Team / Studio</span>
                <span className="text-amber-700 font-bold font-mono">₹199 / month</span>
                <p className="text-zinc-500 text-[11px]">Shared team context repository, centralized BYOK quota, admin roles.</p>
              </div>
            </div>
            <p className="text-xs text-zinc-600">
              <strong>Recurring Monthly Billing:</strong> Paid tiers (₹79/month and ₹199/month) are recurring monthly subscriptions billed in advance through our secure payment gateway partner, Razorpay. By subscribing, you authorize recurring monthly charges to your chosen payment method until you cancel.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-zinc-900">4. Cancellation &amp; Non-Refundable Policy</h2>
            <p>
              You may cancel your monthly subscription at any time. Upon cancellation, your subscription remains active until the end of the current paid billing cycle, and no further renewals will be billed. As digital software access is unlocked immediately, all payments are strictly non-refundable. Please review our full{" "}
              <Link href="/refund" className="text-amber-700 underline font-semibold">
                Cancellation &amp; Refund Policy
              </Link>{" "}
              for complete details.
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
            <h2 className="text-lg font-bold text-zinc-900">7. Account Suspension &amp; Termination</h2>
            <p>
              We reserve the right to suspend or terminate your access to the Service at our sole discretion, without prior notice, in the event of:
            </p>
            <ul className="list-disc pl-5 space-y-1 text-xs text-zinc-600">
              <li>Fraudulent, abusive, or unauthorized payment chargebacks.</li>
              <li>Attempted unauthorized reverse-engineering, security probing, or denial-of-service attacks on our infrastructure.</li>
              <li>Material violation of these Terms or applicable local or international laws.</li>
            </ul>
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
