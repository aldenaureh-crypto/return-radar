import { supabase, Merchant } from './supabase';

// Reads the shop from the session cookie set during OAuth
export function getShopFromCookie(cookieHeader: string | null): string | null {
  if (!cookieHeader) return null;
  const match = cookieHeader.match(/rr_shop=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

export async function getMerchantByShop(shop: string): Promise<Merchant | null> {
  const { data } = await supabase
    .from('merchants')
    .select('*')
    .eq('shop_domain', shop)
    .single();
  return data as Merchant | null;
}

export function isTrialExpired(merchant: Merchant): boolean {
  if (merchant.subscription_status === 'active') return false;
  if (merchant.subscription_status === 'cancelled') return true;
  return new Date(merchant.trial_ends_at) < new Date();
}
