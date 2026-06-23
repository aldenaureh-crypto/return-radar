import { shopifyApi, ApiVersion, Session, ShopifyRestResources } from '@shopify/shopify-api';
import '@shopify/shopify-api/adapters/node';

// Lazy init so build doesn't fail with empty env vars
let _shopify: ReturnType<typeof shopifyApi> | null = null;
function getShopify() {
  if (!_shopify) {
    _shopify = shopifyApi({
      apiKey: process.env.SHOPIFY_API_KEY!,
      apiSecretKey: process.env.SHOPIFY_API_SECRET!,
      scopes: (process.env.SHOPIFY_SCOPES || 'read_orders,read_products,write_order_edits,write_tags').split(','),
      hostName: (process.env.NEXT_PUBLIC_APP_URL ?? 'localhost:3000').replace(/^https?:\/\//, ''),
      apiVersion: ApiVersion.January25,
      isEmbeddedApp: true,
    });
  }
  return _shopify;
}

export { getShopify as shopify };

export function makeSession(shop: string, accessToken: string): Session {
  const session = new Session({
    id: `offline_${shop}`,
    shop,
    state: '',
    isOnline: false,
  });
  session.accessToken = accessToken;
  return session;
}

export async function shopifyFetch<T>(
  shop: string,
  accessToken: string,
  path: string
): Promise<T> {
  const url = `https://${shop}/admin/api/2025-01${path}`;
  const res = await fetch(url, {
    headers: {
      'X-Shopify-Access-Token': accessToken,
      'Content-Type': 'application/json',
    },
  });
  if (!res.ok) throw new Error(`Shopify API error: ${res.status} ${path}`);
  return res.json() as Promise<T>;
}

export async function shopifyPost<T>(
  shop: string,
  accessToken: string,
  path: string,
  body: unknown
): Promise<T> {
  const url = `https://${shop}/admin/api/2025-01${path}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'X-Shopify-Access-Token': accessToken,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Shopify API error: ${res.status} ${path}`);
  return res.json() as Promise<T>;
}

export async function shopifyPut<T>(
  shop: string,
  accessToken: string,
  path: string,
  body: unknown
): Promise<T> {
  const url = `https://${shop}/admin/api/2025-01${path}`;
  const res = await fetch(url, {
    method: 'PUT',
    headers: {
      'X-Shopify-Access-Token': accessToken,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Shopify API error: ${res.status} ${path}`);
  return res.json() as Promise<T>;
}

export async function registerWebhook(shop: string, accessToken: string, appUrl: string) {
  await shopifyPost(shop, accessToken, '/webhooks.json', {
    webhook: {
      topic: 'orders/create',
      address: `${appUrl}/api/webhooks/orders-create`,
      format: 'json',
    },
  });
}

export async function createSubscriptionCharge(shop: string, accessToken: string, appUrl: string) {
  const result = await shopifyPost<{ recurring_application_charge: { id: number; confirmation_url: string } }>(
    shop,
    accessToken,
    '/recurring_application_charges.json',
    {
      recurring_application_charge: {
        name: 'ReturnRadar — $29/month',
        price: 29.0,
        return_url: `${appUrl}/api/auth/charge-confirm?shop=${shop}`,
        trial_days: 14,
        test: process.env.NODE_ENV !== 'production',
      },
    }
  );
  return result.recurring_application_charge;
}

export async function getActiveCharge(shop: string, accessToken: string) {
  const result = await shopifyFetch<{ recurring_application_charges: Array<{ id: number; status: string }> }>(
    shop,
    accessToken,
    '/recurring_application_charges.json'
  );
  return result.recurring_application_charges.find((c) => c.status === 'active') ?? null;
}
