import { NextRequest, NextResponse } from 'next/server';

// Entry point: /api/auth/install?shop=mystore.myshopify.com
export async function GET(req: NextRequest) {
  const shop = req.nextUrl.searchParams.get('shop');
  if (!shop) return NextResponse.json({ error: 'Missing shop' }, { status: 400 });

  const appUrl = process.env.NEXT_PUBLIC_APP_URL!;
  const redirectUri = `${appUrl}/api/auth/callback`;
  const scopes = process.env.SHOPIFY_SCOPES!;
  const apiKey = process.env.SHOPIFY_API_KEY!;
  const state = crypto.randomUUID();

  const authUrl =
    `https://${shop}/admin/oauth/authorize` +
    `?client_id=${apiKey}` +
    `&scope=${scopes}` +
    `&redirect_uri=${encodeURIComponent(redirectUri)}` +
    `&state=${state}`;

  const res = NextResponse.redirect(authUrl);
  // Store state in cookie for CSRF validation
  res.cookies.set('rr_oauth_state', state, { httpOnly: true, sameSite: 'lax', maxAge: 600 });
  return res;
}
