import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { createSubscriptionCharge } from '@/lib/shopify';

export async function POST(req: NextRequest) {
  const { shop } = (await req.json()) as { shop: string };

  const { data: merchant } = await supabase
    .from('merchants')
    .select('access_token')
    .eq('shop_domain', shop)
    .single();

  if (!merchant) return NextResponse.json({ error: 'Merchant not found' }, { status: 404 });

  const charge = await createSubscriptionCharge(
    shop,
    merchant.access_token,
    process.env.NEXT_PUBLIC_APP_URL!
  );

  return NextResponse.json({ confirmationUrl: charge.confirmation_url });
}
