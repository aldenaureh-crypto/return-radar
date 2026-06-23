import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { shopifyFetch } from '@/lib/shopify';

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const shop = searchParams.get('shop');
  const chargeId = searchParams.get('charge_id');

  if (!shop || !chargeId) {
    return NextResponse.json({ error: 'Missing params' }, { status: 400 });
  }

  const { data: merchant } = await supabase
    .from('merchants')
    .select('*')
    .eq('shop_domain', shop)
    .single();

  if (!merchant) return NextResponse.json({ error: 'Merchant not found' }, { status: 404 });

  // Activate the charge
  await shopifyFetch<unknown>(
    shop,
    merchant.access_token,
    `/recurring_application_charges/${chargeId}/activate.json`
  ).catch(() => {});

  // Fetch charge to confirm status
  const result = await shopifyFetch<{ recurring_application_charge: { status: string; name: string } }>(
    shop,
    merchant.access_token,
    `/recurring_application_charges/${chargeId}.json`
  ).catch(() => null);

  const status = result?.recurring_application_charge?.status;

  if (status === 'active') {
    await supabase
      .from('merchants')
      .update({ subscription_status: 'active', plan_name: 'ReturnRadar $29/mo' })
      .eq('shop_domain', shop);
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL!;
  return NextResponse.redirect(`${appUrl}/dashboard?shop=${shop}`);
}
