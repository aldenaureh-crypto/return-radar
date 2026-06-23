-- Run this in your Supabase SQL editor to set up the schema

-- Enable UUID extension
create extension if not exists "pgcrypto";

-- merchants
create table if not exists merchants (
  id uuid primary key default gen_random_uuid(),
  shop_domain text unique not null,
  access_token text not null,
  installed_at timestamptz default now(),
  subscription_status text not null default 'trial',
  trial_ends_at timestamptz,
  plan_name text
);

alter table merchants enable row level security;
-- Service role bypasses RLS; no public client access needed

-- orders
create table if not exists orders (
  id uuid primary key default gen_random_uuid(),
  merchant_id uuid not null references merchants(id) on delete cascade,
  shopify_order_id text not null,
  order_data jsonb not null default '{}',
  created_at timestamptz default now()
);

alter table orders enable row level security;

create index if not exists orders_merchant_id_idx on orders(merchant_id);
create index if not exists orders_created_at_idx on orders(created_at);

-- predictions
create table if not exists predictions (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  merchant_id uuid not null references merchants(id) on delete cascade,
  risk_score integer check (risk_score between 1 and 10),
  risk_reason text,
  recommended_action text,
  action_detail text,
  action_taken boolean not null default false,
  action_taken_at timestamptz,
  created_at timestamptz default now()
);

alter table predictions enable row level security;

create index if not exists predictions_merchant_id_idx on predictions(merchant_id);
create index if not exists predictions_order_id_idx on predictions(order_id);

-- historical_patterns (one per merchant, upserted)
create table if not exists historical_patterns (
  id uuid primary key default gen_random_uuid(),
  merchant_id uuid not null unique references merchants(id) on delete cascade,
  pattern_summary text not null,
  generated_at timestamptz default now()
);

alter table historical_patterns enable row level security;
