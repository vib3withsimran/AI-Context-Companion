'use client';
import { useState } from 'react';

declare global { interface Window { Razorpay: any } }

export default function PayButton({ label = 'Get Pro' }: { label?: string }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const pay = async () => {
    setBusy(true); setMsg('');
    try {
      const email = window.prompt('Email you use in the extension:');
      if (!email) return;
      const order = await fetch('/api/razorpay/order', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email }) }).then((r) => r.json());
      if (order.error) throw new Error(order.error);
      new window.Razorpay({
        key: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
        order_id: order.id, amount: order.amount, currency: order.currency,
        name: 'AI Context Companion', description: 'Pro, one year', prefill: { email },
        theme: { color: '#818cf8' },
        handler: async (r: any) => {
          const v = await fetch('/api/razorpay/verify', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(r) }).then((x) => x.json());
          setMsg(v.ok ? 'You are on Pro. Sign in to the extension to continue.' : 'Payment could not be verified. Contact support.');
        },
      }).open();
    } catch (e: any) { setMsg(e.message); } finally { setBusy(false); }
  };

  return (
    <div>
      <button onClick={pay} disabled={busy} className="w-full rounded-xl bg-white/90 px-4 py-2.5 text-sm font-medium text-slate-900 transition hover:bg-white disabled:opacity-50">{label}</button>
      {msg && <p className="mt-2 text-xs text-white/60">{msg}</p>}
    </div>
  );
}
