import Razorpay from 'razorpay';
import { NextResponse } from 'next/server';

export async function POST(req: Request) {
  try {
    const { email, plan = 'pro' } = await req.json();
    if (!email) {
      return NextResponse.json({ error: 'Email is required' }, { status: 400 });
    }

    const key_id = process.env.RAZORPAY_KEY_ID;
    const key_secret = process.env.RAZORPAY_KEY_SECRET;

    if (!key_id || !key_secret) {
      return NextResponse.json(
        { error: 'Razorpay keys not configured. Please add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in .env.local' },
        { status: 500 }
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
      { status: 500 }
    );
  }
}
