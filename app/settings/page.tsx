'use client';

import { useEffect, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import {
  AppProvider,
  Page,
  Card,
  BlockStack,
  Text,
  Spinner,
  Button,
  Divider,
  Link,
  Banner,
  InlineStack,
} from '@shopify/polaris';
import enTranslations from '@shopify/polaris/locales/en.json';

export default function Settings() {
  const searchParams = useSearchParams();
  const shop = searchParams.get('shop') ?? '';

  const [merchant, setMerchant] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!shop) return;
    fetch(`/api/actions/dashboard-data?shop=${shop}`)
      .then((r) => r.json())
      .then((d) => { setMerchant(d.merchant); setLoading(false); });
  }, [shop]);

  async function handleRefresh() {
    setRefreshing(true);
    await fetch('/api/actions/analyze-history', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ shop }),
    });
    setRefreshing(false);
    setToast('Analysis refreshed!');
  }

  if (loading) return (
    <AppProvider i18n={enTranslations}>
      <Page><div style={{ display: 'flex', justifyContent: 'center', padding: 80 }}><Spinner /></div></Page>
    </AppProvider>
  );

  return (
    <AppProvider i18n={enTranslations}>
      <Page title="Settings" backAction={{ content: 'Dashboard', url: `/dashboard?shop=${shop}` }}>
        <BlockStack gap="400">
          <Card>
            <BlockStack gap="300">
              <Text as="h2" variant="headingMd">Store Information</Text>
              <Divider />
              <InlineStack gap="400">
                <Text as="p" tone="subdued">Shop domain:</Text>
                <Text as="p">{String(merchant?.shop_domain ?? '—')}</Text>
              </InlineStack>
              <InlineStack gap="400">
                <Text as="p" tone="subdued">Installed:</Text>
                <Text as="p">{merchant?.installed_at ? new Date(String(merchant.installed_at)).toLocaleDateString() : '—'}</Text>
              </InlineStack>
              <InlineStack gap="400">
                <Text as="p" tone="subdued">Plan:</Text>
                <Text as="p">{String(merchant?.plan_name ?? 'Free Trial')}</Text>
              </InlineStack>
              <InlineStack gap="400">
                <Text as="p" tone="subdued">Status:</Text>
                <Text as="p">{String(merchant?.subscription_status ?? '—')}</Text>
              </InlineStack>
            </BlockStack>
          </Card>

          <Card>
            <BlockStack gap="300">
              <Text as="h2" variant="headingMd">Return Pattern Analysis</Text>
              <Text as="p" tone="subdued">
                Re-run the AI analysis on your last 90 days of orders to refresh your store&apos;s return patterns.
              </Text>
              <Button loading={refreshing} onClick={handleRefresh}>Refresh historical analysis</Button>
              {toast && <Banner tone="success"><p>{toast}</p></Banner>}
            </BlockStack>
          </Card>

          <Card>
            <BlockStack gap="300">
              <Text as="h2" variant="headingMd">Subscription</Text>
              <Text as="p" tone="subdued">
                To manage or cancel your subscription, visit your Shopify admin billing settings.
              </Text>
              <Link url={`https://${shop}/admin/charges`} target="_blank">
                Manage subscription in Shopify →
              </Link>
            </BlockStack>
          </Card>
        </BlockStack>
      </Page>
    </AppProvider>
  );
}
