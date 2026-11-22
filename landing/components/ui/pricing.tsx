"use client";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";
import { Check, Star, Zap } from "lucide-react";
import Link from "next/link";
import NumberFlow from "@number-flow/react";

export interface PricingPlan {
  name: string;
  price: number;
  period: string;
  features: string[];
  description: string;
  buttonText: string;
  href: string;
  isPopular: boolean;
}

export const defaultPlans: PricingPlan[] = [
  {
    name: "Starter",
    price: 0,
    period: "forever",
    description: "Complete local context extraction & privacy sanitizer. Zero setup required.",
    buttonText: "Add to Chrome — Free",
    href: "https://chromewebstore.google.com",
    isPopular: false,
    features: [
      "Unlimited Local Context Extraction",
      "Client-side Secret Sanitizer (Keys, Tokens, Auth)",
      "1-Click Structured Markdown Copy",
      "Full Support for Claude, ChatGPT, Gemini & DeepSeek",
      "100% Local In-Browser Processing (Zero Telemetry)",
      "Standard Community Support",
    ],
  },
  {
    name: "Pro Sync",
    price: 79,
    period: "/ month",
    description: "Multi-model orchestration, live telemetry radar, and encrypted cloud sync.",
    buttonText: "Get Pro Sync",
    href: "#pricing",
    isPopular: true,
    features: [
      "Everything in Starter, plus:",
      "Anchored Multi-Tier Quota Radar & Countdowns",
      "Floating In-Chat Quick Handoff Action Pill",
      "Encrypted Multi-Device Capsule Sync (Supabase RLS)",
      "Multi-Model BYOK AI Synthesis (Gemini, Groq, Claude)",
      "Custom Capsule Structure & Token Budgets",
      "Priority Developer Support & Early Beta Features",
    ],
  },
  {
    name: "Team / Studio",
    price: 199,
    period: "/ month",
    description: "Shared context architecture for engineering squads pushing AI boundaries.",
    buttonText: "Join Team Access",
    href: "mailto:support@aicontextcompanion.com?subject=Team%20Access%20Inquiry",
    isPopular: false,
    features: [
      "Everything in Pro Sync, plus:",
      "Shared Team Knowledge & Capsule Repository",
      "Centralized BYOK API Key & Quota Distribution",
      "Custom Enterprise Secret Redaction Regex Patterns",
      "Role-Based Access Control (Admin / Member)",
      "Dedicated Slack / Discord Engineering Channel",
      "Custom Invoice & GST Billing for India / Global",
    ],
  },
];

interface PricingProps {
  plans?: PricingPlan[];
  title?: string;
  description?: string;
}

export function Pricing({
  plans = defaultPlans,
  title = "Simple, Honest Monthly Pricing",
  description = "No opaque credits. No forced annual commitments. Pure monthly pricing in Indian Rupees.",
}: PricingProps) {
  return (
    <div className="container max-w-6xl mx-auto py-16 px-4">
      <div className="text-center space-y-4 mb-14">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-100/70 text-amber-900 border border-amber-200/80 mb-2">
          <Zap className="size-3.5 text-amber-600 fill-amber-600" />
          Transparent Developer Pricing
        </div>
        <h2 className="text-3xl font-bold tracking-tight sm:text-4xl text-zinc-900">
          {title}
        </h2>
        <p className="text-zinc-600 text-base max-w-xl mx-auto whitespace-pre-line">
          {description}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 items-stretch">
        {plans.map((plan, idx) => (
          <motion.div
            key={plan.name}
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.4, delay: idx * 0.1 }}
            className={cn(
              "relative flex flex-col rounded-2xl border p-7 bg-white shadow-sm transition-all duration-200 hover:shadow-lg",
              plan.isPopular
                ? "border-zinc-900 shadow-md ring-2 ring-zinc-900/10"
                : "border-stone-200 hover:border-stone-300"
            )}
          >
            {plan.isPopular && (
              <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                <span className="inline-flex items-center gap-1 rounded-full bg-zinc-900 px-3 py-0.5 text-xs font-medium text-white shadow-sm">
                  <Star className="size-3 fill-amber-400 text-amber-400" />
                  Most Popular
                </span>
              </div>
            )}

            <div className="mb-6">
              <h3 className="text-xl font-bold text-zinc-900">{plan.name}</h3>
              <p className="mt-1.5 text-xs text-zinc-500 leading-relaxed min-h-[36px]">
                {plan.description}
              </p>
            </div>

            <div className="mb-6 flex items-baseline gap-1">
              <span className="text-4xl font-extrabold tracking-tight text-zinc-900">
                <NumberFlow
                  value={plan.price}
                  format={{
                    style: "currency",
                    currency: "INR",
                    maximumFractionDigits: 0,
                  }}
                />
              </span>
              <span className="text-sm font-medium text-zinc-500">
                {plan.period}
              </span>
            </div>

            <Link
              href={plan.href}
              className={cn(
                buttonVariants({
                  variant: plan.isPopular ? "default" : "outline",
                }),
                "w-full rounded-xl py-5 text-sm font-semibold transition-all",
                plan.isPopular
                  ? "bg-zinc-900 hover:bg-zinc-800 text-white shadow-sm"
                  : "border-stone-200 hover:bg-stone-50 text-zinc-800"
              )}
            >
              {plan.buttonText}
            </Link>

            <div className="mt-8 flex-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500 mb-4">
                What’s included
              </p>
              <ul className="space-y-3">
                {plan.features.map((feature, fIdx) => (
                  <li key={fIdx} className="flex items-start gap-2.5 text-xs text-zinc-700">
                    <div className="rounded-full p-0.5 bg-emerald-100/80 text-emerald-700 mt-0.5 shrink-0">
                      <Check className="size-3 stroke-[2.5]" />
                    </div>
                    <span className="leading-snug">{feature}</span>
                  </li>
                ))}
              </ul>
            </div>
          </motion.div>
        ))}
      </div>

      <div className="mt-12 text-center text-xs text-zinc-500">
        Prices shown in Indian Rupees (INR). Payments processed securely via Razorpay with UPI, NetBanking & Cards. Cancel anytime.
      </div>
    </div>
  );
}

export default Pricing;
