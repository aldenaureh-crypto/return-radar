'use client';

import { useEffect, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { AppProvider, Page, Card, BlockStack, Text, Spinner, Banner, Button } from '@shopify/polaris';
import enTranslations from '@shopify/polaris/locales/en.json';

export default function Onboarding() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const shop = searchParams.get('shop') ?? '';

  const [status, setStatus] = useState<'loading' | 'done' | 'error'>('loading');
  const [summary, setSummary] = useState<string | null>(null);

  useEffect(() => {
    if (!shop) return;

    // Poll for pattern completion
    const interval = setInterval(async () => {
      const res = await fetch(`/api/actions/dashboard-data?shop=${shop}`);
      if (res.ok) {
        const data = await res.json();
        if (data.patternSummary) {
          setSummary(data.patternSummary);
          setStatus('done');
          clearInterval(interval);
        }
      }
    }, 3000);

    // Timeout after 2 minutes
    const timeout = setTimeout(() => {
      clearInterval(interval);
      setStatus('done');
    }, 120_000);

    return () => { clearInterval(interval); clearTimeout(timeout); };
  }, [shop]);

  return (
    <AppProvider i18n={enTranslations}>
      <Page title="Setting up ReturnRadar">
        <Card>
          <BlockStack gap="400" align="center">
            {status === 'loading' && (
              <>
                <Spinner size="large" />
                <Text as="h2" variant="headingMd">Analyzing your store...</Text>
                <Text as="p" tone="subdued">
                  We&apos;re pulling your last 90 days of orders and running them through our AI to identify your return patterns.
                  This takes about 30–60 seconds.
                </Text>
              </>
            )}

            {status === 'done' && (
              <>
                <Text as="h2" variant="headingLg">Setup complete! 🎉</Text>
                {summary && (
                  <Banner tone="success">
                    <BlockStack gap="200">
                      <Text as="p" fontWeight="bold">Here&apos;s what we found about your store:</Text>
                      <Text as="p">{summary}</Text>
                    </BlockStack>
                  </Banner>
                )}
                <Text as="p" tone="subdued">
                  ReturnRadar is now active. Every new order will be analyzed automatically and flagged if it&apos;s high-risk.
                </Text>
                <Button variant="primary" size="large" onClick={() => router.push(`/dashboard?shop=${shop}`)}>
                  Go to Dashboard
                </Button>
              </>
            )}

            {status === 'error' && (
              <Banner tone="critical">
                <p>Something went wrong during setup. Please go to the dashboard and click &quot;Refresh Analysis&quot;.</p>
              </Banner>
            )}
          </BlockStack>
        </Card>
      </Page>
    </AppProvider>
  );
}
