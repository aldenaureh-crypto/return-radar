'use client';

import { useEffect, useState, useCallback } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import {
  AppProvider,
  Page,
  Layout,
  Card,
  Text,
  BlockStack,
  InlineGrid,
  DataTable,
  Badge,
  Button,
  Filters,
  ChoiceList,
  Spinner,
  Banner,
  EmptyState,
  Toast,
  Frame,
  Link,
  Divider,
  Box,
  InlineStack,
} from '@shopify/polaris';
import enTranslations from '@shopify/polaris/locales/en.json';
import RiskBadge from '@/components/RiskBadge';
import ActionModal from '@/components/ActionModal';

type Prediction = {
  id: string;
  risk_score: number | null;
  risk_reason: string | null;
  recommended_action: 'send_size_guide' | 'send_confirmation_email' | 'include_packing_insert' | 'flag_for_review' | null;
  action_detail: string | null;
  action_taken: boolean;
};

type Order = {
  id: string;
  shopify_order_id: string;
  order_data: Record<string, unknown>;
  created_at: string;
  predictions: Prediction[];
};

type DashboardData = {
  merchant: {
    id: string;
    shop_domain: string;
    subscription_status: string;
    trial_ends_at: string;
    plan_name: string | null;
    installed_at: string;
  };
  stats: {
    totalOrders: number;
    highRiskWeek: number;
    actionsTaken: number;
    estimatedPrevented: number;
  };
  todayOrders: Order[];
  patternSummary: string | null;
  patternGeneratedAt: string | null;
};

const ACTION_LABELS: Record<string, string> = {
  send_size_guide: 'Send size guide',
  send_confirmation_email: 'Send confirmation',
  include_packing_insert: 'Add packing insert',
  flag_for_review: 'Flag for review',
};

export default function Dashboard() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const shop = searchParams.get('shop') ?? '';

  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'high_risk' | 'action_taken'>('all');
  const [modal, setModal] = useState<{ order: Order; prediction: Prediction } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [subscribing, setSubscribing] = useState(false);
  const [refreshingPattern, setRefreshingPattern] = useState(false);

  const load = useCallback(async () => {
    if (!shop) return;
    const res = await fetch(`/api/actions/dashboard-data?shop=${shop}`);
    if (res.ok) setData(await res.json());
    setLoading(false);
  }, [shop]);

  useEffect(() => { load(); }, [load]);

  async function handleSubscribe() {
    setSubscribing(true);
    const res = await fetch('/api/actions/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ shop }),
    });
    const json = await res.json();
    if (json.confirmationUrl) window.top!.location.href = json.confirmationUrl;
    setSubscribing(false);
  }

  async function handleRefreshPattern() {
    setRefreshingPattern(true);
    await fetch('/api/actions/analyze-history', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ shop }),
    });
    await load();
    setRefreshingPattern(false);
    setToast('Pattern analysis refreshed');
  }

  if (!shop) {
    return (
      <AppProvider i18n={enTranslations}>
        <Page><Banner tone="critical"><p>Missing shop parameter. Please open this app from your Shopify admin.</p></Banner></Page>
      </AppProvider>
    );
  }

  if (loading) {
    return (
      <AppProvider i18n={enTranslations}>
        <Page><div style={{ display: 'flex', justifyContent: 'center', padding: 80 }}><Spinner size="large" /></div></Page>
      </AppProvider>
    );
  }

  if (!data) {
    return (
      <AppProvider i18n={enTranslations}>
        <Page><Banner tone="critical"><p>Failed to load dashboard. Please try refreshing.</p></Banner></Page>
      </AppProvider>
    );
  }

  // Trial / subscription gate
  const isExpired =
    data.merchant.subscription_status === 'cancelled' ||
    (data.merchant.subscription_status === 'trial' && new Date(data.merchant.trial_ends_at) < new Date());

  if (isExpired) {
    return (
      <AppProvider i18n={enTranslations}>
        <Page title="ReturnRadar">
          <Layout>
            <Layout.Section>
              <Card>
                <BlockStack gap="400" align="center">
                  <Text as="h2" variant="headingLg">Your trial has ended</Text>
                  <Text as="p" tone="subdued">Subscribe to keep using ReturnRadar and protect your store from returns.</Text>
                  <Button variant="primary" size="large" loading={subscribing} onClick={handleSubscribe}>
                    Subscribe for $29/month
                  </Button>
                </BlockStack>
              </Card>
            </Layout.Section>
          </Layout>
        </Page>
      </AppProvider>
    );
  }

  const { stats, todayOrders, patternSummary, merchant } = data;

  const filteredOrders = todayOrders.filter((o) => {
    const p = o.predictions[0];
    if (filter === 'high_risk') return p && (p.risk_score ?? 0) >= 7;
    if (filter === 'action_taken') return p && p.action_taken;
    return true;
  });

  const sortedOrders = [...filteredOrders].sort((a, b) => {
    const sa = a.predictions[0]?.risk_score ?? 0;
    const sb = b.predictions[0]?.risk_score ?? 0;
    return sb - sa;
  });

  const storeName = merchant.shop_domain.replace('.myshopify.com', '');

  const rows = sortedOrders.map((order) => {
    const od = order.order_data as Record<string, unknown>;
    const lineItems = (od.line_items as Array<{ title: string }>) ?? [];
    const p = order.predictions[0];
    const customer = od.customer as Record<string, string> | null;
    const firstName = customer?.first_name ?? '';
    const lastName = customer?.last_name ?? '';

    return [
      <Link url={`https://${shop}/admin/orders/${order.shopify_order_id}`} target="_blank" key={order.id}>
        #{String(od.order_number)}
      </Link>,
      `${firstName} ${lastName}`.trim() || '—',
      `$${od.total_price}`,
      lineItems.map((i) => i.title).join(', ') || '—',
      <RiskBadge key={order.id} score={p?.risk_score ?? null} />,
      p?.recommended_action ? ACTION_LABELS[p.recommended_action] : (p ? 'Pending analysis' : '—'),
      p && !p.action_taken ? (
        <Button size="slim" onClick={() => setModal({ order, prediction: p })} key={order.id}>
          {ACTION_LABELS[p.recommended_action ?? ''] ?? 'Take action'}
        </Button>
      ) : p?.action_taken ? (
        <Badge tone="success" key={order.id}>Done</Badge>
      ) : null,
    ];
  });

  return (
    <AppProvider i18n={enTranslations}>
      <Frame>
        <Page title="ReturnRadar" subtitle={`${merchant.shop_domain} · ${merchant.subscription_status === 'trial' ? `Trial ends ${new Date(merchant.trial_ends_at).toLocaleDateString()}` : 'Active subscription'}`}>
          <Layout>
            {/* Stats row */}
            <Layout.Section>
              <InlineGrid columns={4} gap="400">
                {[
                  { label: 'Orders analyzed', value: stats.totalOrders },
                  { label: 'High risk this week', value: stats.highRiskWeek },
                  { label: 'Actions taken this week', value: stats.actionsTaken },
                  { label: 'Est. returns prevented', value: stats.estimatedPrevented },
                ].map((s) => (
                  <Card key={s.label}>
                    <BlockStack gap="100">
                      <Text as="p" variant="bodySm" tone="subdued">{s.label}</Text>
                      <Text as="p" variant="headingXl" fontWeight="bold">{s.value}</Text>
                    </BlockStack>
                  </Card>
                ))}
              </InlineGrid>
            </Layout.Section>

            {/* Today's orders */}
            <Layout.Section>
              <Card>
                <BlockStack gap="400">
                  <InlineStack align="space-between">
                    <Text as="h2" variant="headingMd">Today&apos;s Orders</Text>
                    <InlineStack gap="200">
                      {(['all', 'high_risk', 'action_taken'] as const).map((f) => (
                        <Button
                          key={f}
                          size="slim"
                          variant={filter === f ? 'primary' : 'secondary'}
                          onClick={() => setFilter(f)}
                        >
                          {f === 'all' ? 'All' : f === 'high_risk' ? 'High Risk Only' : 'Action Taken'}
                        </Button>
                      ))}
                    </InlineStack>
                  </InlineStack>

                  {sortedOrders.length === 0 ? (
                    <EmptyState
                      heading="No orders yet today"
                      image=""
                    >
                      <p>New orders will appear here automatically as they come in.</p>
                    </EmptyState>
                  ) : (
                    <DataTable
                      columnContentTypes={['text', 'text', 'numeric', 'text', 'text', 'text', 'text']}
                      headings={['Order', 'Customer', 'Total', 'Items', 'Risk', 'Recommendation', 'Action']}
                      rows={rows as string[][]}
                    />
                  )}
                </BlockStack>
              </Card>
            </Layout.Section>

            {/* Pattern summary */}
            <Layout.Section>
              <Card>
                <BlockStack gap="300">
                  <InlineStack align="space-between">
                    <Text as="h2" variant="headingMd">Your Store&apos;s Return Patterns</Text>
                    <Button size="slim" loading={refreshingPattern} onClick={handleRefreshPattern}>
                      Refresh Analysis
                    </Button>
                  </InlineStack>
                  {patternSummary ? (
                    <Text as="p" variant="bodyMd">{patternSummary}</Text>
                  ) : (
                    <Text as="p" tone="subdued">Pattern analysis is in progress. This may take a minute on your first install.</Text>
                  )}
                </BlockStack>
              </Card>
            </Layout.Section>
          </Layout>
        </Page>

        {modal && (
          <ActionModal
            open
            onClose={() => setModal(null)}
            predictionId={modal.prediction.id}
            orderId={modal.order.id}
            shopifyOrderId={modal.order.shopify_order_id}
            shop={shop}
            orderNumber={String((modal.order.order_data as Record<string, unknown>).order_number)}
            customerEmail={String((modal.order.order_data as Record<string, unknown>).email ?? '')}
            customerFirstName={String(((modal.order.order_data as Record<string, unknown>).customer as Record<string, string> | null)?.first_name ?? '')}
            storeName={storeName}
            action={modal.prediction.recommended_action}
            actionDetail={modal.prediction.action_detail}
            onSuccess={() => { load(); setToast('Action completed!'); }}
          />
        )}

        {toast && <Toast content={toast} onDismiss={() => setToast(null)} />}
      </Frame>
    </AppProvider>
  );
}
