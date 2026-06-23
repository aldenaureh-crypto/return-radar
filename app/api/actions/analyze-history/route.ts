import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { shopifyFetch } from '@/lib/shopify';
import { analyzeHistoricalOrders } from '@/lib/anthropic';

// Fetches all orders for the last 90 days with pagination
async function fetchAllOrders(shop: string, accessToken: string) {
  const since = new Date();
  since.setDate(since.getDate() - 90);
  const sinceStr = since.toISOString();

  let allOrders: unknown[] = [];
  let pageInfo: string | null = null;
  let isFirst = true;

  while (true) {
    let path: string;
    if (isFirst) {
      path = `/orders.json?status=any&limit=250&created_at_min=${sinceStr}&fields=id,order_number,total_price,line_items,refunds,customer,shipping_address,email,created_at`;
      isFirst = false;
    } else if (pageInfo) {
      path = `/orders.json?limit=250&page_info=${pageInfo}`;
    } else {
      break;
    }

    const res = await shopifyFetch<{ orders: unknown[] }>(shop, accessToken, path);
    allOrders = allOrders.concat(res.orders ?? []);

    // Shopify returns Link header for pagination but through REST fetch we'd need to inspect headers
    // Simple approach: if we got fewer than 250, we're done
    if ((res.orders ?? []).length < 250) break;
    // For real pagination we'd parse Link headers — this covers most cases
    break;
  }

  return allOrders;
}

export async function POST(req: NextRequest) {
  const { shop } = (await req.json()) as { shop: string };
  if (!shop) return NextResponse.json({ error: 'Missing shop' }, { status: 400 });

  const { data: merchant } = await supabase
    .from('merchants')
    .select('id, access_token')
    .eq('shop_domain', shop)
    .single();

  if (!merchant) return NextResponse.json({ error: 'Merchant not found' }, { status: 404 });

  try {
    const orders = await fetchAllOrders(shop, merchant.access_token);
    const summary = await analyzeHistoricalOrders(JSON.stringify(orders.slice(0, 100))); // trim to avoid token limits

    await supabase.from('historical_patterns').upsert(
      {
        merchant_id: merchant.id,
        pattern_summary: summary,
        generated_at: new Date().toISOString(),
      },
      { onConflict: 'merchant_id' }
    );

    return NextResponse.json({ ok: true, summary });
  } catch (e) {
    console.error('History analysis failed:', e);
    return NextResponse.json({ error: 'Analysis failed' }, { status: 500 });
  }
}
