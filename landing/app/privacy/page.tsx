import React from "react";
import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";

export const metadata = {
  title: "Privacy Disclosure — AI Context Companion",
  description: "Complete privacy and data handling disclosure for AI Context Companion.",
};

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-[#FAFAF8] text-zinc-900 py-16 px-4">
      <div className="max-w-3xl mx-auto space-y-8">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-600 hover:text-zinc-900"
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
          <p className="text-xs text-zinc-500">Last updated: November 2026</p>
        </div>

        <div className="space-y-6 text-sm text-zinc-700 leading-relaxed">
          <section className="space-y-2">
            <h2 className="text-lg font-bold text-zinc-900">1. Core Privacy Philosophy</h2>
            <p>
              AI Context Companion is designed with a strict client-first, zero-telemetry architecture. All context extraction, message formatting, turn tracking, and secret sanitization run 100% within your local Chrome browser service worker and content script context.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-zinc-900">2. Client-Side Secret Sanitization</h2>
            <p>
              Before any Context Capsule is saved or copied, our deterministic sanitization engine scans all text for API keys, personal access tokens, and bearer credentials (including OpenAI, Anthropic, GitHub, AWS, and generic JWTs) and replaces them with redacted tokens. Your raw keys are never logged or stored.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-zinc-900">3. Cloud Sync (Optional Pro Feature)</h2>
            <p>
              If you activate Pro Cloud Sync, capsules are encrypted on your device and synchronized to our Supabase database protected with strict Row Level Security (RLS) policies. Only authenticated requests matching your account UID can decrypt or access your capsules.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-zinc-900">4. Browser Permissions</h2>
            <p>
              The extension requests only permissions necessary for functioning:
            </p>
            <ul className="list-disc pl-5 space-y-1 text-xs text-zinc-600">
              <li><strong>storage:</strong> Storing local user preferences, custom instructions, and offline capsules.</li>
              <li><strong>activeTab / tabs:</strong> Accessing active Claude and ChatGPT tabs to trigger in-chat quick handoffs.</li>
              <li><strong>cookies:</strong> Reading rate-limit telemetry cookies from Claude and ChatGPT domains.</li>
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
