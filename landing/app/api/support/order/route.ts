import { NextRequest, NextResponse } from 'next/server';
import Razorpay from 'razorpay';

const MIN_AMOUNT_INR = 10;
const MAX_AMOUNT_INR = 100000;

export async function POST(req: NextRequest) {
  try {
    const keyId = process.env.RAZORPAY_KEY_ID || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;

    if (!keyId || !keySecret) {
      return NextResponse.json(
        { error: 'Razorpay support checkout is not configured yet.' },
        { status: 503 }
      );
    }

    const body = await req.json().catch(() => null);
    const rawAmount = Number(body?.amountInr);
    if (!Number.isFinite(rawAmount) || rawAmount < MIN_AMOUNT_INR || rawAmount > MAX_AMOUNT_INR) {
      return NextResponse.json(
        { error: `Please enter an amount between ₹${MIN_AMOUNT_INR} and ₹${MAX_AMOUNT_INR}.` },
        { status: 400 }
      );
    }

    const amountPaise = Math.round(rawAmount * 100);
    const razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret });
    const order = await razorpay.orders.create({
      amount: amountPaise,
      currency: 'INR',
      receipt: `support_${Date.now()}`,
      notes: {
        purpose: 'voluntary_support',
        source: 'ai-context-companion-website',
      },
    });

    return NextResponse.json({
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      keyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || keyId,
    });
  } catch (err) {
    console.error('[Support Order Error]', err);
    return NextResponse.json({ error: 'Unable to initialize Razorpay order.' }, { status: 500 });
  }
}
