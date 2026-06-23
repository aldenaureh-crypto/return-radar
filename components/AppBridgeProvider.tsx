'use client';

// App Bridge v4+ is initialized via the @shopify/app-bridge script tag in the layout head.
// This component is a no-op passthrough kept for structural consistency.
import { ReactNode } from 'react';

export default function AppBridgeProvider({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
