import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { supabase } from '@/lib/supabase';
import { predictOrderRisk } from '@/lib/anthropic';

export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const hmac = req.headers.get('x-shopify-hmac-sha256') ?? '';
  const shop = req.headers.get('x-shopify-shop-domain') ?? '';

  // Verify HMAC signature
  const digest = crypto
    .createHmac('sha256', process.env.SHOPIFY_API_SECRET!)
    .update(rawBody)
    .digest('base64');

  if (digest !== hmac) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const order = JSON.parse(rawBody);

  // Find merchant
  const { data: merchant } = await supabase
    .from('merchants')
    .select('id, access_token')
    .eq('shop_domain', shop)
    .single();

  if (!merchant) return NextResponse.json({ ok: true });

  // Save order
  const { data: savedOrder } = await supabase
    .from('orders')
    .insert({
      merchant_id: merchant.id,
      shopify_order_id: String(order.id),
      order_data: order,
    })
    .select()
    .single();

  if (!savedOrder) return NextResponse.json({ ok: true });

  // Get pattern summary
  const { data: pattern } = await supabase
    .from('historical_patterns')
    .select('pattern_summary')
    .eq('merchant_id', merchant.id)
    .order('generated_at', { ascending: false })
    .limit(1)
    .single();

  const patternSummary = pattern?.pattern_summary ?? 'No historical pattern data available yet.';

  // Build order profile
  const lineItems = (order.line_items ?? []) as Array<{ title: string; product_type?: string; variant_title?: string; quantity: number }>;
  const orderProfile = JSON.stringify({
    orderNumber: order.order_number,
    orderTotal: order.total_price,
    itemCount: lineItems.reduce((sum: number, i) => sum + i.quantity, 0),
    products: lineItems.map((i) => ({ title: i.title, type: i.product_type, variant: i.variant_title })),
    customerEmail: order.email,
    shippingCountry: order.shipping_address?.country,
    shippingProvince: order.shipping_address?.province,
  });

  // Run prediction (non-blocking from webhook response perspective)
  const prediction = await predictOrderRisk(patternSummary, orderProfile);

  await supabase.from('predictions').insert({
    order_id: savedOrder.id,
    merchant_id: merchant.id,
    risk_score: prediction?.riskScore ?? null,
    risk_reason: prediction?.riskReason ?? null,
    recommended_action: prediction?.recommendedAction ?? null,
    action_detail: prediction?.actionDetail ?? null,
    action_taken: false,
  });

  return NextResponse.json({ ok: true });
}
