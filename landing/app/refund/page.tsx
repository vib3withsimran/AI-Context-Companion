import React from "react";
import Link from "next/link";
import { ArrowLeft, RefreshCw, AlertCircle, CheckCircle2 } from "lucide-react";

export const metadata = {
  title: "Cancellation & Refund Policy — AI Context Companion",
  description: "Subscription cancellation and non-refundable digital service policy for AI Context Companion.",
};

export default function RefundPage() {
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
            <RefreshCw className="size-5" />
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-zinc-900">
            Cancellation &amp; Refund Policy
          </h1>
          <p className="text-xs text-zinc-500">Last updated: November 2026</p>
        </div>

        <div className="space-y-6 text-sm text-zinc-700 leading-relaxed">
          {/* Key Summary Alert */}
          <div className="p-4 rounded-xl bg-amber-50/80 border border-amber-200/80 text-xs text-amber-950 space-y-1.5">
            <div className="flex items-center gap-2 font-bold text-amber-900">
              <AlertCircle className="size-4 shrink-0 text-amber-700" />
              <span>Policy Overview: Cancel Anytime • No Refunds on Digital Subscriptions</span>
            </div>
            <p className="leading-relaxed pl-6">
              Because AI Context Companion offers a generous Free tier to test all core functionality before purchasing, and digital access is unlocked instantly upon payment, all subscription charges are strictly <strong>non-refundable</strong>. You may, however, <strong>cancel your recurring subscription at any time</strong> with zero penalties.
            </p>
          </div>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-zinc-900 flex items-center gap-2">
              <CheckCircle2 className="size-4 text-emerald-600" />
              1. Hassle-Free Cancellation Anytime
            </h2>
            <p>
              You have full control over your subscription. You can cancel your recurring monthly membership (Pro Sync at ₹79/month or Team at ₹199/month) at any time prior to the next billing date:
            </p>
            <ul className="list-disc pl-5 space-y-1 text-xs text-zinc-600">
              <li>
                <strong>Direct Email Cancellation:</strong> Email our team at <a href="mailto:support@aicontextcompanion.com" className="text-amber-700 font-semibold underline">support@aicontextcompanion.com</a> with your registered email and Razorpay payment details, and we will cancel your renewal within 24 business hours.
              </li>
              <li>
                <strong>Account Settings:</strong> You can manage and disable automatic renewal directly through your subscriber dashboard.
              </li>
            </ul>
            <p className="text-xs text-zinc-600 bg-stone-100 p-3 rounded-lg border border-stone-200">
              <strong>Post-Cancellation Access:</strong> When you cancel, you will continue to have full access to your Pro or Team features until the end of your current paid billing period. Your subscription will simply not renew on the next monthly billing cycle.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-zinc-900">2. Non-Refundable Digital Services</h2>
            <p>
              Except where required by applicable consumer law, all purchases, monthly subscription fees, and renewals are final and non-refundable. We do not provide prorated refunds, credits, or fee returns for partially used billing cycles, downgrade requests, or unused features.
            </p>
            <p className="text-xs text-zinc-600">
              We strongly encourage all prospective subscribers to use the <strong>Free tier</strong> to evaluate the extension, in-chat floating action pill, turn tracking radar, and secret redaction engine before upgrading to a paid plan.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-zinc-900">3. Duplicate Charges or Technical Billing Errors</h2>
            <p>
              In the unlikely event that a technical malfunction or gateway issue results in duplicate deductions for the same billing period, we will promptly refund the verified duplicate transaction to your original payment method via Razorpay within 5–7 business days upon notification.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-zinc-900">4. Support &amp; Billing Assistance</h2>
            <p>
              If you have any questions about an invoice, want to verify your cancellation status, or need assistance, please contact us directly:
            </p>
            <div className="p-4 rounded-xl bg-stone-100 border border-stone-200 text-xs font-mono text-zinc-800 space-y-1">
              <div>Developer: <span className="font-semibold text-zinc-900">Simran Gupta (AI Context Companion)</span></div>
              <div>Support Email: <a href="mailto:support@aicontextcompanion.com" className="text-amber-700 font-semibold underline">support@aicontextcompanion.com</a></div>
              <div>Response Window: <span className="font-semibold text-zinc-900">Within 24–48 business hours</span></div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
