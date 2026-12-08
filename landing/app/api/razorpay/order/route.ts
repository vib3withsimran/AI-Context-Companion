import Razorpay from 'razorpay';
import { NextResponse } from 'next/server';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rl = checkRateLimit(`rzp-order:${ip}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many requests. Please wait a minute and try again.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } },
    );
  }

  try {
    const body = await req.json().catch(() => null);
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const rawPlan = body?.plan;
    const plan = rawPlan === 'team' ? 'team' : rawPlan === 'pro' || rawPlan === undefined ? 'pro' : null;

    if (!email || email.length > 254 || !EMAIL_RE.test(email)) {
      return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 });
    }
    if (!plan) {
      return NextResponse.json({ error: 'Invalid plan selected.' }, { status: 400 });
    }

    const key_id = process.env.RAZORPAY_KEY_ID;
    const key_secret = process.env.RAZORPAY_KEY_SECRET;

    if (!key_id || !key_secret) {
      return NextResponse.json(
        { error: 'Payment gateway temporarily unavailable. Please contact support or try again later.' },
        { status: 503 },
      );
    }

    // Pro = ₹79 (7900 paise), Team = ₹199 (19900 paise)
    const amount = plan === 'team' ? 19900 : 7900;
    const planName = plan === 'team' ? 'AI Context Companion - Team / Studio' : 'AI Context Companion - Pro Sync';

    const rz = new Razorpay({ key_id, key_secret });

    const order = await rz.orders.create({
      amount,
      currency: 'INR',
      receipt: `acc_${Date.now()}`,
      notes: {
        email,
        plan,
        planName,
      },
    });

    return NextResponse.json({
      id: order.id,
      amount: order.amount,
      currency: order.currency,
      key_id,
      planName,
    });
  } catch (e: any) {
    return NextResponse.json(
      { error: e?.error?.description || e?.message || 'Could not create Razorpay order' },
      { status: 500 },
    );
  }
}
