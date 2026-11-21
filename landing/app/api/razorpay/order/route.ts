import Razorpay from 'razorpay';
import { NextResponse } from 'next/server';

export async function POST(req: Request) {
  const { email } = await req.json();
  if (!email) return NextResponse.json({ error: 'Email required' }, { status: 400 });
  const rz = new Razorpay({ key_id: process.env.RAZORPAY_KEY_ID!, key_secret: process.env.RAZORPAY_KEY_SECRET! });
  try {
    const order = await rz.orders.create({
      amount: 49900, // INR 499.00 in paise
      currency: 'INR',
      receipt: `acc_${Date.now()}`,
      notes: { email },
    });
    return NextResponse.json(order);
  } catch (e: any) {
    return NextResponse.json({ error: e?.error?.description ?? 'Could not create order' }, { status: 500 });
  }
}
