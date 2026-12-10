"use client";

import React, { useState } from "react";
import { Heart, Loader2, CheckCircle2 } from "lucide-react";

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

const PRESET_AMOUNTS = [50, 100, 250, 500];

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window !== "undefined" && window.Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function SupportCheckout() {
  const [amount, setAmount] = useState<string>("100");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [thanked, setThanked] = useState(false);

  const numericAmount = Number(amount);
  const isValid = Number.isFinite(numericAmount) && numericAmount >= 10 && numericAmount <= 100000;

  async function handleContribute() {
    setError(null);
    setThanked(false);

    if (!isValid) {
      setError("Please enter an amount between ₹10 and ₹1,00,000.");
      return;
    }

    setLoading(true);
    try {
      const [loaded, res] = await Promise.all([
        loadRazorpayScript(),
        fetch("/api/support/order", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ amountInr: numericAmount }),
        }),
      ]);

      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || "Could not start Razorpay checkout.");
        return;
      }

      if (!loaded || !window.Razorpay) {
        setError("Failed to load Razorpay Checkout. Please check your connection.");
        return;
      }

      const rzp = new window.Razorpay({
        key: data.keyId,
        amount: data.amount,
        currency: data.currency || "INR",
        name: "AI Context Companion",
        description: "Voluntary Support — Keep it 100% Free",
        order_id: data.orderId,
        theme: { color: "#18181b" },
        handler: () => {
          setThanked(true);
        },
      });
      rzp.open();
    } catch {
      setError("Network error while opening Razorpay Checkout.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rounded-2xl border border-stone-200 bg-stone-50/70 p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <p className="text-xs font-bold text-zinc-900">Pay What You Want (Razorpay · UPI / Card)</p>
          <p className="text-[11px] text-zinc-500">
            Choose any amount you like — 100% voluntary, no login required.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {PRESET_AMOUNTS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => {
                setAmount(String(preset));
                setError(null);
              }}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                Number(amount) === preset
                  ? "bg-zinc-900 text-white border-zinc-900"
                  : "bg-white text-zinc-700 border-stone-300 hover:bg-stone-100"
              }`}
            >
              ₹{preset}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
        <div className="relative flex-1">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-bold text-zinc-500">
            ₹
          </span>
          <input
            type="number"
            min={10}
            max={100000}
            step={1}
            value={amount}
            onChange={(e) => {
              setAmount(e.target.value);
              setError(null);
            }}
            placeholder="Custom amount (min ₹10)"
            aria-label="Custom contribution amount in INR"
            className="w-full rounded-xl border border-stone-300 bg-white pl-7 pr-3 py-2 text-sm font-semibold text-zinc-900 focus:outline-none focus:ring-2 focus:ring-zinc-900/15"
          />
        </div>
        <button
          type="button"
          onClick={handleContribute}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-zinc-900 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-zinc-800 disabled:opacity-60 transition-all cursor-pointer shrink-0"
        >
          {loading ? (
            <Loader2 className="size-3.5 animate-spin" />
          ) : (
            <Heart className="size-3.5 text-rose-400" />
          )}
          Support ₹{isValid ? numericAmount : "..."} via Razorpay
        </button>
      </div>

      {error && (
        <p className="text-[11px] font-medium text-rose-600">{error}</p>
      )}
      {thanked && (
        <div className="flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-semibold text-emerald-800">
          <CheckCircle2 className="size-4 shrink-0" />
          Thank you so much for supporting AI Context Companion and keeping it free for everyone!
        </div>
      )}
    </div>
  );
}
