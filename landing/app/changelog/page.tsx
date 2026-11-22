import React from "react";
import Link from "next/link";
import { ArrowLeft, Sparkles } from "lucide-react";

export const metadata = {
  title: "Changelog — AI Context Companion",
  description: "Product updates, releases, and improvements for AI Context Companion.",
};

export default function ChangelogPage() {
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
          <div className="size-10 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center mb-2">
            <Sparkles className="size-5" />
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-zinc-900">
            Product Changelog
          </h1>
          <p className="text-xs text-zinc-500">Tracking every improvement and frontier model release.</p>
        </div>

        <div className="space-y-8">
          {/* Release v1.0.0 */}
          <div className="border border-stone-200 bg-white rounded-2xl p-6 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-bold text-base text-zinc-900 flex items-center gap-2">
                Version 1.0.0 — Launch Release
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                  Latest
                </span>
              </span>
              <span className="text-xs text-zinc-500 font-mono">November 2026</span>
            </div>
            <ul className="list-disc pl-5 space-y-1.5 text-xs text-zinc-700 leading-relaxed">
              <li>Full support for Claude 3.7 Sonnet, ChatGPT (GPT-4o, o1, o3-mini), Gemini 2.0 Flash, DeepSeek-V3/R1.</li>
              <li>Multi-tier anchored usage radar with EWMA turn velocity tracking and confidence intervals.</li>
              <li>Floating quick-handoff action pill mounted directly into chat interfaces.</li>
              <li>Local client-side secret sanitizer stripping API keys and authorization headers.</li>
              <li>Context Capsule generation with 97% token compression (~280 tokens per handoff).</li>
              <li>Supabase Row Level Security encrypted cloud capsule synchronization.</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
