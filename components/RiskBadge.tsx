'use client';

import { Badge } from '@shopify/polaris';

export default function RiskBadge({ score }: { score: number | null }) {
  if (score === null) return <Badge>Pending</Badge>;
  if (score <= 3) return <Badge tone="success">{`${score}/10`}</Badge>;
  if (score <= 6) return <Badge tone="warning">{`${score}/10`}</Badge>;
  return <Badge tone="critical">{`${score}/10`}</Badge>;
}
