import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rl = checkRateLimit(`uninstall-fb:${ip}`, 5, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { ok: false, error: 'Too many submissions. Please try again shortly.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } },
    );
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid request.' }, { status: 400 });
  }

  const reason = typeof body?.reason === 'string' ? body.reason.trim().slice(0, 200) : '';
  const details = typeof body?.details === 'string' ? body.details.trim().slice(0, 5000) : null;
  const version = typeof body?.version === 'string' ? body.version.trim().slice(0, 40) : null;

  if (!reason) {
    return NextResponse.json({ ok: false, error: 'Please select a reason.' }, { status: 400 });
  }

  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) {
      return NextResponse.json({ ok: false, error: 'Database not configured.' }, { status: 500 });
    }

    const supabase = createClient(url, key);
    const { error } = await supabase.from('uninstall_feedback').insert({
      reason,
      details: details || null,
      version,
    });

    if (error) {
      return NextResponse.json({ ok: false, error: 'Could not save feedback.' }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false, error: 'Could not save feedback.' }, { status: 500 });
  }
}
