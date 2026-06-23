import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { sendEmail } from '@/lib/resend';

export async function POST(req: NextRequest) {
  const { predictionId, to, subject, html, fromName } = (await req.json()) as {
    predictionId: string;
    to: string;
    subject: string;
    html: string;
    fromName: string;
  };

  const { error: sendError } = await sendEmail({ to, subject, html, fromName });
  if (sendError) return NextResponse.json({ error: 'Email failed' }, { status: 500 });

  await supabase
    .from('predictions')
    .update({ action_taken: true, action_taken_at: new Date().toISOString() })
    .eq('id', predictionId);

  return NextResponse.json({ ok: true });
}
