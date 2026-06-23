import { createClient, SupabaseClient } from '@supabase/supabase-js';

let _supabase: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient {
  if (!_supabase) {
    _supabase = createClient(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );
  }
  return _supabase;
}

// Convenience alias used throughout the app
export const supabase = new Proxy({} as SupabaseClient, {
  get(_target, prop) {
    return (getSupabase() as unknown as Record<string | symbol, unknown>)[prop];
  },
});

export type Merchant = {
  id: string;
  shop_domain: string;
  access_token: string;
  installed_at: string;
  subscription_status: 'trial' | 'active' | 'cancelled';
  trial_ends_at: string;
  plan_name: string | null;
};

export type Order = {
  id: string;
  merchant_id: string;
  shopify_order_id: string;
  order_data: Record<string, unknown>;
  created_at: string;
};

export type Prediction = {
  id: string;
  order_id: string;
  merchant_id: string;
  risk_score: number | null;
  risk_reason: string | null;
  recommended_action: 'send_size_guide' | 'send_confirmation_email' | 'include_packing_insert' | 'flag_for_review' | null;
  action_detail: string | null;
  action_taken: boolean;
  action_taken_at: string | null;
  created_at: string;
};

export type HistoricalPattern = {
  id: string;
  merchant_id: string;
  pattern_summary: string;
  generated_at: string;
};
