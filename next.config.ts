import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Allow Shopify to embed the app in an iframe
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Frame-Options', value: 'ALLOWALL' },
          {
            key: 'Content-Security-Policy',
            value: "frame-ancestors https://*.myshopify.com https://admin.shopify.com",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
