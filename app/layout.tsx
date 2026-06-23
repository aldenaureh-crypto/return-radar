import type { Metadata } from 'next';
import '@shopify/polaris/build/esm/styles.css';
import './globals.css';
import { Suspense } from 'react';
import AppBridgeProvider from '@/components/AppBridgeProvider';

export const metadata: Metadata = {
  title: 'ReturnRadar',
  description: 'AI-powered return prediction for Shopify',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta name="shopify-api-key" content={process.env.NEXT_PUBLIC_SHOPIFY_API_KEY ?? ''} />
        {/* App Bridge v4 CDN script — initializes automatically from the meta tag above */}
        {/* eslint-disable-next-line @next/next/no-sync-scripts */}
        <script src="https://cdn.shopify.com/shopifycloud/app-bridge.js"></script>
      </head>
      <body>
        <Suspense>
          <AppBridgeProvider>{children}</AppBridgeProvider>
        </Suspense>
      </body>
    </html>
  );
}
