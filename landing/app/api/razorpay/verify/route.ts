import crypto from 'crypto';
import Razorpay from 'razorpay';
import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';

export async function POST(req: Request) {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = await req.json();

    const secret = process.env.RAZORPAY_KEY_SECRET;
    if (!secret) {
      return NextResponse.json({ ok: false, error: 'Payment gateway unconfigured' }, { status: 500 });
    }

    const expected = crypto
      .createHmac('sha256', secret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');

    const expectedBuf = Buffer.from(expected);
    const signatureBuf = Buffer.from(razorpay_signature || '');
    const isMatch =
      expectedBuf.length === signatureBuf.length &&
      crypto.timingSafeEqual(expectedBuf, signatureBuf);

    if (!isMatch) {
      return NextResponse.json({ ok: false, error: 'Invalid signature' }, { status: 400 });
    }

    // Identify plan and email from order notes
    const keyId = process.env.RAZORPAY_KEY_ID;
    if (keyId) {
      const rz = new Razorpay({ key_id: keyId, key_secret: secret });
      const order = await rz.orders.fetch(razorpay_order_id);
      const email = (order.notes as any)?.email as string | undefined;
      const plan = ((order.notes as any)?.plan as string) || 'pro';

      if (email && process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.NEXT_PUBLIC_SUPABASE_URL) {
        const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
        const { data } = await admin.auth.admin.listUsers({ perPage: 1000 });
        const user = data?.users.find((u) => u.email?.toLowerCase() === email.toLowerCase());
        if (user) {
          await admin.from('profiles').update({ plan }).eq('id', user.id);
        }
      }
    }

    return NextResponse.json({ ok: true });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err.message || 'Payment verification failed' }, { status: 500 });
  }
}
