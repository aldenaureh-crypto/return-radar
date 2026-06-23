import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { registerWebhook } from '@/lib/shopify';

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const shop = searchParams.get('shop');
  const code = searchParams.get('code');
  const state = searchParams.get('state');
  const storedState = req.cookies.get('rr_oauth_state')?.value;

  if (!shop || !code || !state || state !== storedState) {
    return NextResponse.json({ error: 'Invalid OAuth callback' }, { status: 400 });
  }

  // Exchange code for access token
  const tokenRes = await fetch(`https://${shop}/admin/oauth/access_token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      client_id: process.env.SHOPIFY_API_KEY,
      client_secret: process.env.SHOPIFY_API_SECRET,
      code,
    }),
  });

  if (!tokenRes.ok) {
    return NextResponse.json({ error: 'Token exchange failed' }, { status: 500 });
  }

  const { access_token } = (await tokenRes.json()) as { access_token: string };

  const trialEndsAt = new Date();
  trialEndsAt.setDate(trialEndsAt.getDate() + 14);

  // Upsert merchant
  const { data: merchant } = await supabase
    .from('merchants')
    .upsert(
      {
        shop_domain: shop,
        access_token,
        installed_at: new Date().toISOString(),
        subscription_status: 'trial',
        trial_ends_at: trialEndsAt.toISOString(),
      },
      { onConflict: 'shop_domain' }
    )
    .select()
    .single();

  if (!merchant) {
    return NextResponse.json({ error: 'Failed to save merchant' }, { status: 500 });
  }

  // Register webhook (best-effort)
  try {
    await registerWebhook(shop, access_token, process.env.NEXT_PUBLIC_APP_URL!);
  } catch (e) {
    console.error('Webhook registration failed:', e);
  }

  // Trigger historical analysis in the background
  fetch(`${process.env.NEXT_PUBLIC_APP_URL}/api/actions/analyze-history`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ shop }),
  }).catch(() => {});

  // Set shop cookie and redirect into app
  const appUrl = process.env.NEXT_PUBLIC_APP_URL!;
  const res = NextResponse.redirect(`${appUrl}/onboarding?shop=${shop}`);
  res.cookies.set('rr_shop', shop, { httpOnly: true, sameSite: 'none', secure: true, maxAge: 60 * 60 * 24 * 30 });
  res.cookies.delete('rr_oauth_state');
  return res;
}
