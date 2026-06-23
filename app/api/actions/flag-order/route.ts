import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { shopifyFetch, shopifyPut } from '@/lib/shopify';

export async function POST(req: NextRequest) {
  const { predictionId, shop, shopifyOrderId } = (await req.json()) as {
    predictionId: string;
    shop: string;
    shopifyOrderId: string;
  };

  const { data: merchant } = await supabase
    .from('merchants')
    .select('access_token')
    .eq('shop_domain', shop)
    .single();

  if (!merchant) return NextResponse.json({ error: 'Merchant not found' }, { status: 404 });

  // Get existing tags
  const orderResult = await shopifyFetch<{ order: { tags: string } }>(
    shop,
    merchant.access_token,
    `/orders/${shopifyOrderId}.json?fields=tags`
  );

  const existingTags = orderResult.order.tags || '';
  const newTags = existingTags
    ? `${existingTags}, return-risk`
    : 'return-risk';

  await shopifyPut(shop, merchant.access_token, `/orders/${shopifyOrderId}.json`, {
    order: { id: shopifyOrderId, tags: newTags },
  });

  await supabase
    .from('predictions')
    .update({ action_taken: true, action_taken_at: new Date().toISOString() })
    .eq('id', predictionId);

  return NextResponse.json({ ok: true });
}
