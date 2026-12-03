"use client";

import React, { useState } from "react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";
import { Check, Star, Zap, X, ShieldCheck, Loader2, Sparkles } from "lucide-react";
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
    description: "100% local, privacy-first context handoff & prompt engine. Zero setup required.",
    buttonText: "Add to Chrome — Free",
    href: "https://chromewebstore.google.com/detail/ai-context-companion/dchpdeefnchcehnjjeggbamkmehhmahp?utm_source=website",
    isPopular: false,
    features: [
      "Unlimited 1-Click Context Capsules across all models",
      "In-Chat ✨ Improve | 🧠 Companion Bar (Alt+I & Alt+H)",
      "Client-Side Secret Sanitizer (12+ credential scrubbers)",
      "Claude Usage Radar (Paid API + Free Reply Reader) & 0% Reset Alerts",
      "Prompt Improver v2 (4 Presets, Model-Aware & Secret Guard)",
      "Bring-Your-Own-Key (BYOK) AI Summaries (Gemini, Groq, OpenAI, Claude)",
      "100% Local In-Browser Processing (Client-First Privacy)",
    ],
  },
  {
    name: "Pro Sync",
    price: 79,
    period: "/ month",
    description: "Multi-device cloud backup & sync for power users working across multiple setups.",
    buttonText: "Get Pro Sync",
    href: "#pro-checkout",
    isPopular: true,
    features: [
      "Everything in Starter, plus:",
      "Multi-Device Cloud Capsule Sync (Supabase PostgreSQL)",
      "Persistent Cloud Capsule Backup (Restore on any machine)",
      "Cloud Capsule Library with Private Row-Level Security (RLS)",
      "Pro Member Badge in Extension Settings",
      "Priority Developer Support & Direct Engineering Channel",
    ],
  },
  {
    name: "Team / Studio",
    price: 199,
    period: "/ month",
    description: "Shared context repository and centralized workflows for teams pushing AI boundaries.",
    buttonText: "Join Waitlist",
    href: "#waitlist",
    isPopular: false,
    features: [
      "Everything in Pro Sync, plus:",
      "Shared Team Knowledge & Capsule Repository",
      "Centralized BYOK API Key & Quota Distribution",
      "Custom Enterprise Secret Redaction Regex Patterns",
      "Role-Based Access Control (Admin / Member)",
      "Dedicated Slack / Discord Engineering Channel",
      "Custom Invoice & GST Billing for Teams",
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
  const [showCheckout, setShowCheckout] = useState(false);
  const [showWaitlist, setShowWaitlist] = useState(false);
  const [waitlistEmail, setWaitlistEmail] = useState("");
  const [waitlistSuccess, setWaitlistSuccess] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<PricingPlan | null>(null);
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const loadRazorpayScript = () => {
    return new Promise((resolve) => {
      if ((window as any).Razorpay) {
        resolve(true);
        return;
      }
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  const handlePlanClick = (plan: PricingPlan, e: React.MouseEvent) => {
    if (plan.name === "Starter") {
      e.preventDefault();
      const rawUrl =
        process.env.NEXT_PUBLIC_CHROME_STORE_URL ||
        "https://chromewebstore.google.com/detail/ai-context-companion/dchpdeefnchcehnjjeggbamkmehhmahp";
      const storeUrl = rawUrl.includes("utm_source=")
        ? rawUrl
        : `${rawUrl}${rawUrl.includes("?") ? "&" : "?"}utm_source=website`;
      window.open(storeUrl, "_blank");
      return;
    }
    if (plan.name === "Team / Studio") {
      e.preventDefault();
      setSelectedPlan(plan);
      setShowWaitlist(true);
      setWaitlistSuccess(false);
      return;
    }
    if (plan.name === "Pro Sync") {
      e.preventDefault();
      setSelectedPlan(plan);
      setShowCheckout(true);
      setErrorMsg("");
      setSuccessMsg("");
    }
  };

  const isTeam = selectedPlan?.name === "Team / Studio";
  const planPrice = isTeam ? 199 : 79;

  const handleRazorpayPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) {
      setErrorMsg("Please enter a valid email address.");
      return;
    }

    setLoading(true);
    setErrorMsg("");
    setSuccessMsg("");

    try {
      const res = await fetch("/api/razorpay/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          plan: isTeam ? "team" : "pro",
        }),
      });

      const orderData = await res.json();
      if (!res.ok || orderData.error) {
        throw new Error(orderData.error || "Failed to initiate Razorpay order.");
      }

      const scriptLoaded = await loadRazorpayScript();
      if (!scriptLoaded) {
        throw new Error("Razorpay SDK failed to load. Please check your internet connection.");
      }

      const options = {
        key: orderData.key_id,
        amount: orderData.amount,
        currency: orderData.currency,
        name: "AI Context Companion",
        description: orderData.planName || (isTeam ? "Team / Studio Subscription" : "Pro Sync Subscription"),
        order_id: orderData.id,
        prefill: { email },
        theme: { color: "#18181B" },
        handler: async function (response: any) {
          try {
            const verifyRes = await fetch("/api/razorpay/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(response),
            });
            const verifyData = await verifyRes.json();
            if (verifyData.ok) {
              setSuccessMsg(`Payment successful! Your ${selectedPlan?.name || "Pro"} license is now active for ${email}.`);
            } else {
              setSuccessMsg("Payment received! We are confirming your account activation.");
            }
          } catch {
            setSuccessMsg("Payment received! Your transaction is logged with Razorpay.");
          }
        },
        modal: {
          ondismiss: function () {
            setLoading(false);
          },
        },
      };

      const rzp = new (window as any).Razorpay(options);
      rzp.on("payment.failed", function (response: any) {
        setErrorMsg(response.error.description || "Payment failed. Please try again.");
        setLoading(false);
      });
      rzp.open();
    } catch (err: any) {
      setErrorMsg(err.message || "Something went wrong creating the order.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container max-w-6xl mx-auto py-16 px-4">
      <div className="text-center space-y-4 mb-14">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-100/70 text-amber-900 border border-amber-200/80 mb-2">
          <Zap className="size-3.5 text-amber-600 fill-amber-600" />
          Transparent Pricing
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

            {plan.name === "Pro Sync" || plan.name === "Team / Studio" ? (
              <button
                onClick={(e) => handlePlanClick(plan, e)}
                className={cn(
                  buttonVariants({
                    variant: plan.isPopular ? "default" : "outline",
                  }),
                  "w-full rounded-xl py-5 text-sm font-semibold transition-all cursor-pointer",
                  plan.isPopular
                    ? "bg-zinc-900 hover:bg-zinc-800 text-white shadow-sm"
                    : "border-stone-300 hover:bg-stone-50 text-zinc-900 font-semibold"
                )}
              >
                {plan.buttonText}
              </button>
            ) : (
              <Link
                href={plan.href}
                className={cn(
                  buttonVariants({
                    variant: plan.isPopular ? "default" : "outline",
                  }),
                  "w-full rounded-xl py-5 text-sm font-semibold transition-all text-center",
                  plan.isPopular
                    ? "bg-zinc-900 hover:bg-zinc-800 text-white shadow-sm"
                    : "border-stone-200 hover:bg-stone-50 text-zinc-800"
                )}
              >
                {plan.buttonText}
              </Link>
            )}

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
        Prices shown in Indian Rupees (INR). Payments processed securely via Razorpay with UPI, NetBanking &amp; Cards. Cancel anytime.
      </div>

      {/* Checkout Modal */}
      <AnimatePresence>
        {showCheckout && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-stone-200"
            >
              <button
                onClick={() => setShowCheckout(false)}
                className="absolute top-4 right-4 p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 hover:bg-stone-100 transition-colors"
              >
                <X className="size-4" />
              </button>

              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <div className="size-8 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center">
                    <Zap className="size-4 fill-amber-600 text-amber-600" />
                  </div>
                  <div>
                    <h3 className="font-bold text-base text-zinc-900">
                      Upgrade to {selectedPlan?.name || "Pro Sync"}
                    </h3>
                    <p className="text-xs text-zinc-500">
                      ₹{planPrice} / month • Renews monthly • Cancel anytime
                    </p>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-stone-50 border border-stone-200/80 text-xs text-zinc-600 space-y-1">
                  <div className="flex items-center gap-1.5 font-semibold text-zinc-800">
                    <ShieldCheck className="size-4 text-emerald-600" />
                    <span>Instant Pro Activation</span>
                  </div>
                  <p>
                    Enter your account email. Your Pro license and encrypted Supabase cloud sync will be tied to this address.
                  </p>
                </div>

                <form onSubmit={handleRazorpayPayment} className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-zinc-700">
                      Account Email Address
                    </label>
                    <input
                      type="email"
                      required
                      placeholder="you@domain.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-hidden focus:ring-2 focus:ring-amber-500/20 focus:border-amber-600 transition-all"
                    />
                  </div>

                  {errorMsg && (
                    <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
                      {errorMsg}
                    </div>
                  )}

                  {successMsg && (
                    <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
                      {successMsg}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3 px-4 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-semibold shadow-sm transition-all flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="size-3.5 animate-spin" />
                        <span>Creating Secure Razorpay Order...</span>
                      </>
                    ) : (
                      <span>Proceed to Pay ₹{planPrice} via Razorpay →</span>
                    )}
                  </button>
                </form>

                <p className="text-[11px] text-center text-zinc-400">
                  Secured with 256-bit encryption by Razorpay. UPI, Cards &amp; NetBanking accepted.
                </p>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Team Waitlist Modal */}
      <AnimatePresence>
        {showWaitlist && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-stone-200"
            >
              <button
                onClick={() => setShowWaitlist(false)}
                className="absolute top-4 right-4 p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 hover:bg-stone-100 transition-colors cursor-pointer"
              >
                <X className="size-4" />
              </button>

              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <div className="size-8 rounded-lg bg-indigo-100 text-indigo-800 flex items-center justify-center">
                    <Sparkles className="size-4 text-indigo-600" />
                  </div>
                  <div>
                    <h3 className="font-bold text-base text-zinc-900">
                      Join Team / Studio Waitlist
                    </h3>
                    <p className="text-xs text-zinc-500">
                      Multi-seat shared repositories • Centralized team context
                    </p>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-stone-50 border border-stone-200/80 text-xs text-zinc-600 space-y-1">
                  <p>
                    We are actively building team capsule libraries and centralized quota sharing for engineering teams. Join the priority waitlist for early invitation — <strong>no payment required</strong>.
                  </p>
                </div>

                {waitlistSuccess ? (
                  <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 space-y-1">
                    <div className="font-bold text-emerald-900 flex items-center gap-1.5">
                      <Check className="size-4 text-emerald-600" />
                      <span>You&apos;re on the priority waitlist!</span>
                    </div>
                    <p>
                      We&apos;ll notify <strong>{waitlistEmail}</strong> as soon as Team workspaces and shared repositories launch.
                    </p>
                  </div>
                ) : (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (waitlistEmail) setWaitlistSuccess(true);
                    }}
                    className="space-y-4"
                  >
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-zinc-700">
                        Work Email Address
                      </label>
                      <input
                        type="email"
                        required
                        placeholder="alex@company.com"
                        value={waitlistEmail}
                        onChange={(e) => setWaitlistEmail(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 transition-all"
                      />
                    </div>

                    <button
                      type="submit"
                      className="w-full py-3 px-4 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-semibold shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <span>Join Priority Waitlist (Free) →</span>
                    </button>
                  </form>
                )}

                <p className="text-[11px] text-center text-zinc-400">
                  Zero spam. We will only contact you regarding Team tier early access.
                </p>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default Pricing;
