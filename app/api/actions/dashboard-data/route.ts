import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

export async function GET(req: NextRequest) {
  const shop = req.nextUrl.searchParams.get('shop');
  if (!shop) return NextResponse.json({ error: 'Missing shop' }, { status: 400 });

  const { data: merchant } = await supabase
    .from('merchants')
    .select('id, subscription_status, trial_ends_at, plan_name, installed_at, shop_domain')
    .eq('shop_domain', shop)
    .single();

  if (!merchant) return NextResponse.json({ error: 'Merchant not found' }, { status: 404 });

  // Get today's start
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  // Get week start
  const weekStart = new Date();
  weekStart.setDate(weekStart.getDate() - 7);

  // Total orders analyzed
  const { count: totalOrders } = await supabase
    .from('orders')
    .select('*', { count: 'exact', head: true })
    .eq('merchant_id', merchant.id);

  // High risk this week
  const { count: highRiskWeek } = await supabase
    .from('predictions')
    .select('*', { count: 'exact', head: true })
    .eq('merchant_id', merchant.id)
    .gte('risk_score', 7)
    .gte('created_at', weekStart.toISOString());

  // Actions taken this week
  const { count: actionsTaken } = await supabase
    .from('predictions')
    .select('*', { count: 'exact', head: true })
    .eq('merchant_id', merchant.id)
    .eq('action_taken', true)
    .gte('created_at', weekStart.toISOString());

  // Today's orders with predictions
  const { data: todayOrders } = await supabase
    .from('orders')
    .select(`
      id,
      shopify_order_id,
      order_data,
      created_at,
      predictions (
        id,
        risk_score,
        risk_reason,
        recommended_action,
        action_detail,
        action_taken,
        action_taken_at
      )
    `)
    .eq('merchant_id', merchant.id)
    .gte('created_at', todayStart.toISOString())
    .order('created_at', { ascending: false });

  // Pattern summary
  const { data: pattern } = await supabase
    .from('historical_patterns')
    .select('pattern_summary, generated_at')
    .eq('merchant_id', merchant.id)
    .order('generated_at', { ascending: false })
    .limit(1)
    .single();

  return NextResponse.json({
    merchant,
    stats: {
      totalOrders: totalOrders ?? 0,
      highRiskWeek: highRiskWeek ?? 0,
      actionsTaken: actionsTaken ?? 0,
      estimatedPrevented: Math.round((actionsTaken ?? 0) * 0.4),
    },
    todayOrders: todayOrders ?? [],
    patternSummary: pattern?.pattern_summary ?? null,
    patternGeneratedAt: pattern?.generated_at ?? null,
  });
}
